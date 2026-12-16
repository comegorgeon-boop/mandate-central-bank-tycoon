import type { Difficulty } from '../../simulation/index.ts'

/**
 * What the house tortoise says.
 *
 * Deterministic templates, chosen by the situation — no model, no remote call,
 * no randomness. The same state always produces the same line, exactly like
 * every other piece of generated copy in this build.
 *
 * The rule the lines are written to: each one has to be *true and useful*, or
 * it is decoration wearing a character costume. A mascot that says "good luck
 * out there!" is worse than no mascot, because it takes up the space where a
 * sentence the player needed could have been.
 */

/** Said before the first meeting, keyed to the mode the player picked. */
const OPENING: Readonly<Record<Difficulty, string>> = {
  easy: 'You inherit an economy running hot. Move the rate today and you will see almost nothing next meeting — that is not the instrument failing, it is the lag. Keep moving, and keep an eye on unemployment: the tightening that fixes inflation is what breaks the other half of your objective.',
  medium:
    'From here the two halves of the mandate can pull against each other. When they do, you are not choosing the right answer; you are choosing which half to disappoint and by how much.',
  hard: 'Nobody will name the shock, nobody will read the evidence for you, and the committee will not agree. Decide anyway — a chair who waits for certainty simply decides later, and later is worse.',
}

export function openingLine(difficulty: Difficulty): string {
  return OPENING[difficulty]
}

/**
 * Said on the result screen.
 *
 * Ordered by what the mandate's story actually was: how it ended first, then
 * whether the score reflected conduct rather than the economy, then the score
 * itself. A closing line that congratulated a revoked mandate on its
 * expectations anchoring would be the same failure as a green panel over a
 * mandate four meetings from collapse.
 */
export function closingLine({
  completed,
  objectiveMet = false,
  objectiveMissed = false,
  perMeeting,
  fullMarksPerMeeting,
  conductGate,
  supplyRegimeShare,
  shocks = 0,
}: {
  /** Major shocks the mandate met: "a quiet mandate" under "six big shocks" (QUESTIONS #68). */
  readonly shocks?: number
  readonly completed: boolean
  /** The tutorial's two endings, which are neither "served" nor "lost". */
  readonly objectiveMet?: boolean
  readonly objectiveMissed?: boolean
  /**
   * Points banked per meeting served, against `BANKED.meetingPoints`.
   *
   * This was `score / maxScore` on the graded total, which is the number the
   * player no longer sees — and which, being a path average, read a mandate
   * that ended at meeting six as a good one. The banked *rate* is the honest
   * equivalent of the same share: how well each meeting went, with the length
   * already carried by the total beside it.
   */
  readonly perMeeting: number
  readonly fullMarksPerMeeting: number
  readonly conductGate: number
  readonly supplyRegimeShare: number
}): string {
  if (objectiveMet) {
    return 'You got there — inflation back under control and people still in work, which is the pair this job exists to hold together.' // the box above already names what medium adds
  }
  if (objectiveMissed) {
    return 'The clock ran out with the economy still hot. Nothing collapsed, which is worth something; but the objective was reachable and it was not reached. The charts show where the tightening stopped short.'
  }
  if (!completed) {
    return 'It ended early. Read the causes above before the seed tempts you — the same economy will do the same thing to the same policy, which is exactly what makes replaying it worth something.'
  }
  if (conductGate < 0.6) {
    return 'The economy came through this better than your conduct did. Markets forgave the numbers; they did not forgive a committee that argued with itself.'
  }
  if (supplyRegimeShare > 0.4) {
    // Not "no rate would have removed them": no rate removes the *cause*, and
    // the rate you set still moved the number. Measured on a played seed the
    // tightening held inflation 0.29 pp below the frozen-policy path. Telling
    // a player their instrument is inert, while it works, teaches them not to
    // use it — see `meeting/objective.ts`.
    return 'Costs were pushed up from outside, and no rate removes that cause. Your rate held inflation below where it would have gone, which is all a rate can do there.'
  }

  const share = perMeeting / fullMarksPerMeeting
  if (share >= 0.75 && shocks >= 2) {
    return 'Shock after shock, and the objective held. Nobody writes about the crisis that did not happen.'
  }
  if (share >= 0.75) {
    return 'A quiet mandate, which is the highest praise this job offers. Nobody writes about the decade the central bank got it right.'
  }
  if (share >= 0.5) {
    return 'Served in full, with the objective missed by more than you would like. That is most mandates, including the real ones.'
  }
  return 'You reached the end, which is not nothing. The objectives above say where the points went; the charts say when.'
}
