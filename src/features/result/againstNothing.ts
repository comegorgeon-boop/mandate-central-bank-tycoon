import {
  advanceArm,
  bankLedger,
  creditFor,
  handoverCredit,
  termCredit,
  isMajorEvent,
  isScheduledMajor,
  startRun,
  submitMeeting,
  withoutGroup,
  type MeetingBank,
  type RunSession,
  type SimulationState,
} from '../../simulation/index.ts'
import { seenAtMeeting } from './eventMeeting.ts'
import { OPEN_WATCH, watchNothing, type NothingEnding } from '../game/counterfactualRun.ts'

/**
 * You against doing nothing, for the whole mandate.
 *
 * The same counterfactual the effect screen shows between two meetings —
 * the "everything held still" arm of `game/counterfactualRun.ts` — carried to
 * the end of the mandate: the same seed, the same shocks applied verbatim,
 * and no decision at all. The difference in banked points is the effect the
 * player had, in the unit the score is kept in.
 *
 * Rebuilt from the decision log rather than read off the provider, because
 * the finished run does not carry the arms and the provider is not this
 * screen's to change. It is the same loop `RunProvider.rebuild` runs, so it
 * lands on the same state. It reads no economy itself (`noLatentOnScreen`):
 * the page that is allowed to reveal the true path draws the lanes from the
 * states returned here.
 */

/** Meetings over which a moment's consequence is counted. */
export const MOMENT_HORIZON = 4

export interface Moment {
  /** The meeting the moment is labelled with, counted from 1. */
  readonly meeting: number
  readonly kind: 'shock' | 'move' | 'stretch'
  /** One line, a headline. */
  readonly title: string
  /**
   * Points you banked above doing nothing over the next `MOMENT_HORIZON`
   * meetings. Negative when doing nothing would have banked more.
   */
  readonly swing: number
  /**
   * For a shock: whether the decision taken the meeting it was seen moved
   * anything (QUESTIONS #70). A crisis held through in a batch read "you
   * came out ahead" though nothing was chosen (tester round 9).
   */
  readonly answered?: boolean
}

/** How a shock was handled, saying so when nothing was chosen at it (QUESTIONS #70). */
export function shockHow(moment: Pick<Moment, 'swing' | 'answered'>): string {
  if (moment.answered === false) {
    return moment.swing > 0
      ? 'nothing new chosen: earlier moves carried it'
      : moment.swing < 0
        ? 'nothing new chosen, and it cost'
        : 'nothing new chosen, no different from doing nothing'
  }
  return moment.swing > 0 ? 'you came out ahead' : moment.swing < 0 ? 'you lost ground' : 'no different from doing nothing'
}

export interface AgainstNothing {
  /** The arm with every decision held still, advanced as far as the run. */
  readonly nothing: SimulationState
  readonly youBanked: number
  readonly nothingBanked: number
  /** `youBanked − nothingBanked`. */
  readonly gain: number
  /**
   * Where doing nothing would have ended the mandate, if it would have
   * (QUESTIONS #62). Its banked total stops there, as yours does at yours.
   */
  readonly nothingEnded: NothingEnding | null
  /**
   * Your mandate ended in failure while doing nothing was still in office:
   * then no banked lead is claimed over it (#62), however many points the
   * meetings before the fall banked.
   */
  readonly outlasted: boolean
  /** The two to three moments that mattered, in the order they happened. */
  readonly moments: readonly Moment[]
}

/** Points you banked above doing nothing over snapshots (from, from + horizon]. */
function swingAfter(
  you: readonly MeetingBank[],
  nothing: readonly MeetingBank[],
  from: number,
): number {
  let total = 0
  for (let k = 0; k < you.length; k += 1) {
    const at = you[k].meetingIndex
    if (at > from && at <= from + MOMENT_HORIZON) total += you[k].points - (nothing[k]?.points ?? 0)
  }
  return Math.round(total)
}

/** "0.50", from basis points. */
function points(bp: number): string {
  return (Math.abs(bp) / 100).toFixed(2)
}

function stop(text: string): string {
  return /[.!?]$/.test(text) ? text.slice(0, -1) : text
}

