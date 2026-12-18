import type { RunConfig } from '../types/core.ts'
import type { ResolvedEventRecord } from '../types/events.ts'
import type { ObservationSet } from '../types/observation.ts'
import type { PolicyPackage, PolicyValidation } from '../types/policy.ts'
import type { EndConditionResult } from '../types/scoring.ts'
import type { SimulationState } from '../types/state.ts'
import { applyPolicyPackage } from '../engine/applyPolicyPackage.ts'
import { advanceTrueStateTraced, advanceExpectedState } from '../engine/advanceTrueState.ts'
import { buildIntervalFrames, type IntervalFrame } from '../observation/interval.ts'
import { createInitialState } from '../engine/initialState.ts'
import { isMajorEvent } from '../events/catalog.ts'
import { resolveEvent } from '../events/resolveEvent.ts'
import { applyScheduledEvents, isScheduledMajor } from '../scenarios/scheduled.ts'
import { applyGoldDrain } from '../scenarios/goldStandard.ts'
import { generateObservation } from '../observation/generateObservation.ts'
import { committeeVote, type CommitteeVote } from '../policy/committeeVote.ts'
import { readCheer, NO_STREAKS, type Cheer, type CheerStreaks } from '../explain/cheers.ts'
import { readBulletin, type Bulletin } from '../explain/bulletin.ts'
import type { CallOutcome } from '../policy/forecastCall.ts'
import { evaluateEndConditions } from '../scoring/endConditions.ts'
import { YEARS_PER_MEETING } from '../config/time.ts'
import type { DecisionLog, DecisionLogEntry } from './decisionLog.ts'
import { configFromLog } from './decisionLog.ts'

/**
 * The run loop, and deterministic replay on top of it.
 *
 * A meeting is: apply the confirmed package, resolve whatever happens between
 * meetings, advance the economy through its internal sub-steps, re-evaluate
 * the end conditions, and publish a fresh observation set.
 *
 * Because every random draw comes from the state's own generator and the
 * observation layer is a pure function of the run seed, replaying the same
 * ordered decisions against the same configuration reproduces the run exactly.
 */

