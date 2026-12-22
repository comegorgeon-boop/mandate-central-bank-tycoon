import type { Institution } from '../types/core.ts'
import type { GuidanceState, PolicyStance } from '../types/policy.ts'
import type { LagBuffers, LatentState } from '../types/state.ts'
import type { Prng } from '../rng/prng.ts'
import type { DifficultyConfig } from '../config/difficulty.ts'
import type { InstitutionConfig } from '../config/institutions.ts'
import { LATENT_BOUNDS, clamp } from '../config/bounds.ts'
import {
  ASSETS,
  BALANCE_SHEET,
  BANKING,
  COMMUNICATION,
  CREDIT,
  EXCHANGE,
  EXPECTATIONS,
  FISCAL,
  FRAGMENTATION,
  HEADLINE,
  IMPORTS,
  INSTITUTIONAL,
  IS_CURVE,
  LABOR,
  okunAt,
  MARKET_EXPECTATIONS,
  PHILLIPS,
  SPREADS,
  SUPPLY_SIDE,
  VOLATILITY,
  WAGES,
} from '../config/model.ts'
import { INSTRUMENT_EFFECTS } from '../config/instruments.ts'
import { calmOf, pressureTarget, pressureTerms } from '../politics/pressure.ts'
import { EFFECT_GAIN } from '../config/amplification.ts'
import { FINANCIAL_CONDITIONS } from '../config/model.ts'
import { LOOK_THROUGH, RESERVE_TARGETING } from '../config/model.ts'
import { FISCAL_SHOCK, FX_SHOCK_VOLATILITY, SHOCK_PROCESSES } from '../config/shocks.ts'
import { convolve, pushLag, tighteningSpeed } from './lags.ts'
import {
  financialConditionsIndex,
  pricedPathFloor,
  purchaseEffectiveness,
  anchorPrice,
  expostRealRateGap,
  feltRateGap,
  gripExtra,
  realPolicyRate,
  realRateGap,
  supplyRegimePressure,
  taylorBenchmark,
  transmissionEfficiency,
  unemploymentGap,
} from './indices.ts'

/**
 * One internal sub-step of the semi-structural model.
 *
 * The step is an explicit Euler update: every block computes its target and
 * its delta from the *pre-step* state, and all deltas are applied together.
 * The one deliberate exception is imported inflation, which reads the
 * deterministic part of this step's currency move — that dependency is
 * within-step by construction.
 *
 * Random draws are consumed in a fixed order so a replay reproduces the run
 * exactly.
 */

/**
 * Holds a block's target inside the range its variable is defined on.
 *
 * The safety clamps in config/bounds.ts are a last resort against arithmetic
 * failure. Model blocks are expected to keep their own variables in range, so
 * that a clamp firing always means something genuinely went wrong rather than
 * a 0-100 index sitting at its floor during a bad enough economy.
 */
function boundTarget(key: keyof LatentState, value: number): number {
  const [min, max] = LATENT_BOUNDS[key]
  return clamp(value, min, max)
}

export interface SubstepContext {
  readonly institution: InstitutionConfig
  readonly difficulty: DifficultyConfig
  readonly stance: PolicyStance
  readonly guidance: GuidanceState
  /** Distributed-lag kernel for this difficulty. */
  readonly kernel: readonly number[]
  /**
   * Multiplier on the IS curve's response to the rate, 1 in an ordinary
   * mandate. See `Scenario.rateTransmission`.
   */
  readonly rateTransmission: number
  /** Slope of the Phillips curve on the output gap, for this mandate. */
  readonly phillipsGapSlope: number
  /** How fast the output gap closes on its own, for this mandate. */
  readonly gapMeanReversion: number
  /**
   * How much unemployment an output gap produces, for this mandate.
   *
   * The engine's 0.42 everywhere but in the two deepest historical scenarios,
   * whose recessions it understates by two points and twelve respectively.
   * See `Scenario.okun`.
   */
  readonly okun: number
  /**
   * The objective this mandate is run to.
   *
   * On the context rather than read off the institution, because 1929-33 was
   * not run to 2 % and the expectations block pulls inflation toward whatever
   * this says. See `inflationTargetFor`.
   */
  readonly inflationTarget: number
  /**
   * Multiplier on how hard an inflation miss erodes the anchor: 1 in every
   * mandate but one whose scenario declares an uncertain anchor, where it is
   * drawn per run from the seed. See `Scenario.uncertainAnchor`.
   */
  readonly anchorFragility?: number
  /**
   * How far the inflation this mandate inherited sat from its objective, in
   * points, and how much of the mandate has elapsed.
   *
   * Together they are the glide path the institution's standing is judged
   * against. See `INSTITUTIONAL.credibility.inheritedForgivenessCap`.
   */
  readonly inheritedMiss: number
  readonly mandateElapsed: number
  /**
   * The sustainable unemployment rate the natural rate returns to, where a
   * historical scenario sets its own (QUESTIONS #68). Absent in an invented
   * economy, which returns to the institution's.
   */
  readonly naturalRateBase?: number
  /**
   * The rate the chair's grip is measured from (`gripExtra`): null in an
   * invented economy, where it is the economy's own neutral rate; history's
   * rate at this meeting in a historical scenario, so a chair who sets
   * history's rate gets history's economy and only departures are amplified.
   */
  readonly rateReference: number | null
  /**
   * The chair's deviation from the benchmark as markets have learned it
   * (`learnedRuleDeviation`, QUESTIONS #77). Absent: none learned.
   */
  readonly learnedDeviation?: number
  /** The energy shock explained in public (`LOOK_THROUGH`, QUESTIONS #77). */
  readonly explained?: boolean
  readonly dt: number
}

