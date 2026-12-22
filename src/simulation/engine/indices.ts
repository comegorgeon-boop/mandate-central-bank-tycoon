import type { Institution } from '../types/core.ts'
import type { LatentState } from '../types/state.ts'
import {
  BALANCE_SHEET,
  BANKING,
  EXCHANGE,
  EXPECTATIONS,
  FINANCIAL_CONDITIONS,
  FRAGMENTATION,
  MARKET_EXPECTATIONS,
  SPREADS,
  SUPPLY_REGIME_BAND,
  TAYLOR,
} from '../config/model.ts'
import { EFFECT_GAIN } from '../config/amplification.ts'
import { clamp } from '../config/bounds.ts'
import { getInstitution } from '../config/institutions.ts'
import { POLICY_RATE_FLOOR } from '../config/instruments.ts'

/** Derived quantities shared by several blocks of the model. */

/** Policy rate deflated by one-year inflation expectations. */
export function realPolicyRate(latent: LatentState): number {
  return latent.policyRate - latent.expectedInflationShort
}

/** Real policy rate relative to neutral. Positive means restrictive. */
export function realRateGap(latent: LatentState): number {
  return realPolicyRate(latent) - latent.neutralRealRate
}

/**
 * How much the chair's grip adds to the stance the economy feels, in points
 * of real rate: `EFFECT_GAIN - 1` times the distance between the rate and its
 * reference (config/amplification.ts).
 *
 * The reference is the economy's own neutral rate in an invented economy, so
 * the felt gap is simply `EFFECT_GAIN` times the real-rate gap. In a
 * historical scenario it is the rate that prevailed at that meeting: the
 * opening and the shocks are the record's, a chair who sets history's rate
 * gets history's economy exactly, and only a departure from it is amplified.
 */
export function gripExtra(latent: LatentState, reference: number | null): number {
  const grip = reference === null ? realRateGap(latent) : latent.policyRate - reference
  return (EFFECT_GAIN - 1) * grip
}

/** The real-rate gap the economy responds to: `realRateGap` plus the grip. */
export function feltRateGap(latent: LatentState, reference: number | null): number {
  return realRateGap(latent) + gripExtra(latent, reference)
}

/**
 * Restrictiveness measured against *realised* inflation, not expected.
 *
 * The gauge the anchor and the institution's standing are rebuilt against, and
 * deliberately a different one from `realRateGap`.
 *
 * `realRateGap` deflates by one-year expectations, which is the right reading
 * for demand: what borrowers think they will repay in. It is the wrong reading
 * for *resolve*, because expectations are exactly the variable being rebuilt.
 * Deflating by them makes the measure circular — an unanchored economy reports
 * a low real rate however hard policy is actually being run, so nothing the
 * committee does registers as restrictive and the anchor can never come back.
 * Measured on this build: holding the funds rate at 9 % with realised
 * inflation at 4 % read as a real rate of 1.4 %, because expectations were
 * still sitting at 7.5 %.
 *
 * Against realised inflation the same stance reads +3.4 and the trap opens.
 * It also tracks the history it has to: 1979 reads negative, 1981 reads +9.
 *
 * Deflated by `anchorPrice`, not by headline (QUESTIONS #62): measured
 * against an energy-swollen headline, a chair running the funds rate three
 * points over core inflation read as loose, earned no resolve, and watched the
 * anchor fall at every hike.
 */
export function expostRealRateGap(latent: LatentState): number {
  return latent.policyRate - anchorPrice(latent) - latent.neutralRealRate
}

/**
 * The inflation the anchor is judged on (QUESTIONS #62): the bank's own
 * inflation, plus the share of energy even anchored households carry
 * (`EXPECTATIONS.energyPassAnchored`, the rule one-year expectations follow
 * when the anchor holds). Energy's wider reach into the anchor goes through
 * the expectations it lifts and the core it is let into, which the chair can
 * answer, not through the energy itself, which no rate removes.
 */
export function anchorPrice(latent: LatentState): number {
  return (
    latent.inflationCore +
    EXPECTATIONS.energyPassAnchored * (latent.inflationHeadline - latent.inflationCore)
  )
}

/** Unemployment above its natural rate. Positive means slack. */
export function unemploymentGap(latent: LatentState): number {
  return latent.unemployment - latent.naturalUnemployment
}

/**
 * A single summary of financial conditions. Positive means tighter than
 * neutral. Feeds the IS curve alongside the policy rate itself, which is how
 * spreads, valuations and the currency get their own grip on demand.
 */
export function financialConditionsIndex(
  latent: LatentState,
  institution: Institution,
): number {
  const openness = getInstitution(institution).openness
  const c = FINANCIAL_CONDITIONS
  return (
    c.rateGap * realRateGap(latent) +
    c.spread * (latent.creditSpread - SPREADS.base) +
    c.termPremium * (latent.termPremium - SPREADS.termBase) +
    c.bankingStress * (latent.bankingStress - BANKING.base) -
    c.assetPressure * latent.assetPricePressure +
    c.exchangeRate * (latent.exchangeRate - EXCHANGE.baseline) * openness
  )
}

/**
 * Share of policy that actually reaches the real economy.
 *
 * The impairment mechanism is institution-specific: sovereign fragmentation
 * for the ECB, regional banking stress for the Fed. Both are stored in the
 * `fragmentation` latent field on their own scales.
 */
