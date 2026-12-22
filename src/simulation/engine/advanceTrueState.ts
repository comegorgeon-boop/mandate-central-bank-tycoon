import type { DiagnosticEvent } from '../types/core.ts'
import type { EventEffect, PendingEventEffect } from '../types/events.ts'
import type { LatentState, SimulationState } from '../types/state.ts'
import { restorePrng, type Prng } from '../rng/prng.ts'
import { LATENT_BOUNDS, clamp, clampLatentState } from '../config/bounds.ts'
import { getInstitution } from '../config/institutions.ts'
import { DT, SUBSTEPS_PER_MEETING, YEARS_PER_MEETING } from '../config/time.ts'
import { advanceSubstep } from './dynamics.ts'
import { IS_CURVE, LABOR, PHILLIPS } from '../config/model.ts'
import {
  anchorFragilityOf,
  inflationTargetFor,
  measurementRegime,
  rateReferenceFor,
  scenarioOf,
} from '../scenarios/scenarios.ts'
import { feltRateGap, learnedRuleDeviation } from './indices.ts'
import { buildLagKernel } from './lags.ts'
import { advanceMembers, fragmentationDrag } from './members.ts'
import { NEUTRAL_EFFECTS, effectsOf } from '../euro/architecture.ts'

/**
 * Advances the latent economy from one policy meeting to the next.
 *
 * The interval is integrated in several smaller internal sub-steps rather
 * than one jump. Delayed event consequences are queued against a specific
 * sub-step, so they land part-way between meetings instead of snapping into
 * place exactly when the player sits down again.
 */

/**
 * Applies a set of additive effects to a latent state.
 *
 * Each result is held inside the range of the variable it touches. An event
 * that adds twelve points of stress to a system already at ninety-five is
 * behaving normally, not producing an arithmetic failure, so it should not
 * end up in the diagnostics that exist to report the latter.
 */
export function applyEffects(
  latent: LatentState,
  effects: readonly EventEffect[],
): LatentState {
  if (effects.length === 0) return latent
  const next = { ...latent }
  for (const effect of effects) {
    const [min, max] = LATENT_BOUNDS[effect.variable]
    next[effect.variable] = clamp(next[effect.variable] + effect.delta, min, max)
  }
  return next
}

/** Splits the queue into effects due at or before `step` and the rest. */
function dueEffects(
  pending: readonly PendingEventEffect[],
  step: number,
): {
  readonly due: readonly EventEffect[]
  /** Which events those consequences belonged to, for the interval trace. */
  readonly dueEventIds: readonly string[]
  readonly remaining: readonly PendingEventEffect[]
} {
  if (pending.length === 0) return { due: [], dueEventIds: [], remaining: pending }

  const due: EventEffect[] = []
  const dueEventIds: string[] = []
  const remaining: PendingEventEffect[] = []
  for (const entry of pending) {
    if (entry.fireAtStep <= step) {
      due.push(...entry.effects)
      if (!dueEventIds.includes(entry.eventId)) dueEventIds.push(entry.eventId)
    } else {
      remaining.push(entry)
    }
  }
  return {
    due,
    dueEventIds,
    remaining: remaining.length === pending.length ? pending : remaining,
  }
}

/**
 * One internal sub-step of the interval, as the engine actually computed it.
 *
 * Produced so the interface can show the quarter *passing* rather than cutting
 * to its end. Nothing here is interpolated or invented: these are the states
 * the integrator went through, and the alternative — tweening between two
 * meetings — would be an animation that shows the player something the model
 * never computed.
 */
export interface IntervalStep {
  readonly stepIndex: number
  readonly latent: LatentState
  /** Events whose queued consequences landed immediately before this step. */
  readonly landedEventIds: readonly string[]
}

export interface AdvanceResult {
  readonly state: SimulationState
  readonly steps: readonly IntervalStep[]
}

export function advanceTrueState(state: SimulationState): SimulationState {
  return advanceTrueStateTraced(state).state
}

/**
 * The same advance with every random innovation at its mean: the economy's
 * *expected* path from here, the shocks already in it fading at their own
 * pace and the event consequences already queued landing when due.
 *
 * What a forecast is (QUESTIONS #66). The cockpit's "if you hold" ran the
 * live generator forward, so each meeting's two-year figure was one draw of
 * sixteen meetings of weather, a different draw at every meeting: on Fed
 * medium it moved by 2.4 points a meeting with nothing new in the economy
 * (tester round 7: "2.4 → 4.6 → 3.3 → 5.2 → 1.6 → 0.5 → 5.5"), and a hike
 * could raise it. Never used by the live run.
 */
export function advanceExpectedState(state: SimulationState): SimulationState {
  return advanceTrueStateTraced(state, true).state
}

/** A generator whose every normal draw is its mean. */
function quietPrng(prng: Prng): Prng {
  return {
    ...prng,
    gaussian: (mean = 0) => mean,
    getState: () => prng.getState(),
    fork: (label: string) => prng.fork(label),
  }
}

/**
 * The same advance, keeping the sub-steps it passed through.
 *
 * `advanceTrueState` is this with the trace discarded, so there is exactly one
 * implementation and the animation can never drift from the simulation.
 */
