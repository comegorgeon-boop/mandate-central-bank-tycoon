import type { PolicyAction, PolicyPackage } from '../types/policy.ts'
import { rehearseMeeting, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { getDifficulty } from '../config/difficulty.ts'
import { getInstitution } from '../config/institutions.ts'
import { getInstrument, getInstrumentRange, POLICY_RATE_FLOOR } from '../config/instruments.ts'
import { inflationTargetFor } from '../scenarios/scenarios.ts'
import { toolkitPackage } from './toolkitRule.ts'
import { staffRecommendation } from './staffRule.ts'
import { projectPath } from './projection.ts'
import { MEETINGS_PER_YEAR } from '../config/time.ts'

/**
 * The tutor: easy's adviser, who says exactly what to do (BRIEF, PHASE 2bis,
 * point 3).
 *
 * > « FACILE = UN VRAI TUTORIEL. Un conseiller me dit absolument tout ce qu'il
 * > faut faire, à chaque réunion. Si je l'applique à la lettre, je gagne. »
 *
 * Unlike the staff rule — a fallible colleague reading the same prints — the
 * tutor is a teacher, built to be right. It is a **rollout**: for each rate
 * move around the competent rule's own, it plays the mandate on from a copy
 * of the session — that move now, then the competent rule — to the end of
 * the tutorial, and recommends the move that reaches the goal soonest (or,
 * if none does in the window, that ends closest to it). Because the
 * competent rule's move is among the candidates and every rollout continues
 * with it, the tutor is never worse than the rule it improves on.
 *
 * **It reads the forecast's future** (QUESTIONS #70). The copies run
 * through `rehearseMeeting`: no new event, every innovation at its mean, the
 * shocks in play fading — the road the cockpit's forecast draws. Before #70
 * they ran through `submitMeeting`, events included, so the tutor prepared
 * for shocks the forecast under its order could not show (testers, rounds
 * 7–9: "the tutor's orders often go against the game's own forecast").
 * Measured (`dev/tutorAgreement.ts`, `dev/tutorHold.ts`): following still
 * wins 40/40 on both institutions, median 8 meetings, as before. It exists
 * only on easy. Nothing is written back; the live run is untouched however
 * often this is called. (Reversible: default `future` to 'drawn'.)
 *
 * **Sooner, not nearer.** The tutor answers "what reaches the goal soonest",
 * the forecast "where is each line in two years". On the expected road the
 * two still part at about 44 % of the tutor's moves (a hike that brings
 * inflation under its bar sooner lands below 2 % two years out, after the
 * tutorial has ended). The advice carries both counts (`holdMeetingsToGoal`,
 * `twoYears`) so the order can say why, on screen (`tutorOrder`).
 *
 * The words are the competent rule's: easy does not ask the player for a
 * tone (`choosesTone` is false there).
 */

/** Rate moves tried around the competent rule's, as steps either way. */
const STEPS_EACH_WAY = 4

/**
 * The stances compared, as a shift of the rate the staff rule aims at, in
 * points. Zero is the rule itself; the tutor may lean harder or softer, and
 * keeps leaning through the rollout, which a one-meeting tweak cannot. A
 * shift rather than a heavier weight on the miss: measured, heavier weights
 * all asked for the desk's largest move at once and brought on a banking
 * crisis in projection, leaving nothing between gentle and reckless.
 */
const FIRMNESS = [0, 0.5, 1, 1.5, 2.5, -0.5] as const

/** Rollout length cap, in meetings: the tutorial's own backstop. */
const MAX_ROLLOUT = 36

export interface TutorAdvice {
  /** The package to submit, exactly. */
  readonly pkg: PolicyPackage
  /** The rate move in basis points, already a valid step. */
  readonly basisPoints: number
  /** Meetings until the goal is reached on this advice, or null if not in the window. */
  readonly meetingsToGoal: number | null
  /** The goal's two bars, for the sentence. */
  readonly goal: { readonly inflationBelow: number; readonly unemploymentBelow: number }
  /** Meetings to the goal on the same road if the rate is held now (null: not in the window). */
  readonly holdMeetingsToGoal: number | null
  /**
   * The move against holding, two years out on the forecast (QUESTIONS #70):
   * +1 closer to the line's objective, −1 further, 0 level, on the printed
   * one-decimal figure, as the cockpit's lane judges it.
   */
  readonly twoYears: { readonly core: -1 | 0 | 1; readonly jobs: -1 | 0 | 1 }
}

/** The forecast's horizon, two years of meetings (`cockpit/readings.ts` HORIZON). */
const TWO_YEARS = 2 * MEETINGS_PER_YEAR

function laneSide(withYou: number, held: number, objective: number): -1 | 0 | 1 {
  const printed = (x: number) => Math.round(x * 10) / 10
  if (printed(withYou) === printed(held)) return 0
  return Math.abs(printed(withYou) - objective) < Math.abs(printed(held) - objective) ? 1 : -1
}

function twoYearsOf(session: RunSession, pkg: PolicyPackage): TutorAdvice['twoYears'] {
  const paths = projectPath(session.state, pkg, ['core_inflation', 'unemployment'], TWO_YEARS)
  const core = paths?.core_inflation
  const jobs = paths?.unemployment
  if (core === undefined || jobs === undefined) return { core: 0, jobs: 0 }
  return {
    core: laneSide(core.withPackage[TWO_YEARS]!, core.holding[TWO_YEARS]!, inflationTargetFor(session.state.config)),
    jobs: laneSide(jobs.withPackage[TWO_YEARS]!, jobs.holding[TWO_YEARS]!, session.state.latent.naturalUnemployment),
  }
}

function wordsFor(bp: number, base: PolicyPackage): PolicyPackage['communication'] {
  // The competent rule's words, whatever the move: in easy the statement is
  // not the player's choice (no tone, nothing to commit), and measured, a
  // tone retuned to the tutor's move cost four ECB seeds in forty.
  void bp
  return base.communication
}

function packageFor(bp: number, base: PolicyPackage): PolicyPackage {
  const others: readonly PolicyAction[] = base.actions.filter((action) => action.instrument !== 'policy_rate')
  return {
    actions: bp === 0 ? [...others] : [{ instrument: 'policy_rate', magnitude: bp }, ...others],
    communication: wordsFor(bp, base),
  }
}

/**
 * Plays the competent rule from `session` for up to `depth` meetings. Lower
 * is better: the meetings to the goal when it is reached, otherwise a large
 * number plus the final distance to the goal.
 */
/** The competent rule's package, with its rate move taken at a given firmness. */
function firmPackage(session: RunSession, firmness: number): PolicyPackage {
  const { institution, difficulty } = session.state.config
  const base = toolkitPackage(session, institution, difficulty)
  if (firmness === 0) return base
  const advice = staffRecommendation(session.observation, institution, difficulty)
  const instrument = getInstrument('policy_rate')
  const range = instrument === undefined ? null : getInstrumentRange(instrument, difficulty)
  if (advice === null || range === null) return base
  const floor = POLICY_RATE_FLOOR[institution]
  const rate = session.state.latent.policyRate
  // The staff rule's own smoothing: a quarter of the way to the aim.
  const raw = (advice.desiredRate + firmness - rate) * 100 * 0.25
  let bp = Math.max(range.min, Math.min(range.max, Math.round(raw / range.increment) * range.increment))
  while (bp < 0 && rate + bp / 100 < floor - 1e-9) bp += range.increment
  return packageFor(bp, base)
}

/**
 * Which future a rollout plays through (QUESTIONS #70). `expected`: the
 * cockpit forecast's own (`rehearseMeeting`: no new event, innovations at
 * their mean), so the order and the forecast under it read the same road.
 * `drawn`: the run's own seeded future, events included — the tutor before
 * #70, kept for measurement (`dev/tutorAgreement.ts`).
 */
export type TutorFuture = 'expected' | 'drawn'

function step(session: RunSession, pkg: PolicyPackage, future: TutorFuture): RunSession | null {
  if (future === 'expected') return rehearseMeeting(session, pkg)
  const result = submitMeeting(session, pkg)
  return result.ok ? result.session : null
}

function rollout(
  session: RunSession,
  depth: number,
  goal: TutorAdvice['goal'],
  firmness: number,
  future: TutorFuture,
): { readonly value: number; readonly reached: number | null } {
  let current = session
  for (let meeting = 0; meeting <= depth; meeting += 1) {
    if (current.outcome.status !== 'active') {
      if (current.outcome.triggered === 'objective_met') return { value: meeting, reached: meeting }
      // A tutorial that ran out is scored by how close it ended, so the
      // tutor still has a gradient when nothing reaches the goal; a crisis
      // that ended the mandate is the worst outcome of all.
      if (current.outcome.triggered !== 'objective_missed') return { value: 10_000, reached: null }
      break
    }
    if (meeting === depth) break
    const next = step(current, firmPackage(current, firmness), future)
    if (next === null) break
    current = next
  }
  // Not reached in the window: how far from the goal it ends, aiming a little
  // inside the bars and weighing jobs, which are sticky, a little more.
  const latent = current.state.latent
  const distance =
    Math.max(0, latent.inflationCore - (goal.inflationBelow - 0.4)) ** 2 +
    (1.4 * Math.max(0, latent.unemployment - (goal.unemploymentBelow - 0.4))) ** 2 +
    Math.max(0, 70 - latent.credibility) ** 2 / 100
  return { value: 1_000 + distance, reached: null }
}

/**
 * The tutor's advice for this meeting. Null outside easy, or when the rate
 * is not on the desk.
 */
export function tutorAdvice(session: RunSession, future: TutorFuture = 'expected'): TutorAdvice | null {
  const { state } = session
  if (session.outcome.status !== 'active') return null
  const difficulty = getDifficulty(state.config.difficulty)
  if (!difficulty.showsPolicyHints) return null
  const instrument = getInstrument('policy_rate')
  if (instrument === undefined) return null
  const range = getInstrumentRange(instrument, state.config.difficulty)
  if (range === null) return null

  const institution = getInstitution(state.config.institution)
  const tutorial = difficulty.tutorialGoal
  const target = inflationTargetFor(state.config)
  const goal = {
    inflationBelow: target + (tutorial?.inflationAboveTargetBy ?? 1),
    unemploymentBelow: institution.initial.naturalUnemployment + (tutorial?.unemploymentAboveNaturalBy ?? 1.2),
  }
  const depth = Math.max(1, Math.min(MAX_ROLLOUT, (tutorial?.maxMeetings ?? MAX_ROLLOUT) - state.meetingIndex))

  const base = toolkitPackage(session, state.config.institution, state.config.difficulty)
  const baseBp = base.actions.find((action) => action.instrument === 'policy_rate')?.magnitude ?? 0
  const floor = POLICY_RATE_FLOOR[state.config.institution]

  let best: { bp: number; value: number; reached: number | null } | null = null
  // Ties go to the forecast (QUESTIONS #70): of two moves that reach the goal
  // at the same meeting, the one that does not read "further" two years out
  // on the lane under the order. Smaller than a meeting, so it never trades
  // a slower road for agreement; larger than the friction, so it decides ties.
  const againstForecast = (bp: number, pkg: PolicyPackage): number => {
    if (bp === 0) return 0
    const sides = twoYearsOf(session, pkg)
    return 0.02 * ((sides.core < 0 ? 1 : 0) + (sides.jobs < 0 ? 1 : 0))
  }
  // The competent rule's own move first, so ties keep it.
  const offsets = [0]
  for (let step = 1; step <= STEPS_EACH_WAY; step += 1) offsets.push(-step, step)
  for (const offset of offsets) {
    const bp = baseBp + offset * range.increment
    if (bp < range.min || bp > range.max) continue
    if (state.latent.policyRate + bp / 100 < floor - 1e-9) continue
    const next = step(session, packageFor(bp, base), future)
    if (next === null) continue
    const outcome = rollout(next, depth - 1, goal, 0, future)
    // A little friction per step away from the rule: equal outcomes keep it.
    const value = outcome.value + 0.01 * Math.abs(offset) + againstForecast(bp, packageFor(bp, base))
    if (best === null || value < best.value) {
      best = { bp, value, reached: outcome.reached === null ? null : outcome.reached + 1 }
    }
  }
  // Whole policies, kept up: the first move of the firmest that wins soonest.
  for (const firmness of FIRMNESS.slice(1)) {
    const pkg = firmPackage(session, firmness)
    const bp = pkg.actions.find((action) => action.instrument === 'policy_rate')?.magnitude ?? 0
    const next = step(session, pkg, future)
    if (next === null) continue
    const outcome = rollout(next, depth - 1, goal, firmness, future)
    const value = outcome.value + 0.01 * Math.abs((bp - baseBp) / range.increment) + againstForecast(bp, pkg)
    if (best === null || value < best.value) {
      best = { bp, value, reached: outcome.reached === null ? null : outcome.reached + 1 }
    }
  }
  if (best === null) return null

  const pkg = packageFor(best.bp, base)
  // The same road with the rate held now, then the competent rule: what the
  // order compares its move with when the two-year forecast reads against it.
  let holdMeetingsToGoal: number | null = best.bp === 0 ? best.reached : null
  if (best.bp !== 0) {
    const held = step(session, packageFor(0, base), future)
    if (held !== null) {
      const outcome = rollout(held, depth - 1, goal, 0, future)
      holdMeetingsToGoal = outcome.reached === null ? null : outcome.reached + 1
    }
  }
  return {
    pkg,
    basisPoints: best.bp,
    meetingsToGoal: best.reached,
    goal,
    holdMeetingsToGoal,
    twoYears: best.bp === 0 ? { core: 0, jobs: 0 } : twoYearsOf(session, pkg),
  }
}
