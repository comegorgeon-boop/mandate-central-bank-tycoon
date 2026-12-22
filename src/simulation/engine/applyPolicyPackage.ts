import type { DiagnosticEvent } from '../types/core.ts'
import type {
  GuidanceState,
  InstrumentId,
  PolicyContradiction,
  PolicyPackage,
  PolicyRejection,
  PolicyStance,
  PolicyValidation,
} from '../types/policy.ts'
import type { LatentState, SimulationState } from '../types/state.ts'
import { clamp, clampLatentState } from '../config/bounds.ts'
import { EFFECT_GAIN } from '../config/amplification.ts'
import { getDifficulty, meetsDifficulty } from '../config/difficulty.ts'
import { promiseHorizon } from '../config/promiseHorizon.ts'
import { getInstitution } from '../config/institutions.ts'
import type { ObservationSet } from '../types/observation.ts'
import { committeeViews } from '../policy/staffRule.ts'
import {
  chairMoveOf,
  committeeVote,
  dissentingBloc,
  type CommitteeVote,
} from '../policy/committeeVote.ts'
import { settleCall, type CallOutcome } from '../policy/forecastCall.ts'
import { pledgeDue, pledgeStakes } from '../scoring/pledge.ts'
import {
  COMMUNICATION_AVAILABILITY,
  POLICY_RATE_FLOOR,
  getInstrument,
  getInstrumentRange,
} from '../config/instruments.ts'
import {
  BANKING,
  COMMUNICATION,
  INSTITUTIONAL,
  LOOK_THROUGH,
  MARKET_EXPECTATIONS,
  RESERVE_TARGETING,
  SPREADS,
  VOLATILITY,
} from '../config/model.ts'
import {
  GUIDANCE_DELIVERY_TOLERANCE,
  GUIDANCE_REVERSAL_JUSTIFICATION,
} from '../config/thresholds.ts'
import { hashGaussian } from '../rng/prng.ts'
import { scenarioOf } from '../scenarios/scenarios.ts'
import { effectivePolicyRate, runSeedString } from './initialState.ts'
import { pricedPathFloor } from './indices.ts'
import { repriceMembers } from './members.ts'
import { effectsOf } from '../euro/architecture.ts'
import { demandConsequences, politicalDemand } from '../politics/demands.ts'

/**
 * How much of a stated refusal a silent one is worth.
 *
 * A committee that lets a public request go unanswered has refused it, and
 * the engine prices that as resisting at a discount rather than as a third
 * option. The pressure still rises in full — the government did not get what
 * it asked for — and only the credit for holding is reduced, because standing
 * up in public and saying no is the part that is worth something.
 */
const SILENCE_DISCOUNT = 0.35

/**
 * Validating and applying a confirmed policy package.
 *
 * Validation is total: an action that is unknown, unavailable to this
 * institution, locked at this difficulty, duplicated, non-finite, out of
 * bounds, off the allowed increment, or that would push the rate through its
 * floor is rejected and the package is not applied at all.
 *
 * Contradictions are different. An internally inconsistent package — easing
 * the rate while draining the balance sheet, talking hawkish while cutting —
 * is a legitimate choice the player may have reasons for. It is reported so
 * the confirmation screen can show it, and it costs credibility when
 * confirmed, but it never blocks the decision.
 */

export type PolicyApplication =
  | {
      readonly ok: true
      readonly state: SimulationState
      readonly validation: PolicyValidation
      /**
       * How the committee voted on this package, and what the published
       * record cost in credibility.
       *
       * It lives here, and not in `submitMeeting`, because a vote is part of
       * what a decision *does*. The first version charged the credibility in
       * `submitMeeting` and `enginePathParity.test.tsx` caught it within the
       * hour: that test plays one mandate through the interface and one
       * through the engine's own functions, and the engine path calls this
       * directly. Anything that moves the economy and is not in here is a
       * thing the two paths disagree about.
       */
      readonly vote: CommitteeVote
      /**
       * A published forecast that came due at this meeting, with which way it
       * went. Null when none was outstanding or none was due.
       */
      readonly call: CallOutcome | null
    }
  | { readonly ok: false; readonly validation: PolicyValidation }

/** Floating-point-tolerant multiple check for instrument increments. */
function isMultipleOf(value: number, increment: number): boolean {
  if (increment <= 0) return true
  const ratio = value / increment
  return Math.abs(ratio - Math.round(ratio)) < 1e-6
}

function magnitudeOf(
  pkg: PolicyPackage,
  instrument: string,
): number | undefined {
  return pkg.actions.find((action) => action.instrument === instrument)?.magnitude
}

/**
 * How keyed-up markets already are, on a scale where roughly 1 is what one of
 * the event catalog's major crises produces on its own and a genuine pile-up
 * of trouble can exceed it.
 *
 * Read from the state a decision *inherits* — the caller always passes the
 * pre-decision latent — never from anything the decision itself is about to
 * move. This is what makes "reassure at the right moment" a judgement of
 * whether the words matched the moment they were said into, not the moment
 * the decision itself just created.
 */
