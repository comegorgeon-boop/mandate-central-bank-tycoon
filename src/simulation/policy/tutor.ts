import type { PolicyAction, PolicyPackage } from '../types/policy.ts'
import { submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { getDifficulty } from '../config/difficulty.ts'
import { getInstitution } from '../config/institutions.ts'
import { getInstrument, getInstrumentRange, POLICY_RATE_FLOOR } from '../config/instruments.ts'
import { inflationTargetFor } from '../scenarios/scenarios.ts'
import { toolkitPackage } from './toolkitRule.ts'
import { staffRecommendation } from './staffRule.ts'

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
 * **It reads the model's own future.** The copies run through
 * `submitMeeting`, events included, from the run's seed — so the tutor knows
 * what the coming meetings hold, as a tutorial's author does. That is why
 * following it wins every time (`dev/tutorHold.ts`), and why it exists only
 * on easy: on medium and hard the future is the player's problem. Nothing is
 * written back; the live run is untouched however often this is called.
 * (Reversible: docs/QUESTIONS.md.)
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

function rollout(
  session: RunSession,
  depth: number,
  goal: TutorAdvice['goal'],
  firmness: number = 0,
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
    const result = submitMeeting(current, firmPackage(current, firmness))
    if (!result.ok) break
    current = result.session
  }
  // Not reached in the window: how far from the goal it ends, aiming a little
  // inside the bars and weighing jobs, which are sticky, a little more.
  const latent = current.state.latent
  const distance =
    Math.max(0, latent.inflationHeadline - (goal.inflationBelow - 0.4)) ** 2 +
    (1.4 * Math.max(0, latent.unemployment - (goal.unemploymentBelow - 0.4))) ** 2 +
    Math.max(0, 70 - latent.credibility) ** 2 / 100
  return { value: 1_000 + distance, reached: null }
}

/**
 * The tutor's advice for this meeting. Null outside easy, or when the rate
 * is not on the desk.
 */
export function tutorAdvice(session: RunSession): TutorAdvice | null {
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
  // The competent rule's own move first, so ties keep it.
  const offsets = [0]
  for (let step = 1; step <= STEPS_EACH_WAY; step += 1) offsets.push(-step, step)
  for (const offset of offsets) {
    const bp = baseBp + offset * range.increment
    if (bp < range.min || bp > range.max) continue
    if (state.latent.policyRate + bp / 100 < floor - 1e-9) continue
    const result = submitMeeting(session, packageFor(bp, base))
    if (!result.ok) continue
    const outcome = rollout(result.session, depth - 1, goal)
    // A little friction per step away from the rule: equal outcomes keep it.
    const value = outcome.value + 0.01 * Math.abs(offset)
    if (best === null || value < best.value) {
      best = { bp, value, reached: outcome.reached === null ? null : outcome.reached + 1 }
    }
  }
  // Whole policies, kept up: the first move of the firmest that wins soonest.
  for (const firmness of FIRMNESS.slice(1)) {
    const pkg = firmPackage(session, firmness)
    const bp = pkg.actions.find((action) => action.instrument === 'policy_rate')?.magnitude ?? 0
    const result = submitMeeting(session, pkg)
    if (!result.ok) continue
    const outcome = rollout(result.session, depth - 1, goal, firmness)
    const value = outcome.value + 0.01 * Math.abs((bp - baseBp) / range.increment)
    if (best === null || value < best.value) {
      best = { bp, value, reached: outcome.reached === null ? null : outcome.reached + 1 }
    }
  }
  if (best === null) return null

  return {
    pkg: packageFor(best.bp, base),
    basisPoints: best.bp,
    meetingsToGoal: best.reached,
    goal,
  }
}
