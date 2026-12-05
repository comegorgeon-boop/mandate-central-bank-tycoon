import type { SimulationState } from '../types/state.ts'
import type { DecisionLogEntry } from '../replay/decisionLog.ts'
import type { Pledge } from '../types/policy.ts'
import { inflationTargetFor } from '../scenarios/scenarios.ts'

/**
 * The dated objective (docs/DIRECTION.md, "three smaller ideas"): a public,
 * time-bound target — inflation back near target by a named meeting — that
 * the end of the mandate judges as met, missed, or not yet due.
 *
 * Halfway back, not all the way: measured against the staff's own rule
 * (`policy/toolkitRule.ts`, 20 seeds), a medium or hard opening is almost
 * never back within half a point inside sixteen meetings, and halving the gap
 * takes the rule about nine to thirteen meetings when it happens at all. A
 * pledge nobody can keep is a trap, not a decision; eight or twelve meetings
 * to get halfway is a bet.
 *
 * Judged on true inflation, as every end-of-mandate account is: the result
 * screen reads the economy, not the noisy print. Met as soon as any meeting
 * after the announcement and up to the date lands inside — a promise of
 * "back by" is kept by arriving, not by staying.
 */

/** Below this distance from target, there is nothing to pledge. */
export const PLEDGE_BAND = 1

export type PledgeVerdict = 'met' | 'missed' | 'due'

export interface SettledPledge {
  readonly by: number
  readonly verdict: PledgeVerdict
  /** The meeting it was met at, when it was. */
  readonly metAt: number | null
}

export function pledgeOf(decisions: readonly DecisionLogEntry[]): Pledge | null {
  for (const decision of decisions) {
    const pledge = decision.package.pledge
    if (pledge !== null && pledge !== undefined) return pledge
  }
  return null
}

export function settlePledge(state: SimulationState, pledge: Pledge): SettledPledge {
  const target = inflationTargetFor(state.config)
  for (const snapshot of state.history) {
    if (snapshot.meetingIndex > pledge.by) break
    if (snapshot.meetingIndex === 0) continue
    if (Math.abs(snapshot.latent.inflationHeadline - target) <= pledge.within) {
      return { by: pledge.by, verdict: 'met', metAt: snapshot.meetingIndex }
    }
  }
  const reached = state.history.some((snapshot) => snapshot.meetingIndex >= pledge.by)
  return { by: pledge.by, verdict: reached ? 'missed' : 'due', metAt: null }
}
