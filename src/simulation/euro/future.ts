/**
 * The future chapter (docs/EURO.md, era 6; BRIEF phase 3 B): "shocks nobody
 * has seen, on what you built".
 *
 * The history model runs on past 2024 on invented, seeded shocks: a recession
 * everyone shares, a slump that hits one member, an energy shock, a property
 * bust, a deficit revealed. No architecture is best against every draw — the
 * neutrality the BRIEF asks for ("plusieurs stratégies gagnantes, aucune
 * dominante") is measured here on seeds, in `future.test.ts`.
 *
 * Seeded: a seed replays the same future exactly. Pure. No React, no network.
 */

import { createPrng } from '../rng/prng.ts'
import { withLever, type Architecture } from './architecture.ts'
import {
  HISTORICAL_SHOCKS,
  runHistory,
  type HistoryChoices,
  type HistoryMemberId,
  type HistoryOutcome,
  type ShockHistory,
  type YearShock,
} from './history.ts'
import { VERDICT_PRICES, finalSovereignty } from './strategies.ts'
import { HISTORY_MEMBERS } from './history.ts'

export const FUTURE_FIRST = 2025
export const FUTURE_LAST = 2040

const VICTIMS: readonly HistoryMemberId[] = ['it', 'es', 'fr', 'nl', 'gr', 'east', 'de']

export type FutureEpisode = 'recession' | 'regional' | 'energy' | 'bust' | 'revision'

export interface FutureEvent {
  readonly year: number
  readonly kind: FutureEpisode
  readonly member?: HistoryMemberId
}

/**
 * None to five episodes between 2025 and 2040, drawn from the seed. Calm
 * futures exist on purpose: in them insurance only costs its price.
 */
export function futureEvents(seed: string): readonly FutureEvent[] {
  const rng = createPrng(`future:${seed}`)
  const count = rng.weightedIndex([1, 1, 1.5, 2, 1.5, 1])
  const kinds: readonly FutureEpisode[] = ['recession', 'regional', 'energy', 'bust', 'revision']
  const events: FutureEvent[] = []
  const used = new Set<number>()
  for (let i = 0; i < count; i += 1) {
    let year = FUTURE_FIRST + 1 + rng.nextInt(FUTURE_LAST - FUTURE_FIRST - 2)
    while (used.has(year) || used.has(year - 1)) year = year >= FUTURE_LAST - 1 ? FUTURE_FIRST + 1 : year + 1
    used.add(year)
    const kind = kinds[rng.weightedIndex([3, 3, 2, 1.5, 1])] ?? 'recession'
    const member = kind === 'regional' || kind === 'revision' ? VICTIMS[rng.nextInt(VICTIMS.length)] : undefined
    events.push({ year, kind, ...(member === undefined ? {} : { member }) })
  }
  return events.sort((a, b) => a.year - b.year)
}

function shockOf(event: FutureEvent): Record<number, YearShock> {
  const { year, member } = event
  switch (event.kind) {
    case 'recession':
      return { [year]: { common: -2.4 }, [year + 1]: { common: -0.8 } }
    case 'regional':
      return { [year]: { common: -0.3, asymmetric: { [member ?? 'it']: -4 } }, [year + 1]: { common: 0, asymmetric: { [member ?? 'it']: -1.5 } } }
    case 'energy':
      return { [year]: { common: 0.4, energy: 4 }, [year + 1]: { common: -0.6, energy: 1 } }
    case 'bust':
      return { [year]: { common: -1.2, bust: true } }
    case 'revision':
      return { [year]: { common: 0, revision: { member: member ?? 'gr', debt: 15, deficit: 4 } } }
  }
}

/** The record to 2024, then the seed's future (one object per seed, so history's road under it is run once). */
export function futureShocks(seed: string): ShockHistory {
  const hit = SHOCKS.get(seed)
  if (hit !== undefined) return hit
  const shocks = drawShocks(seed)
  if (SHOCKS.size > 200) SHOCKS.delete(SHOCKS.keys().next().value!)
  SHOCKS.set(seed, shocks)
  return shocks
}
const SHOCKS = new Map<string, ShockHistory>()

