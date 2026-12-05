/**
 * Core and periphery (Bayoumi and Eichengreen; docs/PROGRAMME.md, "Two
 * speeds"): which members' cycles move with the anchor's, on the player's own
 * history.
 *
 * The correlation of each member's output gap with Germany's, over the years
 * the union stood. Above `CORE_THRESHOLD` a member shares the core's cycle and
 * one rate fits it; below, it lives a cycle of its own. It is computed from the
 * run, so the architecture moves it: an architecture that cushions the
 * periphery's slumps pulls its cycle toward the core's — the endogenous side
 * of the argument (Frankel and Rose) beside the specialisation side (Krugman).
 *
 * Pure. No React, no network, no randomness.
 */

import { HISTORY_MEMBERS, type HistoryMemberId, type HistoryOutcome } from './history.ts'

export const CORE_THRESHOLD = 0.6

export interface CoreReading {
  readonly member: HistoryMemberId
  readonly name: string
  readonly correlation: number
  readonly core: boolean
}

function correlation(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length)
  if (n < 3) return 1
  const mean = (xs: readonly number[]) => xs.slice(0, n).reduce((s, x) => s + x, 0) / n
  const ma = mean(a)
  const mb = mean(b)
  let cov = 0
  let va = 0
  let vb = 0
  for (let i = 0; i < n; i += 1) {
    const da = (a[i] ?? 0) - ma
    const db = (b[i] ?? 0) - mb
    cov += da * db
    va += da * da
    vb += db * db
  }
  return va === 0 || vb === 0 ? 1 : cov / Math.sqrt(va * vb)
}

/** Every member but the anchor, most aligned first. */
export function coreAndPeriphery(outcome: HistoryOutcome): readonly CoreReading[] {
  const standing = outcome.years.filter((year) => !year.broken)
  const gaps = (id: HistoryMemberId) => standing.map((year) => year.members.find((m) => m.id === id)?.outputGap ?? 0)
  const anchor = gaps('de')
  return HISTORY_MEMBERS.filter((member) => member.id !== 'de' && member.id !== 'rest')
    .map((member) => {
      const value = correlation(anchor, gaps(member.id))
      return { member: member.id, name: member.name, correlation: value, core: value >= CORE_THRESHOLD }
    })
    .sort((a, b) => b.correlation - a.correlation)
}
