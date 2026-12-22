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
    // Inflation without energy, the board's figure (QUESTIONS #52).
    if (Math.abs(snapshot.latent.inflationCore - target) <= pledge.within) {
      return { by: pledge.by, verdict: 'met', metAt: snapshot.meetingIndex }
    }
  }
  const reached = state.history.some((snapshot) => snapshot.meetingIndex >= pledge.by)
  return { by: pledge.by, verdict: reached ? 'missed' : 'due', metAt: null }
}

/**
 * What a pledge pays, before the difficulty's credibility sensitivity —
 * keyed by how far ahead it was set (`PLEDGE_HORIZONS` in the meeting card).
 *
 * Unlike the forecast wager, keeping pays **more** than missing costs. The
 * wager's odds are the player's own to choose, so it must not be free
 * expected value; the pledge's odds are set by the economy, and the staff's
 * rule halves the gap in eight meetings about a quarter of the time. At
 * 6 against 3 the bold date loses money below a one-in-three record and
 * earns above it — a bet that rewards playing well, which is the point.
 */
export function pledgeStakes(horizon: number): { readonly reward: number; readonly cost: number } {
  return horizon <= 8 ? { reward: 6, cost: 3 } : { reward: 3, cost: 2 }
}

/**
 * The engine's half: at a meeting, is the outstanding pledge kept, missed, or
 * still open? Read from the state as it walks into the meeting — the same
 * reading `settlePledge` judges from history, so the payment and the record
 * cannot disagree.
 */
export function pledgeDue(
  state: SimulationState,
  pledge: Pledge & { readonly issuedAt: number },
): 'kept' | 'missed' | null {
  if (state.meetingIndex <= pledge.issuedAt) return null
  const target = inflationTargetFor(state.config)
  // Inflation without energy, as the question asked and `settlePledge` reads
  // (QUESTIONS #77): the engine settled on headline, so "Promise missed: not
  // halfway back" printed beside 2.7 % with halfway named as 2.8 % (round 11).
  if (state.meetingIndex <= pledge.by && Math.abs(state.latent.inflationCore - target) <= pledge.within) return 'kept'
  if (state.meetingIndex >= pledge.by) return 'missed'
  return null
}
