/**
 * The Council: who has to agree before the architecture changes.
 *
 * Members vote by economic position and nothing else (`config/members.ts`
 * forbids characterising a member by anything but economic variables). The
 * position is how far a member's debt sits below the area average — a
 * creditor pays into insurance it rarely draws on, a debtor draws on it — so
 * every lever splits the Council along one line, and the line runs the other
 * way for rules than for transfers. That is what makes a bargain possible:
 * rules the creditors want, bundled with insurance the debtors want, can
 * pass where either alone cannot.
 *
 * A crisis moves everyone toward agreement (the area has been built in its
 * emergencies), which is a bonus on every change, not a lever.
 *
 * Pure. No React, no network, no randomness.
 */

import { MEMBERS, type MemberId } from '../config/members.ts'
import { LEVERS, type Architecture, type Lever } from './architecture.ts'

/** Share of area GDP that has to vote yes. */
export const QUALIFIED_MAJORITY = 0.65

/** Support each step costs everyone: sovereignty is nobody's to give lightly. */
const RELUCTANCE = 0.1

/**
 * Support a crisis adds: per step, and once for the package. Scaled by the
 * crisis's severity — 1 for an ordinary crisis; more when it threatens the
 * creditors themselves (a breakup fear that reaches their banks, a pandemic
 * that hits everyone at once).
 */
const CRISIS_BONUS = 0.18
const CRISIS_PACKAGE_BONUS = 0.3

/** `true` is an ordinary crisis (severity 1), `false` is calm (0). */
export type CrisisLevel = boolean | number

function severityOf(crisis: CrisisLevel): number {
  return typeof crisis === 'number' ? Math.max(0, crisis) : crisis ? 1 : 0
}

/**
 * Support for one step of a lever, per unit of creditor position (positive =
 * the creditors like it). `level` is the step being taken (1 for the first).
 */
function stepSupport(lever: Lever, level: number, creditor: number): number {
  switch (lever) {
    case 'federalBudget':
      return -1.0 * creditor
    case 'bankingUnion':
      // Supervision and resolution are broadly acceptable; deposit insurance
      // pools creditors' savings with debtors' banks, and splits the Council.
      return level < 3 ? 0.12 : -1.3 * creditor
    case 'fiscalRules':
      return 0.8 * creditor
    case 'lastResort':
      // Conditionality is what makes the first step bearable to creditors.
      return (level === 1 ? -0.7 : -1.1) * creditor
    case 'commonDebt':
      return -1.1 * creditor
    case 'unemploymentReinsurance':
      return -0.7 * creditor
    case 'mobility':
      return 0.12
    case 'structuralFunds':
      return -0.5 * creditor
    case 'wageFloor':
      // High-wage members want a floor under competition; low-wage ones fear
      // it prices them out. Debt position is the economic proxy here.
      return 0.3 * creditor
    case 'politicalUnion':
      // The creditors fear a transfer union; everyone fears the loss of a state.
      return -0.8 - 1.0 * creditor
    case 'nationalCurrency':
      // Leaving the euro is the debtors' temptation and the creditors' fear
      // of competitive devaluations.
      return -0.4 * creditor
  }
}

export interface Vote {
  readonly member: MemberId
  readonly weight: number
  readonly yes: boolean
  /** The support behind the vote, for the explanation. */
  readonly support: number
}

export interface CouncilResult {
  readonly votes: readonly Vote[]
  /** GDP share that voted yes. */
  readonly yes: number
  readonly passed: boolean
}

/** A member's creditor position: how far its debt sits below average. */
export function creditorPosition(member: MemberId): number {
  const mean = MEMBERS.reduce((sum, m) => sum + m.weight * m.debtLoading, 0)
  const profile = MEMBERS.find((m) => m.id === member)
  return profile === undefined ? 0 : 1 - profile.debtLoading / mean
}

/** How one member weighs a move from `from` to `to`. */
export function memberSupport(
  member: MemberId,
  from: Architecture,
  to: Architecture,
  crisis: CrisisLevel,
): number {
  const creditor = creditorPosition(member)
  const severity = severityOf(crisis)
  let support = 0
  let steps = 0
  for (const lever of LEVERS) {
    const up = to[lever] > from[lever]
    const [low, high] = up ? [from[lever], to[lever]] : [to[lever], from[lever]]
    for (let level = low + 1; level <= high; level += 1) {
      const step = stepSupport(lever, level, creditor) - RELUCTANCE + severity * CRISIS_BONUS
      if (up) steps += 1
      // Undoing a step is weighed as the opposite of taking it, without the
      // reluctance: giving sovereignty back is nobody's sacrifice.
      support += up ? step : -stepSupport(lever, level, creditor)
    }
  }
  return support + (steps > 0 ? severity * CRISIS_PACKAGE_BONUS : 0)
}

/** Puts a proposal to the Council. No change is not a proposal: it passes. */
export function putToCouncil(
  from: Architecture,
  to: Architecture,
  crisis: CrisisLevel,
): CouncilResult {
  const votes = MEMBERS.map((member): Vote => {
    const support = memberSupport(member.id, from, to, crisis)
    return { member: member.id, weight: member.weight, yes: support >= 0, support }
  })
  const unchanged = LEVERS.every((lever) => from[lever] === to[lever])
  const yes = votes.reduce((sum, vote) => sum + (vote.yes ? vote.weight : 0), 0)
  return { votes, yes, passed: unchanged || yes >= QUALIFIED_MAJORITY - 1e-9 }
}