export function transmissionEfficiency(
  latent: LatentState,
  institution: Institution,
): number {
  const cfg = institution === 'ecb' ? FRAGMENTATION.ecb : FRAGMENTATION.fed
  const impaired = Math.min(1, Math.max(0, latent.fragmentation) / cfg.impairmentScale)
  return 1 - cfg.impairment * impaired
}

/**
 * State dependence of asset purchases.
 *
 * Buying into a dysfunctional market — wide spreads, high volatility, a
 * stressed banking system — is highly effective: it restores intermediation
 * and relieves stress. Buying into a calm market with stretched valuations
 * does little for demand and mostly inflates asset prices further, which
 * returns later as banking stress when the boom unwinds.
 */
export function purchaseEffectiveness(latent: LatentState): {
  readonly multiplier: number
  readonly bubbleShare: number
} {
  const cfg = BALANCE_SHEET
  const volatilityComponent =
    Math.max(0, latent.marketVolatility - cfg.dysfunctionVolatilityPivot) /
    cfg.dysfunctionVolatilityScale
  const stressComponent =
    Math.max(0, latent.bankingStress - BANKING.base) / cfg.dysfunctionStressScale
  const dysfunction = Math.min(1, volatilityComponent + stressComponent)

  const multiplier =
    cfg.calmMinMultiplier +
    (cfg.dysfunctionMaxMultiplier - cfg.calmMinMultiplier) * dysfunction

  const bubbleShare = Math.min(
    1.5,
    Math.max(0, latent.assetPricePressure - cfg.bubblePivot) / 40,
  )

  return { multiplier, bubbleShare }
}

/**
 * Taylor-rule reference rate.
 *
 * Shown in the postmortem as a benchmark only. It is never applied
 * automatically and is never the uniquely correct policy: the ECB's lower gap
 * weight reflects its price-stability-first mandate, and neither rule accounts
 * for financial stability, transmission or credibility.
 */
export function taylorBenchmark(
  latent: LatentState,
  institution: Institution,
  // The objective the rule is written against. Optional so that the dozen
  // callers who are in an ordinary mandate stay unchanged, and explicit so
  // that a scenario with an objective of its own — 1929's gold standard is a
  // commitment to a price *level* — cannot be given the institution's 2 % by
  // accident. See `inflationTargetFor`.
  objective?: number,
): number {
  const target = objective ?? getInstitution(institution).inflationTarget
  return (
    latent.neutralRealRate +
    latent.inflationHeadline +
    TAYLOR.inflationWeight * (latent.inflationCore - target) +
    TAYLOR.gapWeight[institution] * latent.outputGap
  )
}

/**
 * The lowest policy path markets will price for this institution.
 *
 * Lives here rather than in either config file because it is the one place
 * where the instrument's floor (`POLICY_RATE_FLOOR`, a fact about cash) and
 * the market block's willingness to price through it
 * (`MARKET_EXPECTATIONS.belowFloorAllowance`, a fact about traders) have to
 * agree — and three separate blocks write to `marketExpectedRate`, so if they
 * do not all read the same floor one of them will walk the variable into the
 * safety rail. One of them did; see `belowFloorAllowance`.
 */
export function pricedPathFloor(institution: Institution): number {
  return POLICY_RATE_FLOOR[institution] - MARKET_EXPECTATIONS.belowFloorAllowance
}

/**
 * How far a cost-push shock has pushed the inflation target out of reach, 0 to 1.
 *
 * Zero in ordinary weather; one where no policy the desk could run would have
 * returned inflation to target inside a mandate, because the pressure comes
 * from outside domestic demand and the only trajectories that reach target get
 * there by destroying output.
 *
 * Lives here, alongside the other derived readings, because two very different
 * parts of the game have to agree on it: `dynamics.ts` charges the
 * institution's standing for an inflation miss, and `calculateScore.ts` decides
 * what objective the mandate is judged on. A version of this that lived in only
 * one of them would let the score forgive a miss the end conditions were still
 * ending the mandate over — which is exactly what happened.
 */
export function supplyRegimePressure(latent: LatentState): number {
  const { floor, full } = SUPPLY_REGIME_BAND
  return clamp((latent.supplyShock - floor) / (full - floor), 0, 1)
}

/**
 * The chair's own deviation from the markets' benchmark, as markets have
 * learned it from the decided meetings (QUESTIONS #77,
 * `MARKET_EXPECTATIONS.ruleMemory`). Zero at the first meeting; then the
 * weighted mean of `policyRate − taylorBenchmark` over the last decided
 * meetings, newest first, scaled by how much of a record there is
 * (`1 − memory^n`), so a single decision teaches markets a little and eight
 * teach them the rule.
 */
export function learnedRuleDeviation(
  history: readonly { readonly meetingIndex: number; readonly latent: LatentState }[],
  institution: Institution,
  objective: number,
): number {
  const memory = MARKET_EXPECTATIONS.ruleMemory
  if (memory <= 0) return 0
  const decided = history.filter((snapshot) => snapshot.meetingIndex >= 1).slice(-MARKET_EXPECTATIONS.ruleWindow)
  if (decided.length === 0) return 0
  let sum = 0
  let weights = 0
  for (let k = 0; k < decided.length; k += 1) {
    const snapshot = decided[decided.length - 1 - k]!
    const w = memory ** k
    sum += w * (snapshot.latent.policyRate - taylorBenchmark(snapshot.latent, institution, objective))
    weights += w
  }
  return (sum / weights) * (1 - memory ** decided.length)
}
