import { startRun, type ResolvedEventRecord, type SimulationState } from '../../simulation/index.ts'

/**
 * The meeting a player first saw an event at, counted from one (round 5).
 *
 * An event resolves between meetings, after the decision of the meeting whose
 * index it carries, and lands on the desk of the next one: a lender that
 * collapsed after meeting 4's decision is the banner of meeting 5. The result
 * screen dated it by its index plus one, a meeting before the player met it.
 * The opener is the exception: it is in the state before the first decision,
 * and is the first meeting's banner.
 */
export function seenAtMeeting(state: SimulationState, record: ResolvedEventRecord): number {
  const index = state.eventLog.indexOf(record)
  if (index >= 0 && index < openersOf(state)) return 1
  return record.meetingIndex + 2
}

const OPENERS = new WeakMap<object, number>()

function openersOf(state: SimulationState): number {
  const known = OPENERS.get(state.config)
  if (known !== undefined) return known
  const count = startRun(state.config).state.eventLog.length
  OPENERS.set(state.config, count)
  return count
}