export function crisisIntensity(latent: LatentState): number {
  const volatility = Math.max(0, latent.marketVolatility - VOLATILITY.base) / 25
  const banking = Math.max(0, latent.bankingStress - BANKING.base) / 30
  const spread = Math.max(0, latent.creditSpread - SPREADS.base) / 1.5
  const geopolitical = Math.max(0, latent.geopoliticalRisk - 25) / 45
  return clamp(
    0.4 * volatility + 0.3 * banking + 0.15 * spread + 0.15 * geopolitical,
    0,
    1.6,
  )
}

/**
 * Whether a package does anything beyond words about a live crisis: a rate
 * move, an escalated liquidity or support instrument, or a binding guidance
 * commitment. Used only to judge a reassuring tone — calm words backed by
 * none of this, in a real crisis, are spin rather than reassurance.
 */
function addressesCrisis(pkg: PolicyPackage, priorStance: PolicyStance): boolean {
  const rateMove = magnitudeOf(pkg, 'policy_rate')
  if (rateMove !== undefined && rateMove !== 0) return true

  const escalated = (instrument: InstrumentId, prior: number): boolean => {
    const magnitude = magnitudeOf(pkg, instrument)
    return magnitude !== undefined && magnitude > prior
  }
  if (escalated('discount_window', priorStance.discountWindowLevel)) return true
  if (escalated('swap_lines', priorStance.swapLinesLevel)) return true
  if (escalated('transmission_protection', priorStance.transmissionProtection)) return true
  if (escalated('targeted_refinancing', priorStance.targetedRefinancing)) return true
  const purchases = magnitudeOf(pkg, 'asset_purchases')
  if (purchases !== undefined && purchases > priorStance.assetPurchasePace) return true

  const commitment = pkg.communication?.commitment
  return commitment === 'conditional_path' || commitment === 'strong_commitment'
}

export function validatePolicyPackage(
  state: SimulationState,
  pkg: PolicyPackage,
): PolicyValidation {
  const { institution, difficulty } = state.config
  const scenario = scenarioOf(state.config)
  const rejections: PolicyRejection[] = []
  const seen = new Set<string>()

  for (const action of pkg.actions) {
    const definition = getInstrument(action.instrument)

    if (!definition) {
      rejections.push({
        instrument: action.instrument,
        code: 'unknown_instrument',
        message: `"${action.instrument}" is not a recognised instrument.`,
      })
      continue
    }

    if (seen.has(action.instrument)) {
      rejections.push({
        instrument: action.instrument,
        code: 'duplicate_instrument',
        message: `${definition.label[institution]} was set more than once in this package.`,
      })
      continue
    }
    seen.add(action.instrument)

    if (!definition.availableTo.includes(institution)) {
      rejections.push({
        instrument: action.instrument,
        code: 'unavailable_for_institution',
        message: `${definition.id} is not part of the ${getInstitution(institution).shortName} toolkit.`,
      })
      continue
    }

    if (!meetsDifficulty(difficulty, definition.availableFrom)) {
      rejections.push({
        instrument: action.instrument,
        code: 'unavailable_at_difficulty',
        message: `${definition.label[institution]} unlocks at ${definition.availableFrom} difficulty.`,
      })
      continue
    }

    // A historical scenario withholds what had not been invented yet. Checked
    // in the engine rather than only in the desk, because a package assembled
    // anywhere — a replay, a doctrine's alternative mandate, a sweep — must
    // not be able to reach for a tool the year did not have.
    if (scenario !== null && scenario.withheldInstruments.includes(definition.id)) {
      rejections.push({
        instrument: action.instrument,
        code: 'unavailable_in_scenario',
        message: `${definition.label[institution]} did not exist in ${scenario.subtitle}.`,
      })
      continue
    }

    if (!Number.isFinite(action.magnitude)) {
      rejections.push({
        instrument: action.instrument,
        code: 'non_finite_magnitude',
        message: `${definition.label[institution]} was given a value that is not a finite number.`,
      })
      continue
    }

    const range = getInstrumentRange(definition, difficulty, scenario?.instrumentRanges)
    if (action.magnitude < range.min) {
      rejections.push({
        instrument: action.instrument,
        code: 'below_minimum',
        message: `${definition.label[institution]} cannot go below ${range.min}.`,
      })
      continue
    }
    if (action.magnitude > range.max) {
      rejections.push({
        instrument: action.instrument,
        code: 'above_maximum',
        message: `${definition.label[institution]} cannot go above ${range.max}.`,
      })
      continue
    }
    if (!isMultipleOf(action.magnitude, range.increment)) {
      rejections.push({
        instrument: action.instrument,
        code: 'invalid_increment',
        message: `${definition.label[institution]} moves in steps of ${range.increment}.`,
      })
      continue
    }

    if (action.instrument === 'policy_rate') {
      const resulting = state.stance.targetRate + action.magnitude / 100
      const floor = POLICY_RATE_FLOOR[institution]
      if (resulting < floor - 1e-9) {
        rejections.push({
          instrument: action.instrument,
          code: 'effective_rate_below_floor',
          message: `That move would set the policy rate at ${resulting.toFixed(2)} %, below the ${floor.toFixed(2)} % effective lower bound.`,
        })
      }
    }
  }

  // The operating procedure: a decision about what the dial means, offered
  // once, by one scenario, at one meeting.
  if (pkg.procedure != null) {
    const offeredAt = scenario?.procedureChoiceAt ?? null
    if (offeredAt === null) {
      rejections.push({
        instrument: null,
        code: 'unavailable_in_scenario',
        message: 'This committee does not choose its operating procedure.',
      })
    } else if (state.meetingIndex !== offeredAt) {
      rejections.push({
        instrument: null,
        code: 'unavailable_in_scenario',
        message:
          'The operating procedure is decided once, at the meeting that ' +
          'decides it, and stands for the rest of the mandate.',
      })
    }
  }

  const availability = COMMUNICATION_AVAILABILITY[difficulty]
  const communication = pkg.communication
  if (communication) {
    // Volcker's Fed communicated constantly and committed to nothing: the
    // FOMC did not announce its policy decisions until 1994, and after
    // October 1979 it was not targeting the rate it would have been
    // announcing. Withholding `forward_guidance` covers the instrument; this
    // covers the words, which are still available at every strength short of
    // a promise. See `docs/SCENARIOS.md`.
    if (
      scenario !== null &&
      scenario.withheldInstruments.includes('forward_guidance') &&
      (communication.commitment === 'conditional_path' ||
        communication.commitment === 'strong_commitment')
    ) {
      rejections.push({
        instrument: null,
        code: 'unavailable_in_scenario',
        message:
          'This committee does not announce its decisions, and cannot promise ' +
          'a path for a rate it is not announcing.',
      })
    }
    if (!availability.channels.includes(communication.channel)) {
      rejections.push({
        instrument: null,
        code: 'channel_unavailable_at_difficulty',
        message: `The ${communication.channel.replace('_', ' ')} channel is not available at ${difficulty} difficulty.`,
      })
    }
    if (!availability.commitments.includes(communication.commitment)) {
      rejections.push({
        instrument: null,
        code: 'communication_unavailable_at_difficulty',
        message: `A ${communication.commitment.replace('_', ' ')} is not available at ${difficulty} difficulty.`,
      })
    }
  }

  return {
    ok: rejections.length === 0,
    rejections,
    contradictions: rejections.length === 0 ? detectContradictions(state, pkg) : [],
  }
}