export function findMoments(
  session: RunSession,
  you: readonly MeetingBank[],
  nothing: readonly MeetingBank[],
): readonly Moment[] {
  const { state } = session
  const candidates: Moment[] = []

  // The shocks the mandate had to answer, labelled as the written report
  // labels them, so the page never names one meeting twice.
  for (const record of state.eventLog) {
    if (!isMajorEvent(record.eventId) && !isScheduledMajor(state, record.eventId)) continue
    const seen = seenAtMeeting(state, record)
    const answer = session.decisions[seen - 1]?.package
    candidates.push({
      meeting: seen,
      kind: 'shock',
      title: stop(record.title),
      swing: swingAfter(you, nothing, record.meetingIndex),
      answered: answer !== undefined && (answer.actions.some((action) => action.magnitude !== 0 || action.instrument !== 'policy_rate') || answer.demandResponse != null),
    })
  }

  // The biggest rate decision.
  let biggest: { index: number; bp: number } | null = null
  session.decisions.forEach((entry, index) => {
    const bp = entry.package.actions.find((action) => action.instrument === 'policy_rate')?.magnitude ?? 0
    if (bp !== 0 && (biggest === null || Math.abs(bp) > Math.abs(biggest.bp))) biggest = { index, bp }
  })
  if (biggest !== null) {
    const { index, bp } = biggest as { index: number; bp: number }
    candidates.push({
      meeting: index + 1,
      kind: 'move',
      title: `You ${bp > 0 ? 'raised' : 'cut'} the rate ${points(bp)} points`,
      swing: swingAfter(you, nothing, index),
    })
  }

  // Keep the heaviest, one per meeting.
  const byWeight = [...candidates].sort((a, b) => Math.abs(b.swing) - Math.abs(a.swing))
  const kept: Moment[] = []
  for (const moment of byWeight) {
    if (kept.length === 3) break
    if (kept.some((other) => other.meeting === moment.meeting)) continue
    kept.push(moment)
  }

  // A quiet mandate still had a stretch where the policy paid most.
  if (kept.length < 2 && you.length > 0) {
    let best = { from: 0, swing: -Infinity }
    for (let from = 0; from < you.length; from += 1) {
      const swing = swingAfter(you, nothing, from)
      if (swing > best.swing) best = { from, swing }
    }
    if (Number.isFinite(best.swing) && !kept.some((other) => other.meeting === best.from + 1)) {
      kept.push({
        meeting: best.from + 1,
        kind: 'stretch',
        title: best.swing >= 0 ? 'Your policy paid most from here' : 'Your policy cost most from here',
        swing: best.swing,
      })
    }
  }

  return kept.sort((a, b) => a.meeting - b.meeting)
}

export function buildAgainstNothing(session: RunSession): AgainstNothing | null {
  let step = startRun(session.state.config)
  let arm = step.state
  let watch = OPEN_WATCH
  for (const entry of session.decisions) {
    const result = submitMeeting(step, entry.package)
    if (!result.ok) return null
    const next = result.session
    // What landed during this meeting: the records the step appended. Not a
    // filter on `meetingIndex`, which also matches an opener the initial
    // state already carries at meeting 0 and so applied it to the arm twice
    // (a do-nothing mandate came out 5 points behind doing nothing).
    const events = next.state.eventLog.slice(step.state.eventLog.length)
    // Doing nothing stops where its own mandate would have ended (#62).
    if (watch.ended === null) {
      arm = advanceArm(arm, withoutGroup(entry.package, 'everything'), events, step.observation)
      watch = watchNothing(watch, arm)
    }
    step = next
  }
  // The log must replay to the run it came from, or the comparison is with
  // some other mandate.
  if (step.state.meetingIndex !== session.state.meetingIndex) return null

  const you = bankLedger(session.state)
  const nothing = bankLedger(arm)
  // An early win hands the rest of the term over at the closing meeting's
  // rate (#65); doing nothing hands over its own economy at the same meeting,
  // at its own rate, so the two are compared over the same term.
  const credit = termCredit(session.state)
  const nothingCredit =
    credit === null || watch.ended !== null
      ? null
      : credit.kind === 'term'
        ? creditFor(nothing, credit.meetings)
        : handoverCredit(arm)
  const youBanked = Math.round((you.at(-1)?.running ?? 0) + (credit?.points ?? 0))
  const nothingBanked = Math.round((nothing.at(-1)?.running ?? 0) + (nothingCredit?.points ?? 0))
  const outlasted = session.outcome.status === 'failed' && watch.ended === null
  return {
    nothing: arm,
    youBanked,
    nothingBanked,
    gain: youBanked - nothingBanked,
    nothingEnded: watch.ended,
    outlasted,
    moments: findMoments(session, you, nothing),
  }
}
