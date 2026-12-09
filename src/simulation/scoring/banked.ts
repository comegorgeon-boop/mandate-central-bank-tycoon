import type { Institution } from '../types/core.ts'
import type { LatentSnapshot, SimulationState } from '../types/state.ts'
import { clamp } from '../config/bounds.ts'
import { BANKED } from '../config/scoring.ts'
import { inflationTargetFor } from '../scenarios/scenarios.ts'
import { STRESS_PENALTY_FLOOR } from '../config/scoring.ts'
import { unemploymentGap } from '../engine/indices.ts'
import { hasArrived } from '../opening/opening.ts'
import { tutorialProgress } from './tutorialGoal.ts'
import { applyPolicyPackage } from '../engine/applyPolicyPackage.ts'
import { advanceExpectedState } from '../engine/advanceTrueState.ts'
import type { RunConfig } from '../types/core.ts'

/**
 * The banked score: points earned meeting by meeting, not graded at the end.
 *
 * ## Why the average had to go
 *
 * > "BANQUE LES POINTS RÉUNION PAR RÉUNION, pondérés par la qualité de cette
 * > réunion-là. Une réunion à la cible banque plein ; une réunion à trois
 * > points de l'écart banque peu, ou négatif. La durée ET la qualité comptent
 * > ensemble, et se faire virer tôt ne peut plus être payant."
 *
 * Under a fixed mandate every run in a bucket was the same length, so grading
 * the *average* of the path was sound. Under a survival structure it inverts:
 * a governor revoked at meeting six after a calm opening has a better RMS
 * inflation miss than one who served forty meetings through two crises, and an
 * averaged scorecard ranks the first higher. It would be measuring luck and
 * brevity and calling it skill — and it would have taken a long time to
 * notice, because the scorecard would look exactly as it had always looked.
 *
 * So a meeting is now *worth* something. You hold the economy near its
 * objectives for a meeting, you bank `MEETING_POINTS`. You hold it three
 * points off, you bank almost nothing. You preside over a banking crisis, you
 * bank a negative number. Length and quality multiply instead of competing,
 * and being dismissed early stops being a way to protect a good average —
 * there is no average left to protect.
 *
 * ## What is deliberately *not* here
 *
 * No state field. The whole total is derived from `state.history`, which
 * already carries a full latent snapshot per meeting, so it replays exactly
 * from a decision log with nothing new to serialise and no second path
 * through `applyPolicyPackage` to diverge from. `enginePathParity.test.tsx`
 * exists because that divergence has happened before; the cheapest way to
 * pass it is to have nothing to diverge.
 */

export interface MeetingBank {
  readonly meetingIndex: number
  /** −0.4 to 1. What this meeting was worth as a fraction of full marks. */
  readonly quality: number
  /** Points banked for this meeting. */
  readonly points: number
  /** Running total after this meeting. */
  readonly running: number
  /** The component that cost the most this meeting, for the report. */
  readonly worst: 'prices' | 'jobs' | 'stability' | null
}

/** Maps a distance onto 1..0, reaching ~0.37 at `scale`. */
function near(distance: number, scale: number): number {
  return Math.exp(-((distance / scale) ** 2))
}

/**
 * What one meeting was worth.
 *
 * Three readings, weighted the way the institution weights its mandate, each
 * mapped to 0..1 — and then the whole thing is shifted so that a genuinely
 * bad meeting banks a *negative* number rather than zero. That shift is the
 * part the brief insists on and the part that makes the structure work: if
 * the floor were zero, presiding over a catastrophe would cost nothing and
 * sitting still through one would be free.
 */
/**
 * Which readings a meeting is charged for.
 *
 * All three once the opening is over. During it, only what the player could
 * see when they decided: the snapshot at meeting *m* is what the decision at
 * meeting *m − 1* produced, so a component counts from the snapshot after the
 * meeting it arrived (`opening/opening.ts`). The weights of what is counted
 * are renormalised, so a first meeting held at target banks full marks rather
 * than a third of them.
 */
export interface Charged {
  readonly prices: boolean
  readonly jobs: boolean
  readonly stability: boolean
}

export const ALL_CHARGED: Charged = { prices: true, jobs: true, stability: true }