function drawShocks(seed: string): ShockHistory {
  const merged: Record<number, YearShock> = { ...HISTORICAL_SHOCKS }
  for (const event of futureEvents(seed)) {
    for (const [year, shock] of Object.entries(shockOf(event))) {
      const prior = merged[Number(year)]
      merged[Number(year)] =
        prior === undefined
          ? shock
          : { ...prior, ...shock, common: prior.common + shock.common, asymmetric: { ...prior.asymmetric, ...shock.asymmetric } }
    }
  }
  return merged
}

export interface FutureReading {
  readonly events: readonly FutureEvent[]
  readonly outcome: HistoryOutcome
  /**
   * What the future alone cost, on the verdict's prices: output lost and
   * unemployment from 2025, exits and a breakup from 2025, and sovereignty
   * for the sixteen years. The record before it is the same for everyone who
   * reaches 2025 whole, and counting it would hand the future to whoever was
   * best at the past.
   */
  readonly cost: number
  /** Peak unemployment of any member from 2025 on. */
  readonly peak: { readonly member: HistoryMemberId; readonly value: number; readonly year: number }
  /** Members that left from 2025 on. */
  readonly exits: readonly HistoryMemberId[]
  readonly broken: boolean
  /** The year the union broke before the future began, or null. */
  readonly brokenBefore: number | null
}

/** One future, on one architecture standing from 1999. */
export function runFuture(architecture: Architecture, seed: string): FutureReading {
  const choices: HistoryChoices = { refused: [], timeline: [{ from: 1999, architecture }] }
  return readFuture(choices, seed)
}

/** One future, on a whole timeline (the campaign's, ending in the player's federation). */
export function readFuture(choices: HistoryChoices, seed: string): FutureReading {
  const outcome = runHistory(choices, futureShocks(seed), FUTURE_LAST)
  let peak: FutureReading['peak'] = { member: 'de', value: 0, year: FUTURE_FIRST }
  const before = new Set(outcome.years.filter((y) => y.year < FUTURE_FIRST).flatMap((y) => y.members.filter((m) => m.exited).map((m) => m.id)))
  const exits = new Set<HistoryMemberId>()
  let broken = false
  for (const year of outcome.years) {
    if (year.year < FUTURE_FIRST) continue
    if (year.broken) broken = true
    for (const member of year.members) {
      if (member.exited && !before.has(member.id)) exits.add(member.id)
      if (member.joined && member.unemployment > peak.value) peak = { member: member.id, value: member.unemployment, year: year.year }
    }
  }
  const weight = new Map(HISTORY_MEMBERS.map((member) => [member.id, member]))
  let lost = 0
  for (const year of outcome.years) {
    if (year.year < FUTURE_FIRST) continue
    for (const member of year.members) {
      if (!member.joined) continue
      const profile = weight.get(member.id)
      lost += (profile?.weight ?? 0) * Math.max(0, -member.outputGap)
      lost += 0.5 * (profile?.weight ?? 0) * Math.max(0, member.unemployment - (profile?.naturalUnemployment ?? 0))
    }
  }
  const brokenBefore = outcome.years.find((y) => y.year < FUTURE_FIRST && y.broken)?.year ?? null
  const brokenHere = broken && brokenBefore === null
  const cost =
    lost +
    VERDICT_PRICES.exit * exits.size +
    (brokenHere ? VERDICT_PRICES.breakup : 0) +
    VERDICT_PRICES.sovereigntyTenth * finalSovereignty(choices) * ((FUTURE_LAST - FUTURE_FIRST + 1) / 26)
  return { events: futureEvents(seed), outcome, cost, peak, exits: [...exits], broken, brokenBefore }
}

/**
 * The 2024 report on competitiveness (docs/PROGRAMME.md, "Investment gap"):
 * common borrowing for joint investment, and capital markets deep enough to
 * share risk across borders. Played as one more step of common debt from
 * 2025 — insurance the future may need, sovereignty it will certainly cost.
 * Where common debt is already at its top, nothing changes. Shown beside the
 * future, never as a switch: in this model it pays in most futures on an
 * architecture without common debt, because of the debt 2020 left behind
 * (QUESTIONS #35).
 */
export function withInvestmentPlan(choices: HistoryChoices): HistoryChoices {
  const last = choices.timeline[choices.timeline.length - 1]
  if (last === undefined) return choices
  const plan = withLever(last.architecture, 'commonDebt', 1)
  return { ...choices, timeline: [...choices.timeline.filter((entry) => entry.from < FUTURE_FIRST), { from: FUTURE_FIRST, architecture: plan }] }
}