export interface SubstepResult {
  readonly latent: LatentState
  readonly lags: LagBuffers
}

/** Aggregate liquidity support currently provided by standing facilities. */
export function liquiditySupport(
  stance: PolicyStance,
  institution: Institution,
): number {
  if (institution === 'fed') {
    return stance.discountWindowLevel / 3 + 0.4 * (stance.swapLinesLevel / 2)
  }
  return stance.targetedRefinancing / 6
}

export function advanceSubstep(
  latent: LatentState,
  lags: LagBuffers,
  ctx: SubstepContext,
  prng: Prng,
): SubstepResult {
  const { dt, institution: inst, difficulty: diff, stance } = ctx
  const target = ctx.inflationTarget
  const sqrtDt = Math.sqrt(dt)
  const next: LatentState = { ...latent }

  // ---- 1. Stochastic disturbances (Ornstein-Uhlenbeck) --------------------
  // Fixed iteration order: the sequence of draws is part of the replay contract.
  for (const process of SHOCK_PROCESSES) {
    const value = latent[process.key]
    const drift = -process.meanReversion * (value - process.mean) * dt

    // A process defined on a bounded index has its innovation damped toward
    // the ends of that range, so it stays inside on its own rather than being
    // clipped there every few steps.
    let scale = 1
    if (process.range) {
      const [low, high] = process.range
      const span = (high - low) / 2
      scale = Math.sqrt(Math.max(0, (value - low) * (high - value))) / span
    }

    // The draw is always taken, so the replay sequence does not depend on
    // the difficulty's damping.
    const supplyDamping = process.key === 'supplyShock' ? diff.ambientSupplyScale : 1
    const innovation =
      process.volatility * diff.shockScale * supplyDamping * sqrtDt * scale * prng.gaussian()
    next[process.key] = value + drift + innovation
  }
  next.fiscalImpulse =
    latent.fiscalImpulse -
    FISCAL_SHOCK.meanReversion * (latent.fiscalImpulse - FISCAL_SHOCK.mean) * dt +
    FISCAL_SHOCK.volatility * diff.shockScale * sqrtDt * prng.gaussian()

  // ---- 2. Supply side -----------------------------------------------------
  const potentialTarget = inst.initial.potentialGrowth + latent.productivityShock
  next.potentialGrowth =
    latent.potentialGrowth +
    SUPPLY_SIDE.potentialAdjustment * (potentialTarget - latent.potentialGrowth) * dt

  // Hysteresis: a long, deep recession raises the natural rate of unemployment.
  // A historical scenario's own structural rate, not the invented ECB's 6.6 %
  // (QUESTIONS #68): 2010–12 opens at a sourced judgement of 9.0, and pulled
  // toward 6.6 the natural rate fell to 7.8 by 2012, so the desk called the
  // area's 11 % "a bit high" against "sustainable 9.0" at the opening and its
  // 7.2 % "too low" later — the same economy under two yardsticks.
  const naturalTarget =
    (ctx.naturalRateBase ?? inst.initial.naturalUnemployment) +
    SUPPLY_SIDE.hysteresis * Math.max(0, -latent.outputGap)
  next.naturalUnemployment =
    latent.naturalUnemployment +
    SUPPLY_SIDE.naturalRateAdjustment * (naturalTarget - latent.naturalUnemployment) * dt

  // ---- 3. Exchange rate ---------------------------------------------------
  const fragmentationScale =
    inst.fragmentationKind === 'sovereign_spread' ? 300 : 50
  const riskPremium =
    0.3 * ((latent.marketVolatility - VOLATILITY.base) / 10) +
    0.5 * (latent.bankingStress / 50) +
    0.4 * (latent.fragmentation / fragmentationScale) +
    0.3 * (latent.geopoliticalRisk / 50) -
    EFFECT_GAIN *
      INSTRUMENT_EFFECTS.swapLines.exchangeRateRelief *
      0.1 *
      (stance.swapLinesLevel / 2)

  const rateDifferential =
    realPolicyRate(latent) + gripExtra(latent, ctx.rateReference) - EXCHANGE.foreignRealRate
  const fxTarget =
    EXCHANGE.baseline +
    EXCHANGE.rateSensitivity * rateDifferential -
    EXCHANGE.riskSensitivity * riskPremium
  const fxDeterministic = EXCHANGE.adjustment * (fxTarget - latent.exchangeRate) * dt
  const fxNoise = FX_SHOCK_VOLATILITY * diff.shockScale * sqrtDt * prng.gaussian()
  next.exchangeRate = latent.exchangeRate + fxDeterministic + fxNoise

  // ---- 4. Imported inflation ---------------------------------------------
  // Only the deterministic part of the currency move feeds import prices:
  // dividing the stochastic part by dt would blow up as the step shrinks.
  const fxChangeAnnualised =
    ((fxDeterministic / Math.max(1, latent.exchangeRate)) / dt) * 100
  const importTarget =
    IMPORTS.supplyAmplifier * latent.supplyShock -
    IMPORTS.fxPassThrough * fxChangeAnnualised
  next.importPriceInflation =
    latent.importPriceInflation +
    IMPORTS.adjustment * (importTarget - latent.importPriceInflation) * dt

  // ---- 5. Inflation expectations -----------------------------------------
  const anchorWeight =
    EXPECTATIONS.shortAnchorBase + EXPECTATIONS.shortAnchorSlope * latent.anchoring
  // What households read off prices: core, plus as much of the energy on top
  // as the anchor lets through (QUESTIONS #52). Anchored, they look through it
  // — 2022–23, headline 9 % and long-run expectations near 2.5 %; unanchored,
  // they carry it into their expectations and their wage claims — the 1970s.
  const energyOnTop = latent.inflationHeadline - latent.inflationCore
  const energyPass =
    EXPECTATIONS.energyPassAnchored +
    (1 - EXPECTATIONS.energyPassAnchored) * (1 - latent.anchoring)
  const shortTarget =
    anchorWeight * latent.expectedInflationLong +
    (1 - anchorWeight) * (latent.inflationCore + energyPass * energyOnTop)
  let shortDelta =
    EXPECTATIONS.shortAdjustment * (shortTarget - latent.expectedInflationShort) * dt

  // Published guidance keeps working between meetings, scaled by how credible
  // the institution is and how firmly the guidance was committed to.
  if (ctx.guidance.impliedRatePath !== null) {
    const stanceSignal = ctx.guidance.impliedRatePath - latent.policyRate
    const commitmentWeight =
      COMMUNICATION.commitmentWeight[ctx.guidance.commitment]
    const credibilityWeight = (latent.credibility / 100) * commitmentWeight
    shortDelta -=
      EFFECT_GAIN *
      EXPECTATIONS.guidancePull *
      credibilityWeight *
      COMMUNICATION.guidanceInflationSensitivity *
      stanceSignal *
      dt
  }
  next.expectedInflationShort = latent.expectedInflationShort + shortDelta

  const longTargetWeight = Math.min(
    1,
    EXPECTATIONS.longTargetBase +
      EXPECTATIONS.longTargetSlope * (latent.credibility / 100) * latent.anchoring +
      diff.targetPull,
  )
  const longTarget =
    longTargetWeight * target + (1 - longTargetWeight) * latent.expectedInflationShort
  next.expectedInflationLong =
    latent.expectedInflationLong +
    EXPECTATIONS.longAdjustment * (longTarget - latent.expectedInflationLong) * dt

  // The price the anchor is judged on: `anchorPrice`, the bank's own
  // inflation plus the share of energy even anchored households carry.
  //
  // QUESTIONS #62. It read the headline in full, energy included, and that
  // closed a loop no rate could reach: energy widened the miss, the anchor
  // gave way, a looser anchor let more energy into one-year expectations
  // (`energyPass` above), those lifted core, and core widened the miss again.
  // Measured on medium (fed YCW8-E369), the anchor fell at every meeting
  // under every policy, a 300 bp hike included, so "belief in the target"
  // fell at each hike and a hiking chair watched core rise. Energy still
  // reaches the anchor, through the expectations it lifts (the first term)
  // and through core when it is let in — the channels the chair can answer.
  const rawMissPressure =
    Math.abs(latent.expectedInflationLong - target) +
    0.5 * Math.abs(anchorPrice(latent) - target)
  // Linear below the knee, compressed above it: see `anchoringMissKnee`.
  const missPressure =
    rawMissPressure <= EXPECTATIONS.anchoringMissKnee
      ? rawMissPressure
      : EXPECTATIONS.anchoringMissKnee +
        (rawMissPressure - EXPECTATIONS.anchoringMissKnee) *
          EXPECTATIONS.anchoringMissCompression
  // A visible threat to the institution's independence weakens the anchor on
  // its own, whatever the bank's record: the anchor is a belief about what the
  // bank will be *allowed* to do as much as about what it wants to do.
  //
  // Only pressure for *easier money* is such a threat (QUESTIONS #66). The
  // anchor is a belief that the bank will not be made to accommodate, and the
  // pressure that markets read as a threat to that is pressure to cut (Binder
  // 2021, JMCB: political pressure on central banks is overwhelmingly for
  // lower rates; Bianchi, Gómez-Cram, Kind and Kung 2023, JME: a president's
  // public criticism lowered the expected funds-rate path). The share of
  // pressure that comes from prices — voters angry that inflation is high —
  // pushes the bank the other way and cannot make anyone expect *more*
  // inflation. Read whole, it closed the loop #62 removed by another door:
  // energy lifted headline, headline lifted pressure, pressure eroded the
  // anchor, and a chair tightening into an oil shock watched belief in the
  // target fall at every hike (tester round 7: "63 % → 5 % while hiking").
  const pressureNow = pressureTerms(latent, target, stance.transmissionProtection)
  const pressureAll =
    Math.max(0, pressureNow.calm) +
    Math.max(0, pressureNow.jobs) +
    Math.max(0, pressureNow.credit) +
    Math.max(0, pressureNow.trust) +
    Math.max(0, pressureNow.prices) +
    Math.max(0, pressureNow.protection)
  const easingShare =
    pressureAll <= 0 ? 1 : 1 - Math.max(0, pressureNow.prices) / pressureAll
  const independencePressure =
    (Math.max(0, latent.politicalPressure - EXPECTATIONS.independenceTolerance) / 100) *
    easingShare
  // What a sustained restrictive stance buys back, and the mechanism without
  // which an anchor that has slipped can never be recovered: the miss term
  // above is large precisely when the anchor is gone, so with nothing on the
  // other side the target sits at zero for ever and the disinflation is a
  // trap rather than a decision. Zero when the anchor is where it should be —
  // there is nothing to rebuild, and paying a premium to rebuild it would be
  // an error rather than a demonstration.
  //
  // How far it has slipped is read off the anchor itself as well as off
  // five-year expectations (QUESTIONS #62). Five-year expectations move at
  // `longAdjustment` (0.45 a year) while a fragile anchor gives way within a
  // year (`anchoringAdjustment` × fragility): read off them alone, the resolve
  // could only start once the anchor was already gone, and a chair who leaned
  // early on a fragile anchor bought nothing back.
  const anchorAdriftShare = Math.max(
    clamp(Math.abs(latent.expectedInflationLong - target) - 1, 0, 1),
    1 - latent.anchoring,
  )
  const anchorResolve =
    EXPECTATIONS.anchoringResolve *
      clamp(expostRealRateGap(latent) / EXPECTATIONS.anchoringResolveFullAt, 0, 1) *
      anchorAdriftShare +
    (stance.operatingProcedure === 'reserve_target'
      ? RESERVE_TARGETING.anchoring * anchorAdriftShare
      : 0)

  const anchoringTarget = clamp(
    1 -
      EXPECTATIONS.anchoringMissSensitivity * (ctx.anchorFragility ?? 1) * missPressure +
      EXPECTATIONS.anchoringCredibility * ((latent.credibility - 50) / 50) +
      anchorResolve -
      EXPECTATIONS.anchoringIndependence * independencePressure,
    0,
    1,
  )
  // A fragile anchor gives way faster as well as further; recovery keeps the
  // model's own pace whatever the draw (QUESTIONS #39). 1 everywhere else.
  const fragility = ctx.anchorFragility ?? 1
  const anchoringSpeed =
    anchoringTarget < latent.anchoring
      ? EXPECTATIONS.anchoringAdjustment * fragility
      : EXPECTATIONS.anchoringAdjustment
  next.anchoring =
    latent.anchoring + anchoringSpeed * (anchoringTarget - latent.anchoring) * dt

  // ---- 6. Phillips curve: core inflation ---------------------------------
  const unitLabourCost =
    latent.wageGrowth - latent.potentialGrowth - latent.inflationCore
  const coreTarget =
    latent.expectedInflationShort +
    ctx.phillipsGapSlope * latent.outputGap +
    PHILLIPS.wagePressure * unitLabourCost +
    PHILLIPS.supplyDirect * latent.supplyShock
  next.inflationCore =
    latent.inflationCore +
    PHILLIPS.adjustment * diff.economyTempo * (coreTarget - latent.inflationCore) * dt

  // ---- 7. Headline inflation ---------------------------------------------
  const headlineTarget =
    latent.inflationCore +
    inst.importPassThrough * latent.importPriceInflation +
    HEADLINE.supplyAmplifier * latent.supplyShock
  next.inflationHeadline =
    latent.inflationHeadline +
    HEADLINE.adjustment * (headlineTarget - latent.inflationHeadline) * dt

  // ---- 8. Wages -----------------------------------------------------------
  const wageTarget =
    latent.expectedInflationShort +
    latent.potentialGrowth -
    WAGES.slackSensitivity * unemploymentGap(latent)
  next.wageGrowth =
    latent.wageGrowth + WAGES.adjustment * (wageTarget - latent.wageGrowth) * dt

  // ---- 9. Financial block -------------------------------------------------
  const purchase = purchaseEffectiveness(latent)
  const purchaseFlow = Math.max(0, stance.assetPurchasePace)
  const runoffFlow = Math.max(0, stance.runoffPace)
  const support = liquiditySupport(stance, inst.id)

  const spreadTarget =
    SPREADS.base +
    SPREADS.gapSensitivity * Math.max(0, -latent.outputGap) +
    SPREADS.stressSensitivity * ((latent.bankingStress - BANKING.base) / 50) +
    SPREADS.volatilitySensitivity * ((latent.marketVolatility - VOLATILITY.base) / 30) +
    0.25 * latent.financialShock +
    EFFECT_GAIN *
      (-SPREADS.purchaseSupport * purchaseFlow * purchase.multiplier +
        INSTRUMENT_EFFECTS.runoff.spreadWidening * runoffFlow +
        INSTRUMENT_EFFECTS.minimumReserves.spreadWidening * stance.minimumReserves)
  next.creditSpread =
    latent.creditSpread + SPREADS.adjustment * (spreadTarget - latent.creditSpread) * dt

  const termTarget =
    SPREADS.termBase +
    EFFECT_GAIN *
      (-SPREADS.termPurchaseSupport * purchaseFlow * purchase.multiplier +
        INSTRUMENT_EFFECTS.runoff.termWidening * runoffFlow) +
    SPREADS.termVolatility * ((latent.marketVolatility - VOLATILITY.base) / 30)
  next.termPremium =
    latent.termPremium + SPREADS.termAdjustment * (termTarget - latent.termPremium) * dt

  const fciNow = financialConditionsIndex(latent, inst.id)
  const creditTarget =
    CREDIT.base +
    CREDIT.gapSensitivity * latent.outputGap -
    CREDIT.financialConditions * fciNow -
    CREDIT.stressSensitivity * ((latent.bankingStress - BANKING.base) / 50) +
    EFFECT_GAIN *
      (-INSTRUMENT_EFFECTS.minimumReserves.creditTightening * stance.minimumReserves +
        INSTRUMENT_EFFECTS.targetedRefinancing.creditSupport * stance.targetedRefinancing)
  next.creditGrowth =
    latent.creditGrowth + CREDIT.adjustment * (creditTarget - latent.creditGrowth) * dt

  // Valuation pressure. Purchases into an already rich market add more of it.
  const assetDelta =
    (ASSETS.easyPolicy * -feltRateGap(latent, ctx.rateReference) +
      ASSETS.credit * (latent.creditGrowth - CREDIT.base) +
      EFFECT_GAIN * ASSETS.purchases * purchaseFlow * (1 + purchase.bubbleShare) -
      ASSETS.meanReversion * latent.assetPricePressure -
      ASSETS.stressCorrection * latent.assetPricePressure * (latent.bankingStress / 50)) *
    dt
  next.assetPricePressure = latent.assetPricePressure + assetDelta
  const assetChangeAnnualised = assetDelta / dt

  // Shared by the banking block and the Fed's regional-bank impairment: both
  // are duration-loss channels driven by the same pace of tightening. Computed
  // once, since it is now a convolution rather than a subtraction.
  const tightening = Math.max(0, tighteningSpeed(lags, ctx.kernel))

  const stressTarget =
    BANKING.base +
    BANKING.tighteningSpeed * tightening +
    BANKING.assetBust * Math.max(0, -assetChangeAnnualised) +
    BANKING.gapSensitivity * Math.max(0, -latent.outputGap) +
    BANKING.spreadSensitivity * Math.max(0, latent.creditSpread - SPREADS.base) +
    4 * latent.financialShock +
    EFFECT_GAIN *
      (INSTRUMENT_EFFECTS.runoff.stressAdded * runoffFlow * (1 + latent.bankingStress / 50) -
        BANKING.liquiditySupport * support -
        INSTRUMENT_EFFECTS.assetPurchases.stressRelief * purchaseFlow * purchase.multiplier)
  next.bankingStress =
    latent.bankingStress +
    BANKING.adjustment *
      (boundTarget('bankingStress', stressTarget) - latent.bankingStress) *
      dt

  const volatilityTarget =
    VOLATILITY.base +
    VOLATILITY.stressSensitivity * (latent.bankingStress - BANKING.base) +
    VOLATILITY.spreadSensitivity * Math.max(0, latent.creditSpread - SPREADS.base) +
    VOLATILITY.geopolitical * latent.geopoliticalRisk +
    3 * latent.financialShock +
    EFFECT_GAIN *
      (-INSTRUMENT_EFFECTS.swapLines.volatilityRelief * (stance.swapLinesLevel / 2) +
        (latent.bankingStress < BANKING.base * 1.5
          ? INSTRUMENT_EFFECTS.discountWindow.unjustifiedVolatility *
            (stance.discountWindowLevel / 3)
          : 0))
  next.marketVolatility =
    latent.marketVolatility +
    VOLATILITY.adjustment *
      (boundTarget('marketVolatility', volatilityTarget) - latent.marketVolatility) *
      dt

  // ---- 10. Institution-specific transmission impairment -------------------
  if (inst.fragmentationKind === 'sovereign_spread') {
    const cfg = FRAGMENTATION.ecb
    const fragmentationTarget =
      cfg.base +
      cfg.rateSensitivity *
        Math.max(0, latent.policyRate + gripExtra(latent, ctx.rateReference)) +
      cfg.debtSensitivity * latent.debtPressure +
      cfg.volatilitySensitivity * Math.max(0, latent.marketVolatility - VOLATILITY.base) +
      cfg.gapSensitivity * Math.max(0, -latent.outputGap) -
      EFFECT_GAIN *
        (INSTRUMENT_EFFECTS.transmissionProtection.fragmentationRelief *
          stance.transmissionProtection +
          INSTRUMENT_EFFECTS.targetedRefinancing.fragmentationRelief *
            stance.targetedRefinancing +
          INSTRUMENT_EFFECTS.assetPurchases.fragmentationRelief *
            purchaseFlow *
            purchase.multiplier)
    next.fragmentation =
      latent.fragmentation +
      cfg.adjustment *
        (boundTarget('fragmentation', fragmentationTarget) - latent.fragmentation) *
        dt
  } else {
    const cfg = FRAGMENTATION.fed
    const regionalTarget =
      cfg.base +
      cfg.tighteningSpeed * tightening +
      cfg.assetBust * Math.max(0, -assetChangeAnnualised) +
      cfg.stressSensitivity * latent.bankingStress -
      EFFECT_GAIN * INSTRUMENT_EFFECTS.discountWindow.regionalRelief * stance.discountWindowLevel
    next.fragmentation =
      latent.fragmentation +
      cfg.adjustment *
        (boundTarget('fragmentation', regionalTarget) - latent.fragmentation) *
        dt
  }

  // ---- 11. IS curve: the output gap ---------------------------------------
  // This is where the lag pipeline pays off: the impulse acting on demand now
  // is a weighted average of the policy stance over the past two years, not
  // the rate that was set at this meeting.
  const rateImpulse = convolve(lags.realRateGap, ctx.kernel)
  const financialImpulse = convolve(lags.financialConditions, ctx.kernel)
  const balanceSheetImpulse = convolve(lags.balanceSheetImpulse, ctx.kernel)
  const efficiency = transmissionEfficiency(latent, inst.id)

  // Only the policy impulses run faster (`demandTempo`): the shocks and the
  // gap's own return to balance do not. Scaling the whole bracket by the full
  // tempo, the first version, tripled a recovery already under way and
  // printed 13.8 % growth on the ECB's second meeting — found by playing it.
  //
  // The rate arrives here already amplified: the two lag buffers it is read
  // from hold the stance the economy *feels* (`feltRateGap`, see the roll at
  // the end of this step). The balance sheet is amplified here, once.
  const policyImpulse =
    (-IS_CURVE.rateSensitivity * ctx.rateTransmission * efficiency * rateImpulse -
      IS_CURVE.financialConditions * financialImpulse +
      EFFECT_GAIN * IS_CURVE.balanceSheet * balanceSheetImpulse * efficiency) *
    diff.demandTempo
  const gapDelta =
    (policyImpulse +
      IS_CURVE.fiscal * latent.fiscalImpulse +
      IS_CURVE.credit * (latent.creditGrowth - IS_CURVE.creditNeutral) -
      IS_CURVE.exchangeRate *
        ((latent.exchangeRate - EXCHANGE.baseline) / 10) *
        inst.openness +
      IS_CURVE.confidence * latent.confidenceShock -
      IS_CURVE.supply * latent.supplyShock +
      latent.demandShock -
      ctx.gapMeanReversion * latent.outputGap) *
    dt
  next.outputGap = latent.outputGap + gapDelta

  // ---- 12. Okun: unemployment and employment momentum ---------------------
  // Steeper as the gap deepens — see `LABOR` for why this is not one number.
  const okunNow = okunAt(ctx.okun, latent.outputGap)
  const unemploymentTarget = latent.naturalUnemployment - okunNow * latent.outputGap
  const unemploymentDelta =
    LABOR.adjustment * diff.economyTempo * (unemploymentTarget - latent.unemployment) * dt
  next.unemployment = latent.unemployment + unemploymentDelta
  next.employmentMomentum =
    latent.employmentMomentum +
    LABOR.momentumSmoothing *
      (-unemploymentDelta / dt - latent.employmentMomentum) *
      dt

  next.realGrowth = latent.potentialGrowth + gapDelta / dt

  // ---- 13. Balance sheet and reserves -------------------------------------
  next.balanceSheetFlow = stance.assetPurchasePace - stance.runoffPace
  next.balanceSheet = latent.balanceSheet + next.balanceSheetFlow * dt
  const reservesTarget =
    BALANCE_SHEET.reservesBaseline +
    BALANCE_SHEET.reservesPerPurchase * (latent.balanceSheet - inst.initial.balanceSheet) -
    INSTRUMENT_EFFECTS.reverseRepo.reservesDrain * stance.reverseRepoLevel
  next.reserves =
    latent.reserves +
    BALANCE_SHEET.reservesDecay *
      (boundTarget('reserves', reservesTarget) - latent.reserves) *
      dt

  // ---- 14. The public finances --------------------------------------------
  //
  // Sargent and Wallace's unpleasant arithmetic, integrated rather than
  // indexed. See `FISCAL.publicFinances` for the whole argument; the short
  // version is that a rate rise reaches the interest bill at a speed set by
  // the average maturity of the debt, and that lag is the mechanism.
  const pf = FISCAL.publicFinances
  const maturity = pf.maturityYears[inst.id]

  // The stock rolls over. A share 1/maturity of it reprices each year, at the
  // long rate the market is charging — which is the policy rate plus the term
  // premium plus whatever the sovereign's own credit is worth, and is
  // therefore where the committee's decision actually enters.
  const marketRate = latent.policyRate + latent.termPremium
  next.effectiveDebtRate =
    latent.effectiveDebtRate + (1 / maturity) * (marketRate - latent.effectiveDebtRate) * dt

  next.debtService = (latent.publicDebt * next.effectiveDebtRate) / 100

  // The primary balance: structural, plus the automatic stabilisers, plus
  // whatever the government has decided to do. Not the player's doing in any
  // of its three parts, which is the point of showing it separately from the
  // interest bill, which is.
  const balanceTarget =
    pf.structuralBalance[inst.id] +
    pf.cyclicalBalance * latent.outputGap -
    pf.impulseBalance * latent.fiscalImpulse
  next.primaryBalance =
    latent.primaryBalance +
    pf.balanceAdjustment * (balanceTarget - latent.primaryBalance) * dt

  // And the ratio itself. The last term is the one people forget and it is
  // why debt ratios fall in an inflation: the denominator grows in nominal
  // terms, so a government that inflates its way through pays less of its
  // income in interest even as the rate rises.
  const nominalGrowth = latent.realGrowth + latent.inflationHeadline
  const deficit = next.debtService - next.primaryBalance
  next.publicDebt =
    latent.publicDebt + (deficit - (latent.publicDebt * nominalGrowth) / 100) * dt

  // And the index six other blocks read — the term premium, the
  // fiscal-dominance adviser, the event weights — kept, and now fed by the
  // ratio rather than replaced by it.
  //
  // **Additive, not substituted**, and that distinction is measured rather
  // than aesthetic. `debtPressure` is not a debt ratio: it is how much the
  // public finances constrain *this* central bank, and the engine opens the
  // Fed at 38 and the ECB at 52 although the United States carries the
  // larger debt — because the euro area's debt is a monetary problem in a way
  // a sovereign borrowing in its own currency at depth is not. Deriving the
  // index from the ratio inverted that ordering and moved the Fed's opening
  // by twenty points, which shifted the tutorial's balance enough to flip a
  // test that had been stable for sessions.
  //
  // So what the ratio contributes is its *rise above where the mandate
  // started*. A government whose debt is going up because the central bank
  // raised rates presses on the central bank; a government whose debt is
  // merely large does not press any harder today than it did yesterday.
  const debtTarget =
    inst.initial.debtPressure +
    FISCAL.debtFromImpulse * latent.fiscalImpulse * 3 +
    FISCAL.debtFromRealRate * Math.max(0, realPolicyRate(latent)) * 3 +
    pf.pressurePerDebtPoint * Math.max(0, latent.publicDebt - inst.initial.publicDebt)
  next.debtPressure =
    latent.debtPressure +
    FISCAL.debtDecay *
      (boundTarget('debtPressure', debtTarget) - latent.debtPressure) *
      dt

  // ---- 15. Institutional standing -----------------------------------------
  //
  // `credibilitySensitivity` scales what the committee *did*, not what happened
  // to it. That distinction is load-bearing and was not made here before.
  //
  // A harder difficulty should be less forgiving of your own errors — a broken
  // promise, a contradictory package, a whipsawed rate — and it is: the
  // conduct terms below and in `applyPolicyPackage` all carry the multiplier.
  // But the *economic* terms are already larger at a harder difficulty, because
  // its shocks are 1.45x bigger and 1.35x more severe, so multiplying the
  // resulting inflation miss and banking stress by 1.35 on top charged twice
  // for the same violence. Measured over 100 mandates played identically well
  // at each difficulty, with zero broken promises and zero contradictions in
  // both: the credibility trough sat at 60 on medium and **34 on hard**,
  // against a dismissal bar of 25 — so competent play at hard spent its whole
  // mandate nine points from revocation for reasons that had nothing to do
  // with how it was played. It is the same mistake `thresholdLeniency` was
  // making next door, and it dismissed 23-28 % of otherwise sound mandates.
  const sensitivity = diff.credibilitySensitivity
  const cred = INSTITUTIONAL.credibility
  // The headline miss is discounted by how much of it is cost-push pushed in
  // from outside domestic demand. A central bank's standing does not collapse
  // because headline is high during an oil shock; it collapses when people stop
  // believing inflation will be brought back — which is the anchoring term
  // immediately below. See `supplyMissForgiveness`.
  const missCharged =
    1 - cred.supplyMissForgiveness * supplyRegimePressure(latent)
  // Linear up to the knee and compressed beyond it: see `missKnee`. The
  // fictional modes never reach the knee, so this is the identity function
  // everywhere except in a historical scenario.
  // The glide path. What was inherited is forgiven at the first meeting and
  // not at the last; what is charged is the distance above the glide. See
  // `INSTITUTIONAL.credibility.inheritedForgivenessCap`.
  const forgiven =
    Math.min(
      cred.inheritedForgivenessCap,
      Math.max(0, ctx.inheritedMiss - cred.inheritedDeductible),
    ) *
    (1 - ctx.mandateElapsed)
  // What the judges read for headline (QUESTIONS #77): with the energy shock
  // explained and believed, the energy on top counts as the model's anchored
  // households already perceive it (`LOOK_THROUGH`).
  const perceivedHeadline = latent.inflationHeadline - explainedEnergy(latent, target, ctx.explained === true)
  const rawMiss = Math.max(0, Math.abs(perceivedHeadline - target) - forgiven)
  const chargedMiss =
    rawMiss <= cred.missKnee
      ? rawMiss
      : cred.missKnee + (rawMiss - cred.missKnee) * cred.missCompression

  // What a committee earns by bearing the cost of getting the anchor back —
  // zero whenever the anchor is where it should be, because then there is
  // nothing to prove. See `resolve` in config/model.ts.
  const anchorAdrift = Math.abs(latent.expectedInflationLong - target)
  const adriftShare = clamp((anchorAdrift - 1) / cred.resolveLiveAt, 0, 1)
  const resolveEarned =
    cred.resolve *
    clamp(expostRealRateGap(latent) / cred.resolveFullAt, 0, 1) *
    adriftShare +
    // A committee that has stopped defending a number is read as one that
    // will not blink. Worth nothing when the anchor is fine, for the same
    // reason as the term above: there is nothing to prove.
    (stance.operatingProcedure === 'reserve_target'
      ? RESERVE_TARGETING.credibility * adriftShare
      : 0)

  const credibilityTarget =
    cred.ceiling -
    // What happened to you: unscaled, because the difficulty is already in the
    // size of the miss and of the stress.
    cred.inflationMiss * chargedMiss * missCharged +
    resolveEarned -
    cred.anchoring * (1 - latent.anchoring) -
    cred.bankingStress * latent.bankingStress -
    // What you did: scaled, because a harder mandate judges your own errors
    // more harshly.
    cred.brokenPromise * ctx.guidance.brokenPromises * sensitivity +
    Math.min(cred.keptPromiseCap, cred.keptPromise * ctx.guidance.keptPromises)
  next.credibility =
    latent.credibility +
    cred.adjustment *
      (boundTarget('credibility', credibilityTarget) - latent.credibility) *
      dt

  // The public judges outcomes and nothing else — there is no conduct term
  // here at all — so none of it is scaled, for the same reason.
  const pub = INSTITUTIONAL.publicTrust
  const publicTrustTarget =
    pub.ceiling -
    pub.inflation * Math.max(0, perceivedHeadline - target) -
    pub.unemployment * Math.max(0, unemploymentGap(latent)) -
    pub.policyRate * Math.max(0, latent.policyRate - pub.policyRateTolerance)
  next.publicTrust =
    latent.publicTrust +
    pub.adjustment *
      (boundTarget('publicTrust', publicTrustTarget) - latent.publicTrust) *
      dt

  const mkt = INSTITUTIONAL.marketTrust
  const marketTrustTarget =
    mkt.ceiling -
    mkt.brokenPromise * ctx.guidance.brokenPromises * sensitivity -
    mkt.volatility * Math.max(0, latent.marketVolatility - VOLATILITY.base)
  next.marketTrust =
    latent.marketTrust +
    mkt.adjustment *
      (boundTarget('marketTrust', marketTrustTarget) - latent.marketTrust) *
      dt

  // ---- Minsky: what calm is building -------------------------------------
  //
  // Calm is the *absence* of every warning sign at once — quiet markets, a
  // sound banking system, an output gap near zero and inflation near the
  // objective. That is the state in which leverage is built and risk is
  // repriced as safe, and it is exactly the state in which this game used to
  // fall silent for eight meetings at a time.
  //
  // Measured on published-style aggregates rather than on any one variable,
  // so a player cannot hold fragility down by managing a single number.
  const fr = INSTITUTIONAL.fragility
  // Continuous, and weighted toward the *mandate* rather than toward market
  // noise. The first version was four hard gates, two of them on volatility
  // and banking stress — the two variables an event perturbs — so once the
  // generator started firing regularly the accumulator never left single
  // figures and the crises it exists to build never arrived. Calm is the
  // player succeeding, which is the state the complaint described: "the
  // economy was going well, I set reasonable rates, I clicked hold eight
  // times."
  // Shared with the cockpit, which names the largest cause (QUESTIONS #65).
  const calm = calmOf(latent, target)
  next.fragility = Math.max(
    0,
    Math.min(100, latent.fragility + fr.build * calm * dt),
  )

  const pol = INSTITUTIONAL.politicalPressure
  // The political economy of success, which this model had backwards. A
  // government leans hardest on a central bank when there is *no* crisis to
  // justify the cost of credit: unemployment is low, inflation is at target,
  // and the only visible thing the bank is doing is keeping borrowing
  // expensive. Pressure that only rose with trouble made the quiet mandates
  // quiet in a second way, and it is not how the record reads either — 1972
  // was a boom. The terms, and their order, live in `politics/pressure.ts`.
  const politicalTarget = pressureTarget(
    pressureTerms(latent, target, stance.transmissionProtection, calm),
  )
  next.politicalPressure =
    latent.politicalPressure +
    pol.adjustment *
      (boundTarget('politicalPressure', politicalTarget) - latent.politicalPressure) *
      dt

  // ---- 16. Market-implied policy path -------------------------------------
  // The textbook rule, moved by the rule the chair has shown (QUESTIONS #77).
  const benchmark = taylorBenchmark(latent, inst.id, target) + (ctx.learnedDeviation ?? 0)
  const guided = ctx.guidance.impliedRatePath
  const commitmentShare =
    guided === null ? 0 : COMMUNICATION.commitmentWeight[ctx.guidance.commitment]
  const guidanceCredibility = (latent.credibility / 100) * commitmentShare
  const guidanceWeight =
    MARKET_EXPECTATIONS.guidanceWeightSlope * guidanceCredibility
  const benchmarkWeight =
    MARKET_EXPECTATIONS.taylorWeightBase * (1 - guidanceCredibility)
  const currentWeight = MARKET_EXPECTATIONS.currentWeight
  const totalWeight = guidanceWeight + benchmarkWeight + currentWeight
  // The Taylor benchmark has no floor: in a deflation it prescribes a deeply
  // negative rate, and markets will not price a rate the bank cannot set. The
  // floor is modelled rather than left to the safety rail in `bounds.ts`,
  // because a nominal path that stops falling while prices keep falling is the
  // mechanism by which doing nothing becomes a tightening. See
  // `MARKET_EXPECTATIONS.belowFloorAllowance`.
  const marketRateTarget = Math.max(
    pricedPathFloor(inst.id),
    (guidanceWeight * (guided ?? latent.policyRate) +
      benchmarkWeight * benchmark +
      currentWeight * latent.policyRate) /
      totalWeight,
  )
  next.marketExpectedRate =
    latent.marketExpectedRate +
    MARKET_EXPECTATIONS.adjustment *
      (boundTarget('marketExpectedRate', marketRateTarget) - latent.marketExpectedRate) *
      dt

  // ---- 17. Roll the lag buffers forward -----------------------------------
  // What the economy feels of the rate, not the rate alone: the chair's grip
  // is amplified here, once, by `EFFECT_GAIN` (config/amplification.ts), so
  // that everything read off these buffers — demand, through the IS curve and
  // the rate's part of financial conditions, and the duration losses of a
  // fast tightening on banks — grows by the same factor. The rest of the
  // conditions index (spreads, stress, the currency) is left as it is: the
  // world moves it as much as the committee, and the instruments' own parts
  // of it are amplified where they enter.
  const extra = gripExtra(next, ctx.rateReference)
  const nextLags: LagBuffers = {
    realRateGap: pushLag(lags.realRateGap, realRateGap(next) + extra),
    balanceSheetImpulse: pushLag(lags.balanceSheetImpulse, next.balanceSheetFlow),
    financialConditions: pushLag(
      lags.financialConditions,
      financialConditionsIndex(next, inst.id) + FINANCIAL_CONDITIONS.rateGap * extra,
    ),
  }

  return { latent: next, lags: nextLags }
}

/**
 * The part of the energy on top of core that an explained, believed
 * statement takes off what the public charges (QUESTIONS #77,
 * `LOOK_THROUGH`): zero unless explained, unless core sits within
 * `coreWithin` of the objective; otherwise the energy above
 * `energyPassAnchored`'s share, times credibility / 100.
 */
export function explainedEnergy(latent: LatentState, target: number, explained: boolean): number {
  if (!explained) return 0
  if (Math.abs(latent.inflationCore - target) > LOOK_THROUGH.coreWithin) return 0
  const energy = Math.max(0, latent.inflationHeadline - latent.inflationCore)
  return energy * (1 - EXPECTATIONS.energyPassAnchored) * clamp(latent.credibility / 100, 0, 1)
}