export function chargedAt(config: RunConfig, snapshotMeeting: number): Charged {
  const decidedAt = snapshotMeeting - 1
  return {
    prices: true,
    jobs: hasArrived('employment', config, decidedAt),
    stability: hasArrived('shocks', config, decidedAt),
  }
}

export function meetingQuality(
  snapshot: LatentSnapshot,
  institution: Institution,
  target: number,
  charged: Charged = ALL_CHARGED,
): { readonly quality: number; readonly worst: MeetingBank['worst'] } {
  const { latent } = snapshot

  // Inflation without energy: what the chair controls (QUESTIONS #52). Billed
  // on headline, every meeting of an energy shock charged the chair for the
  // part no rate removes, and holding scored like leaning.
  const priceMiss = Math.abs(latent.inflationCore - target)
  const prices = near(priceMiss, BANKED.priceScale)

  const jobsMiss = Math.abs(unemploymentGap(latent))
  const jobs = near(jobsMiss, BANKED.jobsScale)

  const stress =
    Math.max(0, latent.bankingStress - STRESS_PENALTY_FLOOR) +
    12 * Math.max(0, latent.creditSpread - 0.9)
  const stability = near(stress, BANKED.stabilityScale)

  const full = BANKED.weights[institution]
  const counted = {
    prices: charged.prices ? full.prices : 0,
    jobs: charged.jobs ? full.jobs : 0,
    stability: charged.stability ? full.stability : 0,
  }
  const sum = counted.prices + counted.jobs + counted.stability
  const weights = {
    prices: counted.prices / sum,
    jobs: counted.jobs / sum,
    stability: counted.stability / sum,
  }
  const blended =
    weights.prices * prices + weights.jobs * jobs + weights.stability * stability

  // The shift. `floor` is what a meeting with everything at its worst banks.
  const quality = BANKED.floor + (1 - BANKED.floor) * blended

  // Which reading hurt most, for the one line the report gets to say.
  const losses: readonly [MeetingBank['worst'], number][] = [
    ['prices', weights.prices * (1 - prices)],
    ['jobs', weights.jobs * (1 - jobs)],
    ['stability', weights.stability * (1 - stability)],
  ]
  let worst: MeetingBank['worst'] = null
  let worstLoss = 0.08 // below this nothing is worth naming
  for (const [id, loss] of losses) {
    if (loss > worstLoss) {
      worst = id
      worstLoss = loss
    }
  }

  return { quality: clamp(quality, BANKED.floor, 1), worst }
}

/**
 * The whole ledger, meeting by meeting.
 *
 * The first snapshot is the opening state — what was inherited, before any
 * decision — so it is not banked. You are not paid or charged for the economy
 * you walked into.
 */
export function bankLedger(state: SimulationState): readonly MeetingBank[] {
  const target = inflationTargetFor(state.config)
  const institution = state.config.institution
  const out: MeetingBank[] = []
  let running = 0

  for (let index = 1; index < state.history.length; index += 1) {
    const snapshot = state.history[index]
    const { quality, worst } = meetingQuality(
      snapshot,
      institution,
      target,
      chargedAt(state.config, snapshot.meetingIndex),
    )
    const points = BANKED.meetingPoints * quality
    running += points
    out.push({
      meetingIndex: snapshot.meetingIndex,
      quality,
      points,
      running,
      worst,
    })
  }

  return out
}