/** Internally inconsistent combinations. Reported, priced, never blocked. */
export function detectContradictions(
  state: SimulationState,
  pkg: PolicyPackage,
): readonly PolicyContradiction[] {
  const contradictions: PolicyContradiction[] = []

  const rateMove = (magnitudeOf(pkg, 'policy_rate') ?? 0) / 100
  const purchases = magnitudeOf(pkg, 'asset_purchases') ?? state.stance.assetPurchasePace
  const runoff = magnitudeOf(pkg, 'balance_sheet_runoff') ?? state.stance.runoffPace

  if (purchases > 0 && runoff > 0) {
    contradictions.push({
      code: 'purchases_and_runoff_together',
      message:
        'The package buys assets and lets the portfolio run off at the same time. ' +
        'Markets read this as an institution arguing with itself.',
      severity: 0.6,
    })
  }

  if (rateMove < -0.1 && runoff > 0) {
    contradictions.push({
      code: 'easing_rate_while_tightening_balance_sheet',
      message:
        'Cutting the policy rate while draining the balance sheet sends opposite ' +
        'signals through the rate and asset-price channels.',
      severity: 0.4,
    })
  }

  if (rateMove > 0.1 && purchases > 0) {
    contradictions.push({
      code: 'tightening_rate_while_expanding_balance_sheet',
      message:
        'Raising the policy rate while expanding the balance sheet sends opposite ' +
        'signals through the rate and asset-price channels.',
      severity: 0.4,
    })
  }

  const communication = pkg.communication
  if (communication) {
    const tone = COMMUNICATION.toneSignal[communication.tone]
    if (tone > 0.2 && rateMove < -0.1) {
      contradictions.push({
        code: 'hawkish_guidance_with_rate_cut',
        message: 'The statement reads hawkish while the decision cuts the policy rate.',
        severity: 0.7,
      })
    }
    if (tone < -0.2 && rateMove > 0.1) {
      contradictions.push({
        code: 'dovish_guidance_with_rate_hike',
        message: 'The statement reads dovish while the decision raises the policy rate.',
        severity: 0.7,
      })
    }

    const prior = state.guidance
    const guidanceMove = magnitudeOf(pkg, 'forward_guidance')
    if (
      communication.commitment === 'strong_commitment' &&
      prior.impliedRatePath !== null &&
      COMMUNICATION.commitmentWeight[prior.commitment] >= 0.65 &&
      guidanceMove !== undefined
    ) {
      const priorDirection = Math.sign(prior.impliedRatePath - state.latent.policyRate)
      const newDirection = Math.sign(guidanceMove)
      if (priorDirection !== 0 && newDirection !== 0 && priorDirection !== newDirection) {
        contradictions.push({
          code: 'strong_commitment_reverses_recent_strong_commitment',
          message:
            'This binds the institution to a path opposite to the one it committed ' +
            'to at a recent meeting.',
          severity: 1.0,
        })
      }
    }
  }

  const stressed = state.latent.bankingStress > BANKING.base * 1.8
  const escalations =
    (magnitudeOf(pkg, 'discount_window') ?? 0) +
    (magnitudeOf(pkg, 'swap_lines') ?? 0) +
    (magnitudeOf(pkg, 'transmission_protection') ?? 0)
  if (!stressed && escalations >= 2) {
    contradictions.push({
      code: 'liquidity_support_without_stress',
      message:
        'Escalating emergency facilities into a calm system invites markets to ask ' +
        'what the central bank can see that they cannot.',
      severity: 0.5,
    })
  }

  return contradictions
}

