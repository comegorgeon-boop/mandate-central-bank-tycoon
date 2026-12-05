import type { PolicyAction, PolicyPackage } from '../types/policy.ts'
import type { SimulationState } from '../types/state.ts'
import type { RunSession } from '../replay/replayRun.ts'
import { advanceTrueState } from '../engine/advanceTrueState.ts'
import { applyPolicyPackage } from '../engine/applyPolicyPackage.ts'
import { getDifficulty } from '../config/difficulty.ts'
import { getInstitution } from '../config/institutions.ts'
import { getInstrument, getInstrumentRange, POLICY_RATE_FLOOR } from '../config/instruments.ts'
import { inflationTargetFor } from '../scenarios/scenarios.ts'
import { toolkitPackage } from './toolkitRule.ts'

/**
 * The tutor: easy's adviser, who says exactly what to do (BRIEF, PHASE 2bis,
 * point 3).
 *
 * > « FACILE = UN VRAI TUTORIEL. Un conseiller me dit absolument tout ce qu'il
 * > faut faire, à chaque réunion. Si je l'applique à la lettre, je gagne. »
 *
 * Unlike the staff rule — a fallible colleague reading the same prints — the
 * tutor is a teacher, and it is built to be right. At each meeting it tries
 * every rate move the desk allows, runs the engine forward from a copy of
 * the present on each, holding afterwards and with procedural events off
 * (`policy/projection.ts`'s discipline: the model's own answer to "what does
 * this do", never the luck of the coming meetings), and recommends the move
 * whose projected path sits closest to the tutorial's two-number goal. The
 * standing instruments come from the competent toolkit rule, so a spread or
 * a stressed bank is answered too, and the words follow the deed.
 *
 * Its test is the brief's: a player who applies it to the letter wins every
 * easy mandate (`tutor.test.ts`, `dev/tutorHold.ts`).
 *
 * Pure: reads copies, never writes to the live run.
 */

/** How far ahead each candidate is projected, in meetings. */
const LOOKAHEAD = 8

/** Rate moves tried, as multiples of the desk's increment, either way. */
const STEPS_EACH_WAY = 6

/** Penalty per point of a move, a little friction so it does not churn. */
const MOVE_COST = 0.08

/** Extra penalty per step of a move against the last one: reversals cost standing. */
const REVERSAL_COST = 0.25

export interface TutorAdvice {
  /** The package to submit, exactly. */
  readonly pkg: PolicyPackage
  /** The rate move in basis points, already a valid step. */
  readonly basisPoints: number
  /** Where inflation and unemployment land in `LOOKAHEAD` meetings on it. */
  readonly landing: { readonly inflation: number; readonly unemployment: number }
  /** The goal's two bars, for the sentence. */
  readonly goal: { readonly inflationBelow: number; readonly unemploymentBelow: number }
}

function coast(state: SimulationState, meetings: number, visit: (s: SimulationState) => void): void {
  let current = state
  for (let meeting = 0; meeting < meetings; meeting += 1) {
    const applied = applyPolicyPackage(current, { actions: [], communication: null })
    if (!applied.ok) return
    current = advanceTrueState(applied.state)
    visit(current)
  }
}

/**
 * The words follow the deed, and promise nothing: a tone that contradicts
 * the move, or a bias the next meeting reverses, is what costs a chair
 * standing (`brokenPromise` in the credibility equation).
 */
function wordsFor(bp: number, base: PolicyPackage): PolicyPackage['communication'] {
  if (base.communication === null) return null
  return {
    ...base.communication,
    tone: bp > 0 ? 'hawkish' : bp < 0 ? 'dovish' : 'neutral',
    commitment: 'none',
  }
}

/**
 * The tutor's advice for this meeting. Null outside easy, or when the rate
 * is not on the desk.
 */