export interface RunSession {
  readonly state: SimulationState
  /** What the player can see at the current meeting. */
  readonly observation: ObservationSet
  /**
   * What the player saw at the previous meeting. Null at the first.
   *
   * Kept rather than recomputed, so "what changed since last time" is a
   * comparison against the numbers actually on the table then, including the
   * measurement error they carried.
   */
  readonly previousObservation: ObservationSet | null
  /**
   * The economy an instant after the last decision was confirmed, before any
   * time passed. Null at the first meeting.
   *
   * Markets, the press and the institution's standing respond within the same
   * turn, while inflation and unemployment take quarters. Publishing this
   * snapshot is what makes that first channel visible: differencing it against
   * `previousObservation` isolates what the decision itself moved, with none of
   * the intervening economy mixed in.
   */
  readonly onTheDay: ObservationSet | null
  /**
   * The state the last decision was taken on, before it was applied. Null at
   * the first meeting. Kept so the cockpit can say what moved its forecast
   * since then — the decision, or what happened (QUESTIONS #66,
   * `holdForecastShift`). Never advanced.
   */
  readonly previousState?: SimulationState | null
  readonly outcome: EndConditionResult
  /**
   * The end conditions as they stood at the *previous* meeting. Null at the
   * first.
   *
   * Kept for the same reason `previousObservation` is: a warning that has just
   * become severe is news and a warning that *is* severe is furniture, and the
   * only way to tell them apart is to have both. `explain/bulletin.ts` is the
   * caller, and without this it would have to re-announce an at-risk post at
   * every meeting until it cleared — which is the wallpaper the bulletin exists
   * not to be.
   */
  readonly previousOutcome: EndConditionResult | null
  /**
   * The bulletin that should take the screen at this meeting, or null — which
   * is most meetings. See `explain/bulletin.ts`.
   */
  readonly bulletin: Bulletin | null
  /**
   * How many bulletins this mandate has shown, including this one.
   *
   * Carried here rather than on the state because a bulletin is explanation
   * and not economy — nothing in the engine reads it — and it has to be exact:
   * the per-mandate allowance is the whole feature, and the first version
   * recomputed it from history and leaked, because `post_at_risk` fires off
   * the end conditions and a history snapshot carries only the economy.
   */
  readonly bulletinsShown: number
  /**
   * What went well since the last meeting, if anything crossed. Decided here
   * like the bulletin, so a replay cheers at the same meetings. See
   * `explain/cheers.ts`.
   */
  readonly cheer: Cheer | null
  /** Cheers shown so far, against `cheers.PER_MANDATE_CAP`. */
  readonly cheersShown: number
  /** The streaks a cheer is counted from. */
  readonly cheerStreaks: CheerStreaks
  /** Ordered decisions so far, ready to be serialised. */
  readonly decisions: readonly DecisionLogEntry[]
  /**
   * Headlines published since the previous meeting, from *minor* events only.
   * Major events are excluded here and carried instead in `majorEvent`, which
   * gets dedicated, prominent treatment rather than being folded into this
   * list.
   */
  readonly newswire: readonly string[]
  /**
   * The records behind those headlines, in the same order.
   *
   * The press needs them to name the members an asymmetric event fell on:
   * which members a structural selector resolves to is only known when the
   * event fires, so it cannot be written into the wire line in the catalog.
   */
  readonly minorEvents: readonly ResolvedEventRecord[]
  /**
   * The major event resolved since the previous meeting, if any — or, at the
   * first meeting of an easy mandate, the crisis the run opened on. Null
   * otherwise. `events/dispatches.ts` derives the unfolding "story so far"
   * for this and any earlier major event from `state.eventLog` directly, so
   * nothing beyond the most recent firing needs to be carried here.
   */
  readonly majorEvent: ResolvedEventRecord | null
  /** Warning signals for risks that may materialise. */
  readonly clues: readonly string[]
  /**
   * How the committee voted on the decision just taken, and what the published
   * record cost. Empty ballots where there is no committee to ask — see
   * `policy/committeeVote.ts`, which is careful that a vote nobody cast reads
   * as absent rather than as unanimous.
   */
  readonly vote: CommitteeVote
  /**
   * A published forecast that came due at this meeting, and which way it
   * went. Null when none was outstanding. The interface turns this one over
   * like a card — see `features/meeting/Reveal.tsx`.
   */
  readonly call: CallOutcome | null
  /**
   * The interval just elapsed, sub-step by sub-step, for the interface to
   * play. Empty at the first meeting, where no time has passed yet.
   *
   * Carries exactly-observed market prices only — never latent state — so a
   * component can watch the quarter go by without being handed the truth the
   * rest of the interface is careful to withhold. See `observation/interval.ts`.
   */
  readonly interval: readonly IntervalFrame[]
}

export type MeetingResult =
  | { readonly ok: true; readonly session: RunSession; readonly validation: PolicyValidation }
  | { readonly ok: false; readonly validation: PolicyValidation }

function observe(
  state: SimulationState,
  newswire: readonly string[],
  clues: readonly string[],
): ObservationSet {
  return generateObservation(state, {
    meetingIndex: state.meetingIndex,
    newswire,
    clues,
  })
}

/**
 * Rewrites the current meeting's history snapshot from the live latent state.
 *
 * Used only to observe an intra-meeting moment — between the decision and the
 * passage of time — and never fed back into the run: the state that advances is
 * always the untouched one, so this cannot alter the trajectory or the replay.
 */
function withRestatedSnapshot(state: SimulationState): SimulationState {
  const last = state.history.at(-1)
  if (last === undefined || last.meetingIndex !== state.meetingIndex) return state

  return {
    ...state,
    history: [...state.history.slice(0, -1), { ...last, latent: state.latent }],
  }
}

/** Opens a run at its first meeting. */
export function startRun(config: RunConfig): RunSession {
  const state = createInitialState(config)
  const outcome = evaluateEndConditions(state)

  // The easy-mode opener (if any) is already baked into `state` by
  // `createInitialState`, recorded at `meetingIndex: 0`. Surfaced through
  // `majorEvent`, not the plain newswire — majors get the dedicated banner,
  // exactly as at every later meeting.
  const opener = state.eventLog.find((record) => record.meetingIndex === 0) ?? null

  return {
    state,
    observation: observe(state, [], []),
    previousObservation: null,
    previousOutcome: null,
    // The opening cannot be news: nothing has changed and the briefing has
    // just said what the economy is.
    bulletin: null,
    bulletinsShown: 0,
    cheer: null,
    cheersShown: 0,
    cheerStreaks: NO_STREAKS,
    onTheDay: null,
    outcome,
    // No decision has been taken, so there is nothing to have voted on. The
    // empty form reads as *absent* rather than as a unanimous 0-0.
    vote: committeeVote([], 0),
    call: null,
    decisions: [],
    newswire: [],
    minorEvents: [],
    majorEvent: opener,
    clues: [],
    interval: [],
  }
}