/**
 * Folds a package into the standing stance.
 *
 * `policy_rate` and `forward_guidance` are expressed as a change in basis
 * points; every other instrument sets a level that stays in force until the
 * player changes it.
 */
function deriveStance(state: SimulationState, pkg: PolicyPackage): PolicyStance {
  const stance = { ...state.stance }

  // Taken once and standing thereafter. Validation has already refused it
  // anywhere but the meeting the scenario names.
  if (pkg.procedure != null) stance.operatingProcedure = pkg.procedure

  for (const action of pkg.actions) {
    switch (action.instrument) {
      case 'policy_rate':
        stance.targetRate = state.stance.targetRate + action.magnitude / 100
        break
      case 'asset_purchases':
        stance.assetPurchasePace = action.magnitude
        break
      case 'balance_sheet_runoff':
        stance.runoffPace = action.magnitude
        break
      case 'forward_guidance':
        // Recorded in the guidance state, not in the standing stance.
        break
      case 'iorb_spread':
        stance.iorbSpread = action.magnitude
        break
      case 'discount_window':
        stance.discountWindowLevel = action.magnitude
        break
      case 'reverse_repo':
        stance.reverseRepoLevel = action.magnitude
        break
      case 'swap_lines':
        stance.swapLinesLevel = action.magnitude
        break
      case 'deposit_facility_spread':
        stance.depositFacilitySpread = action.magnitude
        break
      case 'minimum_reserves':
        stance.minimumReserves = action.magnitude
        break
      case 'targeted_refinancing':
        stance.targetedRefinancing = action.magnitude
        break
      case 'transmission_protection':
        stance.transmissionProtection = action.magnitude
        break
    }
  }

  return stance
}

/**
 * Combined inflation and output-gap surprise since a past meeting.
 *
 * Used to decide whether reversing published guidance was forced by events or
 * was simply a change of mind.
 */
function shockSince(state: SimulationState, meetingIndex: number): number {
  const snapshot = state.history.find((entry) => entry.meetingIndex === meetingIndex)
  if (!snapshot) return 0
  return (
    Math.abs(state.latent.inflationHeadline - snapshot.latent.inflationHeadline) +
    Math.abs(state.latent.outputGap - snapshot.latent.outputGap)
  )
}

