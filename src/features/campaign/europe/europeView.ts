/**
 * What the screens of Build Europe read from a run, with no React in it:
 * the support summary, the crisis on your Europe against history's, the
 * striking line of a recap, and the theory named after the years.
 */
import {
  ERAS,
  HISTORY_MEMBERS,
  LAST_YEAR,
  LEVERS,
  LEVER_MAX,
  POLITIES,
  lessonsOf,
  playEurope,
  historyRun,
  scoreOfRun,
  sovereigntyCost,
  type Architecture,
  type EraId,
  type HistoryMemberId,
  type HistoryOutcome,
  type Lesson,
  type LessonId,
  type PolityId,
  type PolityState,
} from '../../../simulation/index.ts'

const MOST_SOVEREIGNTY = sovereigntyCost(
  Object.fromEntries(LEVERS.map((lever) => [lever, LEVER_MAX[lever]])) as unknown as Architecture,
)

/** Sovereignty given up, 0 to 1 (the euro counts as giving up the currency). */
export function sovereigntyShare(architecture: Architecture): number {
  const euro = architecture.nationalCurrency === 0 ? 10 : 0
  return Math.min(1, (sovereigntyCost(architecture) + euro) / (MOST_SOVEREIGNTY + 10))
}

export function polityName(id: PolityId): string {
  return POLITIES.find((p) => p.id === id)?.name ?? id
}

/** Capitalised, for the start of a sentence. */
export function PolityName(id: PolityId): string {
  const name = polityName(id)
  return name.charAt(0).toUpperCase() + name.slice(1)
}

/** The union's support: each people's, weighted by its population. */
export function unionSupport(support: Readonly<Partial<Record<PolityId, number>>>): number {
  let total = 0
  let weight = 0
  for (const p of POLITIES) {
    const value = support[p.id]
    if (value === undefined) continue
    total += value * p.population
    weight += p.population
  }
  return weight === 0 ? 0 : total / weight
}

export function memberName(id: HistoryMemberId): string {
  return HISTORY_MEMBERS.find((member) => member.id === id)?.name ?? id
}

/** A member's peak unemployment between two years, while it belongs. */
export function peakOf(outcome: HistoryOutcome, member: HistoryMemberId, from: number, to: number): number {
  let peak = 0
  for (const year of outcome.years) {
    if (year.year < from || year.year > to) continue
    const m = year.members.find((candidate) => candidate.id === member)
    if (m !== undefined && m.joined) peak = Math.max(peak, m.unemployment)
  }
  return peak
}

export function worstOf(outcome: HistoryOutcome, from: number, to: number): { member: HistoryMemberId; value: number } {
  let worst = { member: 'de' as HistoryMemberId, value: 0 }
  for (const member of HISTORY_MEMBERS) {
    const value = peakOf(outcome, member.id, from, to)
    if (value > worst.value) worst = { member: member.id, value }
  }
  return worst
}

export function brokenBy(outcome: HistoryOutcome, to: number): number | null {
  return outcome.years.find((year) => year.broken && year.year <= to)?.year ?? null
}

export function exitsBetween(outcome: HistoryOutcome, from: number, to: number): HistoryMemberId[] {
  const left = new Set<HistoryMemberId>()
  for (const year of outcome.years) {
    if (year.year < from || year.year > to) continue
    for (const m of year.members) if (m.exited) left.add(m.id)
  }
  return [...left]
}

/** History's road on this seed, cached: the comparison every screen uses. */
const historyCache = new Map<string, { readonly outcome: HistoryOutcome; readonly score: number }>()
export function historyOn(seed: string): { readonly outcome: HistoryOutcome; readonly score: number } {
  const cached = historyCache.get(seed)
  if (cached !== undefined) return cached
  const run = historyRun(seed)
  const value = { outcome: playEurope(run).outcome, score: scoreOfRun(run) }
  historyCache.set(seed, value)
  return value
}

/** The crisis on your Europe, before you answer it, against history's: the worst-hit members. */
export function shockRows(
  yours: HistoryOutcome,
  record: HistoryOutcome,
  from: number,
  to: number,
): ReadonlyArray<{ readonly member: HistoryMemberId; readonly yours: number; readonly record: number }> {
  return HISTORY_MEMBERS.map((member) => ({
    member: member.id,
    yours: peakOf(yours, member.id, from, to),
    record: peakOf(record, member.id, from, to),
  }))
    .filter((row) => row.yours > 0)
    .sort((a, b) => b.yours - a.yours)
    .slice(0, 3)
}

/** The line that lands at the end of an era (storyboard screen 9). */
export function strikingLine(outcome: HistoryOutcome, record: HistoryOutcome, from: number, to: number): { readonly text: string; readonly good: boolean } {
  const broken = brokenBy(outcome, to)
  if (broken !== null) return { text: `In your Europe, the euro broke apart in ${broken}. In history, it held.`, good: false }
  const exits = exitsBetween(outcome, from, to)
  if (exits.length > 0) {
    return { text: `In your Europe, ${exits.map(memberName).join(' and ')} left the euro. In history, nobody did.`, good: false }
  }
  const worst = worstOf(outcome, from, to)
  const past = peakOf(record, worst.member, from, to)
  return {
    text: `In your Europe, unemployment in ${memberName(worst.member)} peaked at ${worst.value.toFixed(0)} %. In history: ${past.toFixed(0)} %.`,
    good: worst.value <= past + 0.5,
  }
}

/** The theory of an era, named after it (rule 4). */
export function theoryOfEra(era: EraId, outcome: HistoryOutcome, standing: Architecture, named: ReadonlySet<LessonId> = new Set()): Lesson | { readonly id: string; readonly name: string; readonly line: string } | null {
  if (era === 'maastricht') {
    return standing.nationalCurrency === 0
      ? {
          id: 'triangle',
          name: 'The incompatible triangle (Mundell; Padoa-Schioppa)',
          line: 'Fixed rates, free capital and national policies cannot last together: 1992–93 proved it, and one money was the way out.',
        }
      : {
          id: 'triangle',
          name: 'The incompatible triangle (Mundell; Padoa-Schioppa)',
          line: 'Without one money, the rates float again: each country keeps its own policy, and the market stays divided by exchange risk.',
        }
  }
  const { from, to } = ERAS[era]
  return lessonsOf(outcome, from, Math.min(to, LAST_YEAR), standing, named)[0] ?? null
}

/** Why a country said no, in one sentence. */
export function whyNo(id: PolityId, before: PolityState, cost: number): string {
  const was = before.support[id] ?? 0
  if (was < 45) return `${PolityName(id)} said no: its people had already turned against the union.`
  if (cost > 8) return `${PolityName(id)} said no: it was asked to give up more than it would.`
  return `${PolityName(id)} said no, by a narrow margin.`
}
