/**
 * What the screens of Build Europe read from a run, with no React in it:
 * the support summary, the crisis on your Europe against history's, the
 * striking line of a recap, and the theory named after the years.
 */
import {
  ERAS,
  FOUNDING_MAX_TENTHS,
  FOUNDING_MEMBERS,
  HISTORY_1990,
  HISTORY_MEMBERS,
  LAST_YEAR,
  LEVERS,
  LEVER_MAX,
  POLITIES,
  lessonsOf,
  playEurope,
  historyRun,
  scoreOfRun,
  foundingTenths,
  foundingDepth,
  refusalLink,
  sovereigntyCost,
  type EuropeResult,
  type Link,
  type Ratification,
  type FoundingOutcome,
  type FoundingStanding,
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

/**
 * Sovereignty given up, 0 to 1: the euro's levers (the euro counts as giving
 * up the currency) and the founding union's — history's by 1990 for a run
 * that starts at Maastricht.
 */
export function sovereigntyShare(architecture: Architecture, founding: FoundingStanding | null = null): number {
  const euro = architecture.nationalCurrency === 0 ? 10 : 0
  const early = foundingTenths(founding ?? HISTORY_1990)
  return Math.min(1, (sovereigntyCost(architecture) + euro + early) / (MOST_SOVEREIGNTY + 10 + FOUNDING_MAX_TENTHS))
}

/** What integration adds to the group's output in a year, GDP-weighted %. */
export function integrationGain(outcome: FoundingOutcome, year: number): number {
  const y = outcome.years.find((candidate) => candidate.year === year)
  if (y === undefined) return 0
  return y.members.reduce((sum, m) => sum + (FOUNDING_MEMBERS.find((f) => f.id === m.id)?.weight ?? 0) * m.tradeGain, 0)
}

/** Two market gains that read the same once rounded. */
export const sameGain = (mine: number, past: number): boolean => mine.toFixed(0) === past.toFixed(0)

/** The founding era's line and theory (the recap of 1950–1990). */
/**
 * What the market did to output, as a verb: "adds 8 % to" or "takes 4 % off".
 * Never "adds −4 %" (test round 4). `past` gives the past tense, with no object.
 */
export function marketVerb(gain: number, past = false): string {
  const n = Math.abs(Number(gain.toFixed(0)))
  if (n === 0) return past ? 'left it unchanged' : 'leaves unchanged'
  if (gain > 0) return past ? `added ${n}\u00a0%` : `adds ${n}\u00a0% to`
  return past ? `took ${n}\u00a0% off` : `takes ${n}\u00a0% off`
}

/** A signed whole percentage with a true minus and a non-breaking space: "+8 %", "−4 %". */
export function signedPct(value: number): string {
  const n = Number(value.toFixed(0))
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}\u00a0%`
}

export function foundingRecap(
  yours: FoundingOutcome,
  record: FoundingOutcome,
  standing: FoundingStanding,
): { readonly text: string; readonly good: boolean; readonly theory: { readonly id: string; readonly name: string; readonly line: string } } {
  const mine = integrationGain(yours, 1990)
  const past = integrationGain(record, 1990)
  const theory =
    standing.policy.trade >= 3
      ? {
          id: 'viner',
          name: 'Trade creation and diversion (Viner)',
          line: 'A customs union pays when the trade it creates among its members outweighs the trade it diverts from cheaper outsiders. In Europe it did, by far.',
        }
      : {
          id: 'balassa',
          name: 'Balassa’s ladder',
          line: 'Without a customs union, Europe stays on the lowest rungs: each market keeps its barriers, and the gains of scale and competition (Krugman) stay small.',
        }
  return {
    // The market counts only the trade and farm rungs: the same rungs as history give the same figure,
    // and saying it twice ("8 %… history 8 %") made every other choice look decorative.
    text: sameGain(mine, past)
      ? `By 1990, the market you built ${marketVerb(mine)} Europe’s output, as much as history’s: your other choices weigh elsewhere.`
      : `By 1990, the market you built ${marketVerb(mine)} Europe’s output. History’s ${marketVerb(past, true)}.`,
    good: mine >= past - 0.5,
    theory,
  }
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
const historyCache = new Map<string, HistoryOnSeed>()

interface HistoryOnSeed {
  readonly outcome: HistoryOutcome
  readonly score: number
  readonly founding: FoundingOutcome | null
}

export function historyOn(seed: string, start: 1950 | 1991 = 1991): HistoryOnSeed {
  const key = `${start}:${seed}`
  const cached = historyCache.get(key)
  if (cached !== undefined) return cached
  const run = historyRun(seed, start)
  const played = playEurope(run)
  const value = { outcome: played.outcome, score: scoreOfRun(run), founding: played.founding?.outcome ?? null }
  historyCache.set(key, value)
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
    text: `In your Europe, unemployment in ${memberName(worst.member)} peaked at ${worst.value.toFixed(0)}\u00a0%. In history: ${past.toFixed(0)}\u00a0%.`,
    good: worst.value <= past + 0.5,
  }
}

/** The theory of an era, named after it (rule 4). */
export function theoryOfEra(era: EraId, outcome: HistoryOutcome, standing: Architecture, named: ReadonlySet<LessonId> = new Set()): Lesson | { readonly id: string; readonly name: string; readonly line: string } | null {
  if (era === 'maastricht') {
    return standing.nationalCurrency === 0
      ? {
          id: 'triangle',
          name: 'The incompatible quartet (Padoa-Schioppa)',
          line: 'Free trade, free capital, fixed rates and national policies cannot last together: 1992–93 proved it, and one money was the way out.',
        }
      : {
          id: 'triangle',
          name: 'The impossible trinity (Mundell)',
          line: 'Without one money, the rates float again: each country keeps its own policy, and the market stays divided by exchange risk.',
        }
  }
  const { from, to } = ERAS[era]
  return lessonsOf(outcome, from, Math.min(to, LAST_YEAR), standing, named)[0] ?? null
}


/**
 * The proposal of `from`–`to` that the peoples finally refused (no later
 * attempt passed), with why, and the theory that predicted it — for the
 * era's recap, after the experience (rule 4).
 */
export function refusalOfEra(road: EuropeResult, from: number, to: number): Link | null {
  type Tried = { readonly index: number; readonly year: number; readonly passed: boolean; readonly result: Ratification; readonly before: PolityState; readonly depth: number }
  const tried: Tried[] = [
    ...(road.founding?.steps ?? []).map((s) => ({ index: s.index, year: s.year, passed: s.passed, result: s.result, before: s.before, depth: foundingDepth(s.from.policy) })),
    ...road.steps.map((s) => ({ index: 1000 + s.index, year: s.year, passed: s.passed, result: s.result, before: s.before, depth: 1 })),
  ]
  const refused = tried.filter((t) => t.year >= from && t.year <= to && !t.passed && !tried.some((o) => o.index === t.index && o.passed))
  const last = refused.at(-1)
  if (last === undefined) return null
  const blocker = last.result.votes.filter((v) => !v.yes).sort((a, b) => b.cost - a.cost)[0]
  if (blocker === undefined) return null
  const link = refusalLink(PolityName(blocker.polity), blocker.cost, last.before.support[blocker.polity] ?? 0, last.depth, last.year)
  return link.theory === '' ? null : { text: link.text.replace(' said no', ` said no in ${last.year}`), theory: link.theory }
}

// ---------------------------------------------------------------- the cockpit's readings (display only)

/** A member's name short enough for a bar row on a phone. */
export function barName(id: HistoryMemberId): string {
  if (id === 'east') return 'Baltics'
  return memberName(id)
}

export interface CountryNow {
  readonly id: HistoryMemberId
  readonly unemployment: number
  /** Borrowing cost above Germany's, percentage points. */
  readonly spread: number
}

/** The members in the euro in `year`, as the situation's bars read them (the aggregate "rest" left out). */
export function countriesIn(outcome: HistoryOutcome, year: number): readonly CountryNow[] {
  const y = outcome.years.find((candidate) => candidate.year === year)
  if (y === undefined) return []
  return HISTORY_MEMBERS.filter((member) => member.id !== 'rest').flatMap((member) => {
    const m = y.members.find((candidate) => candidate.id === member.id)
    return m === undefined || !m.inArea ? [] : [{ id: member.id, unemployment: m.unemployment, spread: Math.max(0, m.spread) / 100 }]
  })
}

export interface PeakRow {
  readonly id: HistoryMemberId
  /** Worst unemployment from `from` to `to` with the reforms ticked. */
  readonly yours: number
  /** The same, if nothing is signed (or, on the moment, in history). */
  readonly other: number
}

/** The worst-hit members on two roads: the live projection's rows, and the moment's. */
export function peakRows(yours: HistoryOutcome, other: HistoryOutcome, from: number, to: number, limit = 4): readonly PeakRow[] {
  return HISTORY_MEMBERS.filter((member) => member.id !== 'rest')
    .map((member) => ({ id: member.id, yours: peakOf(yours, member.id, from, to), other: peakOf(other, member.id, from, to) }))
    .filter((row) => row.yours > 0 || row.other > 0)
    .sort((a, b) => Math.max(b.yours, b.other) - Math.max(a.yours, a.other))
    .slice(0, limit)
}

/**
 * The projection in one sentence, so the chart never has to be decoded
 * (testers found the bare "worst year" chart cryptic, JOURNAL 69).
 */
export function peakLine(rows: readonly PeakRow[], to: number, ticked: boolean): string {
  const worst = rows[0]
  if (worst === undefined) return ''
  if (!ticked) return `Sign nothing, and ${memberName(worst.id)} reaches ${worst.other.toFixed(0)}\u00a0% jobless by ${to}.`
  const moved = [...rows].sort((a, b) => Math.abs(b.yours - b.other) - Math.abs(a.yours - a.other))[0]
  if (moved === undefined || Math.abs(moved.yours - moved.other) < 0.5) return `By ${to}, these reforms do not change the worst slump.`
  const diff = Math.round(Math.abs(moved.yours - moved.other))
  return moved.yours < moved.other
    ? `Your reforms spare ${memberName(moved.id)} ${diff} ${diff === 1 ? 'point' : 'points'} of unemployment by ${to}.`
    : `Your reforms cost ${memberName(moved.id)} ${diff} ${diff === 1 ? 'point' : 'points'} of unemployment by ${to}.`
}