/**
 * Plays one meeting.
 *
 * A package that fails validation is not applied at all: the session is
 * returned untouched so the player can correct it.
 */
export function submitMeeting(
  session: RunSession,
  pkg: PolicyPackage,
): MeetingResult {
  if (session.outcome.status !== 'active') {
    return {
      ok: false,
      validation: {
        ok: false,
        rejections: [
          {
            instrument: null,
            code: 'unavailable_at_difficulty',
            message: 'This mandate has already ended.',
          },
        ],
        contradictions: [],
      },
    }
  }

  const applied = applyPolicyPackage(session.state, pkg, session.observation)
  if (!applied.ok) return { ok: false, validation: applied.validation }

  const meetingIndex = session.state.meetingIndex

  // Captured before any time passes, so it holds the decision's own same-day
  // effect on markets and nothing else.
  //
  // The observation layer reads `history`, not `latent` — a published figure
  // describes a reference period, and the period it describes is the snapshot.
  // `applyPolicyPackage` moves `latent` without touching `history`, so observing
  // the applied state directly would report every zero-lag series at its
  // pre-decision value and the reaction would always look inert. Restating the
  // current meeting's snapshot from the post-decision latent is what makes the
  // same-day channel observable at all.
  const onTheDay = observe(withRestatedSnapshot(applied.state), [], [])

  // Events happen between meetings, on top of the confirmed decision. The
  // dated ones first, and without a draw: they are history, not chance. Then
  // the gold drain, which is not an event at all but the standing price of
  // holding the rate under the floor — charged after the decision, so what it
  // charges for is the rate the committee actually voted.
  const scheduled = applyScheduledEvents(applied.state)
  const gold = applyGoldDrain(scheduled.state)
  const resolution = resolveEvent(gold.state)
  const allResolved = [...scheduled.resolved, ...gold.resolved, ...resolution.resolved]
  const { state: advanced, steps } = advanceTrueStateTraced(resolution.state)
  const outcome = evaluateEndConditions(advanced, session.outcome.breachCounters)

  // Majors get the dedicated banner, not the generic newswire list — see
  // `RunSession.majorEvent`.
  const isMajor = (record: { readonly eventId: string }): boolean =>
    isMajorEvent(record.eventId) || isScheduledMajor(applied.state, record.eventId)
  const majorEvent = allResolved.find(isMajor) ?? null
  const minorEvents = allResolved.filter((record) => !isMajor(record))
  const newswire = minorEvents.map((record) => record.newswire)

  /*
   * The bulletin, decided here rather than in the interface.
   *
   * Two reasons and both are about it being exact. The allowance has to be
   * counted somewhere every bulletin passes through, and this is that place —
   * the first version recomputed it from history in the component and leaked,
   * because `post_at_risk` fires off the end conditions and a history snapshot
   * carries only the economy. And deciding it here means a replay produces the
   * same interruptions as the original run, which a decision taken in a
   * component would not.
   */
  // Observed before the bulletin is composed, because the bulletin reads what
  // was published. `observe` is a pure function of the state and the seed, so
  // computing it here rather than below changes nothing else.
  const observation = observe(advanced, newswire, resolution.clues)
  const bulletin = readBulletin(
    advanced,
    majorEvent,
    outcome.warnings,
    session.outcome.warnings,
    session.bulletinsShown,
    { now: observation, before: session.observation },
  )
  // A cheer and a bulletin on the same meeting would be an alarm and a
  // fanfare at once; the alarm wins and the cheer waits for a quieter one.
  const cheered = readCheer(
    advanced,
    { now: observation, before: session.observation },
    session.cheerStreaks,
    session.cheersShown,
  )
  const cheer = bulletin === null ? cheered.cheer : null

  return {
    ok: true,
    validation: applied.validation,
    session: {
      state: advanced,
      observation,
      previousObservation: session.observation,
      previousOutcome: session.outcome,
      previousState: session.state,
      onTheDay,
      outcome,
      bulletin,
      bulletinsShown: session.bulletinsShown + (bulletin === null ? 0 : 1),
      cheer,
      cheersShown: session.cheersShown + (cheer === null ? 0 : 1),
      cheerStreaks: cheered.streaks,
      decisions: [...session.decisions, { meetingIndex, package: pkg }],
      newswire,
      minorEvents,
      majorEvent,
      clues: resolution.clues,
      vote: applied.vote,
      call: applied.call,
      interval: buildIntervalFrames(
        steps,
        resolution.state.timeYears,
        session.state.config.institution,
        firingTimes(advanced),
      ),
    },
  }
}