/**
 * What a mandate that finished is still owed (QUESTIONS #65). Two cases.
 *
 * **An early win** (`kind: 'term'`). Easy ends when its goal is held, not on
 * a clock, and banking only the meetings served paid a slow repair more than
 * a fast one: a ten-meeting win banked 1,606 and a twenty-two-meeting one
 * 4,067, "personal best"; a chair who never repaired the economy banked more
 * than the tutor (measured, 40 seeds: doing nothing 3,392, the tutor 1,918).
 * A win now hands the rest of the term over at the rate of the meeting it
 * ended on: the meetings left to the cap, each paid what the closing meeting
 * banked. A faster repair keeps more meetings at a good rate; a slower one has
 * spent them in the ditch.
 *
 * **A mandate served to its end** (`kind: 'handover'`): a historical period
 * run to its last meeting, or a career to its horizon. A rate move builds for
 * one to two years (the briefing says so), so the last year of decisions had
 * barely landed when the score stopped counting: on the ECB's 2021–23, the
 * real path of hikes banked 3,951 against 3,891 for holding at zero through
 * 10 % inflation (tester round 6), while a year on, with no new shock and the
 * rates left where they stood, inflation without energy sits near 1.8 % on
 * the one and 3.6 % on the other. The year after the end is banked by the
 * same rule as every meeting: `HANDOVER_MEETINGS`, each meeting held, no new
 * shock, as the cockpit's projection runs it. A mandate that was ended early
 * (dismissed, a crisis, a lost hearing) hands over nothing: it was not yours
 * to finish.
 */
export interface TermCredit {
  readonly kind: 'term' | 'handover'
  /** Meetings credited. */
  readonly meetings: number
  /** What each was paid on average. */
  readonly each: number
  /** The total credited, unrounded. */
  readonly points: number
}

/** The year after a finished mandate, banked: the cockpit's own horizon of a year. */
export const HANDOVER_MEETINGS = 8

const HOLD = { actions: [], communication: null } as const

/** Whether a mandate was served to its scheduled end (not a tutorial, not ended early). */
export function servedToEnd(state: SimulationState): boolean {
  return tutorialProgress(state) === null && state.meetingIndex >= state.config.meetingCount
}

/** The hand-over year of a state: each meeting held, no new shock. */
export function handoverCredit(state: SimulationState): TermCredit | null {
  const target = inflationTargetFor(state.config)
  let current = state
  let points = 0
  let meetings = 0
  for (let step = 0; step < HANDOVER_MEETINGS; step += 1) {
    const applied = applyPolicyPackage(current, HOLD)
    if (!applied.ok) break
    current = advanceExpectedState(applied.state)
    const { quality } = meetingQuality(
      { meetingIndex: current.meetingIndex, timeYears: current.timeYears, latent: current.latent, members: current.members },
      state.config.institution,
      target,
    )
    points += BANKED.meetingPoints * quality
    meetings += 1
  }
  return meetings === 0 ? null : { kind: 'handover', meetings, each: points / meetings, points }
}

export function termCredit(state: SimulationState): TermCredit | null {
  if (servedToEnd(state)) return handoverCredit(state)
  const progress = tutorialProgress(state)
  if (progress === null || !progress.passed) return null
  return creditFor(bankLedger(state), progress.maxMeetings - state.meetingIndex)
}

/** The rest of a term at the rate of a ledger's last meeting. */
export function creditFor(ledger: readonly MeetingBank[], meetings: number): TermCredit | null {
  const last = ledger.at(-1)
  if (last === undefined || meetings <= 0) return null
  return { kind: 'term', meetings, each: last.points, points: meetings * last.points }
}

export interface BankedTotal {
  /** The banked total, rounded. Can be negative. */
  readonly total: number
  /** Meetings actually served and banked. */
  readonly meetings: number
  /** Average points a meeting, which is the quality half of the result. */
  readonly perMeeting: number
  /** The ledger itself. */
  readonly ledger: readonly MeetingBank[]
  /** The rest of the term after an early win, included in `total`. */
  readonly credit: TermCredit | null
}

/**
 * The banked total.
 *
 * **Both halves are reported, always.** The total alone is a leaderboard of
 * length; the rate alone is the average that this whole file exists to get
 * rid of. A forty-meeting run at 180 a meeting and a six-meeting run at 240 a
 * meeting are different achievements and the pair of numbers says so, where
 * either one on its own lies about it.
 */
export function bankedTotal(state: SimulationState): BankedTotal {
  const ledger = bankLedger(state)
  const served = ledger.length === 0 ? 0 : ledger[ledger.length - 1].running
  const credit = termCredit(state)
  return {
    total: Math.round(served + (credit?.points ?? 0)),
    meetings: ledger.length,
    // The rate of the meetings served: the credit is not a meeting played.
    perMeeting: ledger.length === 0 ? 0 : Math.round(served / ledger.length),
    ledger,
    credit,
  }
}