export function advanceTrueStateTraced(state: SimulationState, expected = false): AdvanceResult {
  const institution = getInstitution(state.config.institution)
  // `measurementRegime`, not `getDifficulty`: a scenario may carry its own
  // ambient shock scale, and the substep reads `difficulty.shockScale` for
  // every stochastic draw. Everything else in the profile is identical.
  const difficulty = measurementRegime(state.config)
  const kernel = buildLagKernel(state.config.difficulty)
  // 1 in an ordinary mandate; a historical scenario says how hard its own
  // economy was to move. See `Scenario.rateTransmission`.
  const scenario = scenarioOf(state.config)
  const rateTransmission = scenario?.rateTransmission ?? 1
  const architecture =
    state.config.architecture === undefined
      ? NEUTRAL_EFFECTS
      : effectsOf(state.config.architecture)
  const phillipsGapSlope = scenario?.phillipsGapSlope ?? PHILLIPS.gapSlope
  const gapMeanReversion = scenario?.gapMeanReversion ?? IS_CURVE.meanReversion
  const okun = scenario?.okun ?? LABOR.okun
  const inflationTarget = inflationTargetFor(state.config)
  const anchorFragility = anchorFragilityOf(state.config)
  // The economy this mandate opened on, read off its own first snapshot — so
  // a replay, a counterfactual arm and a doctrine trial all judge the
  // institution against the same inheritance the player was handed.
  const opening = state.history[0]?.latent ?? state.latent
  const inheritedMiss = Math.abs(opening.inflationHeadline - inflationTarget)
  const mandateElapsed = Math.min(
    1,
    state.meetingIndex / Math.max(1, state.config.meetingCount),
  )
  const live = restorePrng(state.rng)
  const prng = expected ? quietPrng(live) : live
  // What the chair's grip is measured from: see `gripExtra`.
  const rateReference = rateReferenceFor(state.config, state.meetingIndex)
  // What markets have learned of the chair's own rule (QUESTIONS #77).
  const learnedDeviation = learnedRuleDeviation(state.history, state.config.institution, inflationTarget)

  const diagnostics: DiagnosticEvent[] = []
  let latent = state.latent
  let members = state.members
  let lags = state.lags
  let pending = state.pendingEffects
  let stepIndex = state.stepIndex

  const steps: IntervalStep[] = []

  for (let substep = 0; substep < SUBSTEPS_PER_MEETING; substep += 1) {
    // Queued consequences land before the step that integrates them.
    const { due, dueEventIds, remaining } = dueEffects(pending, stepIndex)
    let landedEventIds: readonly string[] = []
    if (due.length > 0) {
      latent = clampLatentState(applyEffects(latent, due), stepIndex, diagnostics)
      pending = remaining
      landedEventIds = dueEventIds
    }

    const advanced = advanceSubstep(
      latent,
      lags,
      {
        institution,
        difficulty,
        stance: state.stance,
        guidance: state.guidance,
        kernel,
        rateTransmission,
        phillipsGapSlope,
        gapMeanReversion,
        okun,
        inflationTarget,
        anchorFragility,
        inheritedMiss,
        mandateElapsed,
        ...(scenario?.structuralNaturalRate === true ? { naturalRateBase: opening.naturalUnemployment } : {}),
        rateReference,
        learnedDeviation,
        explained: (state.lookThrough ?? null) !== null,
        dt: DT,
      },
      prng,
    )

    stepIndex += 1
    latent = clampLatentState(advanced.latent, stepIndex, diagnostics)
    // The area's members move on the same sub-step and off the same
    // restriction the aggregate just responded to, so dispersion and the
    // aggregate can never describe different quarters.
    members = advanceMembers(members, latent, feltRateGap(latent, rateReference), DT, architecture)
    // What the strained members cost the area (QUESTIONS #39, point 4).
    // Zero until a spread passes the transmission break, and zero outside a
    // currency area, so every other mandate is bit for bit what it was.
    // Not on easy: the tutorial's economy is healthy by design and must stay
    // servable from the order line alone (`orderOnly.test.ts`); every
    // historical chair runs on its own rules, medium or above.
    const drag = state.config.difficulty === 'easy' ? 0 : fragmentationDrag(members)
    if (drag > 0) {
      latent = clampLatentState({ ...latent, outputGap: latent.outputGap - drag * DT }, stepIndex, diagnostics)
    }
    lags = advanced.lags
    steps.push({ stepIndex, latent, landedEventIds })
  }

  const meetingIndex = state.meetingIndex + 1
  const timeYears = state.timeYears + YEARS_PER_MEETING

  return {
    state: {
      ...state,
      meetingIndex,
      stepIndex,
      timeYears,
      latent,
      members,
      lags,
      rng: prng.getState(),
      pendingEffects: pending,
      diagnostics:
        diagnostics.length > 0
          ? [...state.diagnostics, ...diagnostics]
          : state.diagnostics,
      history: [...state.history, { meetingIndex, timeYears, latent, members }],
    },
    steps,
  }
}