export function applyPolicyPackage(
  state: SimulationState,
  pkg: PolicyPackage,
  /**
   * What was published before this meeting — the figures the committee has in
   * front of it when it votes.
   *
   * Passed in rather than generated here, for two reasons. It is the set the
   * player was actually shown, so the vote is cast on the same numbers they
   * decided from; and `generateObservation` observes every series and builds
   * every forecast fan, which doubled the cost of a decision when this
   * function called it for itself — enough to time out a test that plays
   * several hundred mandates.
   *
   * Omitted means **there was no committee to ask**, not "ask a fresh one".
   * Callers that construct a state directly are not modelling a published
   * meeting, and a vote invented for them would be a committee nobody saw.
   */
  observation?: ObservationSet,
): PolicyApplication {
  const validation = validatePolicyPackage(state, pkg)
  if (!validation.ok) return { ok: false, validation }

  const difficulty = getDifficulty(state.config.difficulty)
  const sensitivity = difficulty.credibilitySensitivity
  const stance = deriveStance(state, pkg)
  const { institution } = state.config

  // The vote, on the figures the committee had in front of it.
  const vote = committeeVote(
    observation === undefined
      ? []
      : committeeViews(observation, institution, state.config.difficulty),
    chairMoveOf(pkg),
    institution,
  )

  // How keyed-up markets already are, judged from what the committee
  // inherited walking in — see `crisisIntensity`. Governs how hard every word
  // in this package lands.
  const crisis = crisisIntensity(state.latent)
  const crisisAmplifier = 1 + COMMUNICATION.crisisAmplifier * crisis

  const previousRate = state.latent.policyRate
  // Under reserve targeting the voted rate is a *midpoint* and the market
  // finds the rest. The offset is drawn from a stateless hash rather than the
  // run's own generator, so a mandate played with and without the reform
  // consumes the same random sequence and the two remain comparable — which
  // is the whole premise of the counterfactual arms elsewhere in this build.
  const band =
    stance.operatingProcedure === 'reserve_target'
      ? clamp(
          hashGaussian(
            0,
            RESERVE_TARGETING.bandSd,
            runSeedString(state.config),
            'reserve_band',
            state.meetingIndex,
          ),
          -RESERVE_TARGETING.bandLimit,
          RESERVE_TARGETING.bandLimit,
        )
      : 0
  const newRate = Math.max(
    POLICY_RATE_FLOOR[institution],
    effectivePolicyRate(stance, state.config.institution) + band,
  )
  const actualMove = newRate - previousRate

  const latent: LatentState = {
    ...state.latent,
    policyRate: newRate,
    balanceSheetFlow: stance.assetPurchasePace - stance.runoffPace,
  }

  // ---- Policy surprise ----------------------------------------------------
  // Markets front-run part of the path they have priced; the surprise is what
  // the decision does beyond that.
  const expectedMove = clamp(
    (state.latent.marketExpectedRate - previousRate) * 0.35,
    -1.5,
    1.5,
  )
  const surprise = actualMove - expectedMove
  latent.marketVolatility += VOLATILITY.policySurprise * Math.abs(surprise) * 0.5
  latent.marketTrust -=
    INSTITUTIONAL.marketTrust.surprise * Math.abs(surprise) * 0.25 * sensitivity

  // And what the surprise buys, which until now was nothing. A move the market
  // had priced is already in long rates before the committee sits; one it had
  // not moves them on the day, so an unanticipated tightening reaches the real
  // economy harder than an anticipated one of the same size.
  //
  // Signed, not absolute: this is reach in the direction you moved, not a
  // reward for being erratic. It decays through the ordinary term-premium
  // dynamics, so it is a kick rather than a new level.
  latent.termPremium += INSTITUTIONAL.marketTrust.surpriseReach * surprise

  // The priced path answers the surprise on the day (QUESTIONS #68,
  // `MARKET_EXPECTATIONS.surprisePassThrough`, Kuttner 2001): the part of the
  // move the market had not priced reprices the year ahead within the hour.
  latent.marketExpectedRate = Math.max(
    pricedPathFloor(institution),
    latent.marketExpectedRate + MARKET_EXPECTATIONS.surprisePassThrough * surprise,
  )

  // ---- Sovereign spreads, on the day --------------------------------------
  //
  // Sovereign debt reprices within minutes of a decision, not at the next
  // quarter. Until now member spreads only moved inside `advanceMembers`,
  // which runs a sub-step later, so the one channel that makes a currency
  // area's problem visible *immediately* was the one channel that waited.
  //
  // Loaded by debt, which is the whole mechanism: a surprise tightening is a
  // larger shock to the member paying the most to roll its stock than to the
  // member paying the least, and it is why a single decision reprices six
  // sovereigns by six different amounts within the hour.
  const members =
    state.members.length === 0
      ? state.members
      : repriceMembers(
          state.members,
          surprise,
          crisis,
          state.config.architecture === undefined
            ? Number.POSITIVE_INFINITY
            : effectsOf(state.config.architecture).spreadCap,
        )

  // ---- Communication ------------------------------------------------------
  const communication = pkg.communication
  if (communication) {
    const reach = COMMUNICATION.channelReach[communication.channel]
    const credibilityShare = latent.credibility / 100
    const tone = COMMUNICATION.toneSignal[communication.tone]

    // Floored, because a dovish statement cannot talk the priced path below a
    // rate the bank is unable to set. This is the write that walked the
    // variable into the safety rail in `bounds.ts` during deflationary hard
    // mandates: `dynamics.ts` had already settled the path at its bottom, and
    // the statement pushed it through. See
    // `MARKET_EXPECTATIONS.belowFloorAllowance`.
    latent.marketExpectedRate = Math.max(
      pricedPathFloor(institution),
      latent.marketExpectedRate +
        COMMUNICATION.toneMarketImpact * tone * reach * credibilityShare * crisisAmplifier,
    )
    // What words do to the economy is amplified with every other lever
    // (config/amplification.ts); what they do to the priced path above is a
    // market's belief, not an effect, and is not.
    latent.expectedInflationShort -=
      EFFECT_GAIN *
      COMMUNICATION.toneExpectationImpact * tone * reach * credibilityShare * crisisAmplifier
    latent.anchoring = clamp(
      latent.anchoring +
        EFFECT_GAIN *
        COMMUNICATION.emphasisAnchoringSupport[communication.emphasis] *
          reach *
          credibilityShare,
      0,
      1,
    )

    if (communication.tone === 'alarmed') {
      latent.marketVolatility += COMMUNICATION.alarmVolatility * reach * crisisAmplifier
    }

    if (communication.tone === 'reassuring' && crisis > COMMUNICATION.reassuranceCrisisFloor) {
      if (addressesCrisis(pkg, state.stance)) {
        // Earned: there is something to reassure people about, and the
        // package backs the words with an actual response to it.
        latent.publicTrust += COMMUNICATION.reassuranceTrust * reach * crisis
        latent.marketTrust += COMMUNICATION.reassuranceMarketTrust * reach * crisis
        latent.marketVolatility -=
          COMMUNICATION.reassuranceVolatilityRelief * reach * crisis
      } else {
        // Hollow: calm words with nothing behind them, during a real crisis —
        // spin, priced like a broken promise rather than earning trust.
        latent.credibility -= COMMUNICATION.hollowReassuranceCost * crisis * sensitivity
        latent.marketTrust -= COMMUNICATION.hollowReassuranceCost * crisis
      }
    }
  } else if (crisis > COMMUNICATION.silenceCrisisThreshold) {
    // Saying nothing at all while markets are in real trouble is a choice,
    // not a neutral default.
    latent.marketTrust -= COMMUNICATION.silenceCrisisCost * crisis
    latent.marketVolatility += COMMUNICATION.silenceCrisisVolatility * crisis
  }

  // ---- The promise ledger --------------------------------------------------
  // Guidance is a promise about where the rate will be roughly a year out,
  // and a binding promise is judged three ways: by the moves made under it, by
  // what replaces it, and at maturity. Three exploits this block closes, each
  // of which made talk free: holding forever under a hawkish promise used to
  // accrue kept-promise credit without a single delivered move; a promise of
  // "no further moves" had no sign and so could never be broken; and restating
  // a promise every meeting reset its clock, so it never came due.
  const prior = state.guidance
  const horizon = promiseHorizon(state.config.difficulty)
  let brokenPromises = prior.brokenPromises
  let keptPromises = prior.keptPromises
  let carried: GuidanceState = prior

  const breakPromise = (): void => {
    // The escape hatch scales with the promise's age: `shockSince` measures
    // total drift since issuance, and a year of ordinary economic weather
    // already drifts past the immediate-reversal bar, so a flat bar would
    // excuse nearly every default at maturity. An old promise is only excused
    // by a genuine upheaval, not by the year having happened.
    const age = state.meetingIndex - prior.issuedAtMeeting
    // Scaled by the economy's tempo: where it answers three times faster
    // (easy, medium — `DifficultyConfig.economyTempo`), ordinary weather
    // drifts three times as far in a meeting, and an unscaled bar excused
    // every reversal.
    const bar =
      GUIDANCE_REVERSAL_JUSTIFICATION * (1 + age / horizon)
    if (shockSince(state, prior.issuedAtMeeting) >= bar) return
    brokenPromises += 1
    latent.credibility -= INSTITUTIONAL.credibility.brokenPromise * sensitivity
    latent.marketTrust -= INSTITUTIONAL.marketTrust.brokenPromise
  }

  const priorPath = prior.impliedRatePath
  if (priorPath !== null) {
    const binding = COMMUNICATION.commitmentWeight[prior.commitment] >= 0.65
    const matured =
      state.meetingIndex - prior.issuedAtMeeting >= horizon

    if (matured) {
      // The promise comes due, today's decision included, and then expires
      // either way: a promise about next year cannot go on pulling
      // expectations three years later. An unbinding bias expires unjudged.
      if (binding) {
        if (Math.abs(newRate - priorPath) <= GUIDANCE_DELIVERY_TOLERANCE) {
          keptPromises += 1
        } else {
          breakPromise()
        }
      }
      carried = { ...prior, impliedRatePath: null }
    } else if (binding && Math.abs(actualMove) >= 0.2) {
      // Before maturity only moves are judged: a step toward the announced
      // path is a delivery, a step away from it repudiates it — in either
      // direction, because a path overshot is as unannounced as one abandoned
      // — and holding is neither. The credit for a promise comes from
      // delivering it, not from sitting under it.
      const before = Math.abs(previousRate - priorPath)
      const after = Math.abs(newRate - priorPath)
      if (after > before + 1e-9) {
        breakPromise()
        // Broken is settled: a statement replacing it the same meeting is a
        // fresh promise, not a second break of the same one — which it was,
        // counted and charged twice for a single cut.
        carried = { ...prior, impliedRatePath: null }
      }
      // A step toward the path is not yet a promise kept (QUESTIONS #66): it
      // was counted as one here and again at maturity, so one promise read
      // "You delivered the path you published" at two meetings running and
      // banked its credit twice (tester round 7). It is judged once, when it
      // comes due, or when a new statement replaces it after arrival.
    }
  }

  const guidanceMove = magnitudeOf(pkg, 'forward_guidance')
  let guidance: GuidanceState
  if (guidanceMove === undefined) {
    guidance = { ...carried, brokenPromises, keptPromises }
  } else {
    const announcedPath = newRate + guidanceMove / 100
    const commitment = communication?.commitment ?? 'weak_bias'

    // Replacing an unexpired binding promise is judged by what was left of
    // it. A promise the rate has already reached is settled — kept — and the
    // new announcement starts a fresh one: stepping down the commitment after
    // arriving is mission accomplished, not a walk-back. A promise still
    // outstanding can be restated within tolerance, keeping the original
    // clock so maturity cannot be postponed forever; rewriting it further
    // than that, or withdrawing the commitment while the path is undelivered,
    // is the promise broken with words instead of with the rate.
    let issuedAt = state.meetingIndex
    const carriedPath = carried.impliedRatePath
    if (
      carriedPath !== null &&
      COMMUNICATION.commitmentWeight[carried.commitment] >= 0.65
    ) {
      const outstanding = Math.abs(carriedPath - newRate)
      const rewritten = Math.abs(announcedPath - carriedPath)
      const withdrawn = COMMUNICATION.commitmentWeight[commitment] < 0.65
      if (outstanding <= GUIDANCE_DELIVERY_TOLERANCE) {
        keptPromises += 1
      } else if (rewritten > GUIDANCE_DELIVERY_TOLERANCE || withdrawn) {
        breakPromise()
      } else {
        issuedAt = carried.issuedAtMeeting
      }
    }

    guidance = {
      impliedRatePath: announcedPath,
      commitment,
      tone: communication?.tone ?? 'neutral',
      issuedAtMeeting: issuedAt,
      brokenPromises,
      keptPromises,
    }
  }

  // ---- The priced path answers the announced one, the same day -------------
  // Sized by how much of a path was announced and how much the announcer is
  // believed — with the credibility the announcement itself just cost, so a
  // volte-face is discounted the moment it is made.
  if (guidanceMove !== undefined && guidance.impliedRatePath !== null) {
    const reach = communication ? COMMUNICATION.channelReach[communication.channel] : 1
    const jump = clamp(
      COMMUNICATION.guidanceMarketJump *
        (latent.credibility / 100) *
        COMMUNICATION.commitmentWeight[guidance.commitment] *
        reach *
        crisisAmplifier,
      0,
      1,
    )
    // Floored for the same reason as the statement above: an announced path
    // below the floor is not a path markets can price.
    latent.marketExpectedRate = Math.max(
      pricedPathFloor(institution),
      latent.marketExpectedRate +
        jump * (guidance.impliedRatePath - latent.marketExpectedRate),
    )
  }

  // ---- Answering the government -------------------------------------------
  //
  // A demand is a question put to the committee from outside it, and the
  // answer lands in the institution's standing rather than in the economy.
  // See `politics/demands.ts` for the whole design and for why there is no
  // third answer.
  //
  // **No answer is an answer.** A committee that leaves a public request
  // unanswered has declined it, quietly, and the engine treats that as
  // resisting at a discount: it earns less back than a committee that says no
  // out loud, and it still raises the pressure. A demand that could be
  // ignored for free would not be a demand.
  const demand = politicalDemand(state)
  if (demand !== null) {
    const answered = pkg.demandResponse ?? null
    const effect = demandConsequences(demand, answered ?? 'resist')
    const quiet = answered === null ? SILENCE_DISCOUNT : 1
    latent.politicalPressure += effect.politicalPressure
    latent.credibility += effect.credibility * quiet
    latent.anchoring = clamp(latent.anchoring + effect.anchoring * quiet, 0, 1)
    latent.publicTrust += effect.publicTrust
    if (effect.marketExpectedRate !== 0) {
      latent.marketExpectedRate = Math.max(
        pricedPathFloor(institution),
        latent.marketExpectedRate + effect.marketExpectedRate,
      )
    }
  }

  // ---- Cost of an internally contradictory package ------------------------
  let packageContradictionCost = 0
  for (const contradiction of validation.contradictions) {
    packageContradictionCost += contradiction.severity
  }
  if (packageContradictionCost > 0) {
    const inconsistencyCost = COMMUNICATION.inconsistencyCost[state.config.difficulty]
    latent.credibility -= inconsistencyCost * packageContradictionCost * sensitivity
    latent.marketTrust -= inconsistencyCost * packageContradictionCost
  }

  // ---- Cost of reversing the previous meeting's direction -----------------
  // Independent of the words: whipsawing the rate erodes confidence in the
  // institution's own judgement even when nothing said about it contradicts
  // anything. `history` holds one snapshot per meeting already sat through,
  // so the last two entries are exactly "walking into this meeting" and
  // "walking into the previous one" — their difference is last meeting's move.
  //
  // Billed at every difficulty, against a free allowance that widens with the
  // noise and the mandate length — see `COMMUNICATION.freeReversals`. It used
  // to be billed on easy alone, because one allowance tuned for easy's quiet
  // data read medium and hard's legitimately jumpier committees as sabotage.
  // Measured, the two are nowhere near each other at any difficulty: competent
  // play reverses 0.0 to 3.4 times a mandate, deliberate sabotage 9 to 15.
  const sinceLast = state.history.at(-1)
  const sinceTwoAgo =
    state.history.length >= 2 ? state.history[state.history.length - 2] : undefined
  let reversalCount = state.reversalCount
  if (sinceLast !== undefined && sinceTwoAgo !== undefined) {
    const previousMove = sinceLast.latent.policyRate - sinceTwoAgo.latent.policyRate
    if (
      Math.sign(previousMove) !== 0 &&
      Math.sign(actualMove) !== 0 &&
      Math.sign(previousMove) !== Math.sign(actualMove)
    ) {
      reversalCount += 1
      // The first `freeReversals` are a genuine pivot's benefit of the doubt;
      // the cost escalates with how many have already happened.
      const billedAt =
        reversalCount - COMMUNICATION.freeReversals[state.config.difficulty]
      if (billedAt > 0) {
        const reversed = Math.min(Math.abs(actualMove), Math.abs(previousMove))
        latent.credibility -= COMMUNICATION.reversalCost * reversed * billedAt * sensitivity
        latent.marketTrust -= COMMUNICATION.reversalCost * reversed * billedAt
      }
    }
  }

  // ---- The published forecast, settled and re-issued -----------------------
  //
  // A call comes due two meetings after it was made and is judged on what the
  // agency *printed*, not on the latent truth: a committee is believed or not
  // according to the published figure, and at hard that number carries noise
  // the committee cannot see through. Settled before a new call is recorded,
  // so a committee can close one wager and open another in the same meeting.
  let call = state.call
  const settled =
    call === null
      ? null
      : settleCall(
          state,
          call,
          observation?.indicators.headline_inflation?.value ?? null,
        )
  if (settled !== null) {
    latent.credibility = Math.max(
      0,
      Math.min(100, latent.credibility + settled.credibility),
    )
    call = null
  }
  // A new call is accepted **only when none is outstanding.** A committee that
  // could republish every meeting would never have one come due, and the
  // first version did exactly that: the wager was overwritten a meeting after
  // it was made, every time, so it never once settled and the reveal was
  // unreachable code. You make a call and you live with it.
  if (call === null && pkg.call !== undefined && pkg.call !== null) {
    call = {
      centre: pkg.call.centre,
      band: pkg.call.band,
      issuedAtMeeting: state.meetingIndex,
    }
  }

  // ---- The dated objective, paid when it settles ---------------------------
  // Recorded once, at the meeting it is named; paid in credibility the
  // meeting inflation is found halfway back, or charged the meeting the date
  // arrives without it. See `scoring/pledge.ts` for the stakes and why
  // keeping pays more than missing costs.
  let pledge = state.pledge ?? null
  let pledgeSettled: 'kept' | 'missed' | null = null
  if (pledge !== null) {
    pledgeSettled = pledgeDue(state, pledge)
    if (pledgeSettled !== null) {
      const stakes = pledgeStakes(pledge.by - pledge.issuedAt)
      const change = (pledgeSettled === 'kept' ? stakes.reward : -stakes.cost) * sensitivity
      latent.credibility = Math.max(0, Math.min(100, latent.credibility + change))
      pledge = null
    }
  } else if (pkg.pledge !== undefined && pkg.pledge !== null && state.history.length <= 1) {
    pledge = { ...pkg.pledge, issuedAt: state.meetingIndex }
  }

  // The energy shock explained (QUESTIONS #77, `LOOK_THROUGH`): stands from
  // the statement that says it until energy no longer lifts headline.
  let lookThrough = state.lookThrough ?? null
  if (latent.inflationHeadline - latent.inflationCore < LOOK_THROUGH.energyFrom) lookThrough = null
  else if (lookThrough === null && pkg.communication?.emphasis === 'energy') lookThrough = { issuedAt: state.meetingIndex }

  // Charged last, on top of everything else the package cost: the record is
  // published with the decision, so it lands with it.
  if (vote.credibilityCost > 0) {
    latent.credibility = Math.max(0, latent.credibility - vote.credibilityCost)
  }

  const diagnostics: DiagnosticEvent[] = []
  const clamped = clampLatentState(latent, state.stepIndex, diagnostics)

  return {
    ok: true,
    validation,
    vote,
    call: settled,
    state: {
      ...state,
      latent: clamped,
      members,
      stance,
      guidance,
      call,
      pledge,
      lookThrough,
      // Accumulated across the mandate, never reset — see
      // `SimulationState.contradictionCost`'s own doc comment for why.
      contradictionCost: state.contradictionCost + packageContradictionCost,
      reversalCount,
      /*
       * **A bloc, held across meetings.** Reset the moment the room comes back
       * behind the chair, because what ends an ECB presidency is a policy a
       * part of the Council cannot accept *and which is held anyway* — a
       * single divided meeting is ordinary central banking and the vote
       * already prices it in credibility.
       *
       * Counted for both institutions and read only for one: a Fed chair who
       * loses the room loses it at the reappointment hearing instead, which
       * `endConditions` already models through political pressure. Counting it
       * anyway costs a number and means the Fed's own record is there if a
       * later pass wants it.
       */
      councilDissent: dissentingBloc(vote)
        ? state.councilDissent + 1
        : 0,
      diagnostics:
        diagnostics.length > 0
          ? [...state.diagnostics, ...diagnostics]
          : state.diagnostics,
    },
  }
}
