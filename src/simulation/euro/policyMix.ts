/**
 * The policy mix, member by member (BRIEF phase 3, "Le policy-mix : là où les
 * deux moitiés du côté BCE se rejoignent").
 *
 * > « une coordination budgétaire faible doit rendre la politique monétaire
 * > moins efficace dans les pays qui en ont le plus besoin, et je dois le
 * > voir. »
 *
 * The member engine already does both halves: a member's spread decides how
 * much of the common rate reaches it (`memberTransmission`), and its budget
 * either consolidates in a downturn (fiscal rules, pro-cyclical) or is helped
 * by transfers (a federal budget, reinsurance, mobility). This reads them for
 * the screen, from what the chair can see: spreads are exact prices, the
 * architecture is public, and a downturn is read from published unemployment
 * — never from the hidden output gap, so hard reveals nothing it should not.
 *
 * Pure. No React, no network, no randomness.
 */

import type { AreaObservation, MemberObservation } from '../observation/memberObservation.ts'
import { memberTransmission } from '../engine/members.ts'
import { NEUTRAL_EFFECTS, effectsOf, type Architecture } from './architecture.ts'

/** Points above the area's unemployment at which a member reads as in a downturn. */
export const DOWNTURN_GAP = 0.75

export type BudgetStance = 'cutting' | 'supported' | 'its own'

export interface MemberMix {
  readonly member: MemberObservation
  /** Share of the common rate that reaches this member, 0 to 1. */
  readonly reach: number
  readonly inDownturn: boolean
  /** What its budget is doing about the downturn. */
  readonly budget: BudgetStance
}

export interface PolicyMix {
  readonly members: readonly MemberMix[]
  /**
   * The member the mix fails most: in a downturn, where the least of the rate
   * arrives or the budget is cutting. Null when no member is in that place.
   */
  readonly worst: MemberMix | null
}

export function policyMix(area: AreaObservation, architecture: Architecture | undefined): PolicyMix {
  const effects = architecture === undefined ? NEUTRAL_EFFECTS : effectsOf(architecture)
  const members = area.members.map((member): MemberMix => {
    const reach = memberTransmission(member.spread)
    const inDownturn = member.unemploymentGap !== null && member.unemploymentGap > DOWNTURN_GAP
    const budget: BudgetStance = !inDownturn
      ? 'its own'
      : effects.transfers > 0 && effects.transfers >= effects.procyclical
        ? 'supported'
        : effects.procyclical > 0
          ? 'cutting'
          : 'its own'
    return { member, reach, inDownturn, budget }
  })
  const failing = members.filter((mix) => mix.inDownturn && (mix.reach < 0.95 || mix.budget === 'cutting'))
  const worst =
    failing.length === 0
      ? null
      : failing.reduce((a, b) => {
          const score = (mix: MemberMix) => mix.reach - (mix.budget === 'cutting' ? 0.25 : 0)
          return score(b) < score(a) ? b : a
        })
  return { members, worst }
}

/** The sentence for the worst member, or null. */
export function policyMixLine(mix: PolicyMix): string | null {
  const worst = mix.worst
  if (worst === null) return null
  const name = `${worst.member.article}${worst.member.name}`
  const arrives = `${Math.round(worst.reach * 100)} % of your rate arrives`
  const budget =
    worst.budget === 'cutting'
      ? ' and its budget is cutting into the slump: what you ease, the rules take back'
      : worst.budget === 'supported'
        ? ', and transfers are carrying part of the slump for it'
        : ''
  return `In ${name}, out of work above the area, ${arrives}${budget}.`
}