/**
 * One meeting on the expected path (QUESTIONS #70): the package applied, then
 * the economy advanced exactly as the cockpit's forecast advances it
 * (`projection.ts`): no new event, every innovation at its mean, the shocks
 * already in play fading at their own pace. The end conditions are evaluated
 * as in a real meeting, so a rollout through it can still reach the goal or
 * end the mandate.
 *
 * The easy tutor rehearses its candidate moves through this rather than
 * `submitMeeting`, so its order and the forecast drawn under it read the same
 * future. Returns null when the package does not validate. Pure: nothing of
 * the live run is touched.
 */
export function rehearseMeeting(session: RunSession, pkg: PolicyPackage): RunSession | null {
  if (session.outcome.status !== 'active') return null
  const applied = applyPolicyPackage(session.state, pkg, session.observation)
  if (!applied.ok) return null
  const advanced = advanceExpectedState(applied.state)
  return {
    ...session,
    state: advanced,
    observation: observe(advanced, [], []),
    previousObservation: session.observation,
    previousOutcome: session.outcome,
    previousState: session.state,
    outcome: evaluateEndConditions(advanced, session.outcome.breachCounters),
    decisions: [...session.decisions, { meetingIndex: session.state.meetingIndex, package: pkg }],
    newswire: [],
    minorEvents: [],
    majorEvent: null,
    clues: [],
    interval: [],
  }
}

/**
 * When each logged event fired, on the mandate's clock: the snapshot of the
 * meeting it was resolved at. The interval wire uses it to tell a delayed
 * consequence from the event itself (`observation/interval.ts`).
 */
function firingTimes(state: SimulationState): Record<string, number> {
  const times: Record<string, number> = {}
  for (const record of state.eventLog) {
    const snapshot = state.history.find((entry) => entry.meetingIndex === record.meetingIndex)
    times[record.eventId] = snapshot?.timeYears ?? record.meetingIndex * YEARS_PER_MEETING
  }
  return times
}

export type ReplayResult =
  | { readonly ok: true; readonly session: RunSession }
  | { readonly ok: false; readonly error: string; readonly session: RunSession }

/**
 * Replays an ordered decision log against a fresh run.
 *
 * Stops early and reports why if a decision no longer validates — which is
 * exactly what should happen when a log is replayed against an engine version
 * whose instrument bounds have changed.
 */
export function replayRun(log: DecisionLog): ReplayResult {
  const config = configFromLog(log)
  let session = startRun(config)

  // Replay by meeting index rather than by walking the decisions array. A log
  // with a gap in it — hand-edited, or truncated in transit — would otherwise
  // slide every later decision onto an earlier meeting and silently produce a
  // different run. A missing entry means the meeting was held and nothing was
  // decided, so it replays as a hold.
  const byMeeting = new Map(
    log.decisions.map((entry) => [entry.meetingIndex, entry.package]),
  )
  const lastMeeting = log.decisions.reduce(
    (highest, entry) => Math.max(highest, entry.meetingIndex),
    -1,
  )

  for (let meeting = 0; meeting <= lastMeeting; meeting += 1) {
    if (session.outcome.status !== 'active') break

    const pkg = byMeeting.get(meeting) ?? { actions: [], communication: null }
    const result = submitMeeting(session, pkg)
    if (!result.ok) {
      const reason = result.validation.rejections[0]?.message ?? 'unknown reason'
      return {
        ok: false,
        error: `Decision for meeting ${meeting} was rejected: ${reason}`,
        session,
      }
    }
    session = result.session
  }

  return { ok: true, session }
}

/** Plays a whole run from a policy chosen by a callback. Used by tooling. */
export function playRun(
  config: RunConfig,
  choose: (session: RunSession) => PolicyPackage,
): RunSession {
  let session = startRun(config)

  while (session.outcome.status === 'active') {
    const result = submitMeeting(session, choose(session))
    if (!result.ok) {
      throw new Error(
        `Policy rejected at meeting ${session.state.meetingIndex}: ` +
          result.validation.rejections.map((r) => r.message).join(' '),
      )
    }
    session = result.session
  }

  return session
}