export function tutorAdvice(session: RunSession): TutorAdvice | null {
  const { state } = session
  const difficulty = getDifficulty(state.config.difficulty)
  if (!difficulty.showsPolicyHints) return null
  const instrument = getInstrument('policy_rate')
  if (instrument === undefined) return null
  const range = getInstrumentRange(instrument, state.config.difficulty)
  if (range === null) return null

  const institution = getInstitution(state.config.institution)
  const goal = difficulty.tutorialGoal
  const target = inflationTargetFor(state.config)
  const inflationBelow = target + (goal?.inflationAboveTargetBy ?? 0.5)
  const unemploymentBelow = institution.initial.naturalUnemployment + (goal?.unemploymentAboveNaturalBy ?? 1.2)
  // Aim inside the box, not on its edge: a path that grazes the bar fails it
  // on the first bad draw.
  const inflationAim = inflationBelow - 0.4
  const unemploymentAim = unemploymentBelow - 0.4

  // Everything but the rate, from the competent rule.
  const base = toolkitPackage(session, state.config.institution, state.config.difficulty)
  const others: readonly PolicyAction[] = base.actions.filter((action) => action.instrument !== 'policy_rate')

  const floor = POLICY_RATE_FLOOR[state.config.institution]
  // The last rate move, read off the history.
  const previous = state.history.at(-2)?.latent.policyRate
  const lastMove = previous === undefined ? 0 : state.latent.policyRate - previous
  // Procedural events are drawn in `submitMeeting`, never in the engine
  // step, so advancing a copy is already a projection without them.
  const projectable = state

  let best: { bp: number; loss: number; inflation: number; unemployment: number } | null = null
  for (let step = -STEPS_EACH_WAY; step <= STEPS_EACH_WAY; step += 1) {
    const bp = step * range.increment
    if (bp < range.min || bp > range.max) continue
    if (state.latent.policyRate + bp / 100 < floor - 1e-9) continue
    const actions: PolicyAction[] = bp === 0 ? [...others] : [{ instrument: 'policy_rate', magnitude: bp }, ...others]
    const applied = applyPolicyPackage(projectable, { actions, communication: wordsFor(bp, base) })
    if (!applied.ok) continue

    const reversal = lastMove !== 0 && Math.sign(bp) === -Math.sign(lastMove) ? Math.abs(bp / 25) : 0
    let loss = MOVE_COST * Math.abs(bp / 25) + REVERSAL_COST * reversal
    let meeting = 0
    let last = applied.state
    const score = (s: SimulationState): void => {
      meeting += 1
      last = s
      // Later meetings weigh more: the goal is to arrive and stay, not to
      // spike through the box on the way.
      const weight = meeting / LOOKAHEAD
      const inflationMiss = Math.max(0, s.latent.inflationHeadline - inflationAim) + 0.5 * Math.max(0, inflationAim - 1.5 - s.latent.inflationHeadline)
      // Unemployment is sticky (hysteresis), so a miss on jobs weighs double.
      const jobsMiss = 1.4 * Math.max(0, s.latent.unemployment - unemploymentAim)
      // Every projected meeting already inside the goal is worth a point.
      const inside = s.latent.inflationHeadline < inflationBelow && s.latent.unemployment < unemploymentBelow ? 1 : 0
      const stress = Math.max(0, s.latent.bankingStress - 40) / 10
      // Standing is what dismisses a chair, and what a whipsawing rate
      // spends: the tutor protects it as it protects the two goals.
      const standing = Math.max(0, 70 - s.latent.credibility) / 10
      loss += weight * (inflationMiss ** 2 + jobsMiss ** 2 + stress ** 2 + standing ** 2 - inside)
    }
    const first = advanceTrueState(applied.state)
    score(first)
    coast(first, LOOKAHEAD - 1, score)

    if (best === null || loss < best.loss - 1e-9) {
      best = { bp, loss, inflation: last.latent.inflationHeadline, unemployment: last.latent.unemployment }
    }
  }
  if (best === null) return null

  const actions: PolicyAction[] =
    best.bp === 0 ? [...others] : [{ instrument: 'policy_rate', magnitude: best.bp }, ...others]
  return {
    pkg: { actions, communication: wordsFor(best.bp, base) },
    basisPoints: best.bp,
    landing: { inflation: best.inflation, unemployment: best.unemployment },
    goal: { inflationBelow, unemploymentBelow },
  }
}
