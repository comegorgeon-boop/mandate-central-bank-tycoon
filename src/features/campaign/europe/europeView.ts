/**
 * What the screens of Build Europe read from a run, with no React in it:
 * the support summary, the crisis on your Europe against history's, the
 * striking line of a recap, and the theory named after the years.
 */
import {
  ERAS,
  tradeTheory,
  FOUNDING_MAX_TENTHS,
  FOUNDING_MEMBERS,
  HISTORY_1990,
  HISTORY_MEMBERS,
  LAST_YEAR,
  LEVERS,
  LEVER_MAX,
  POLITIES,
  lessonsOf,
  historyRecord,
  historyRun,
  playEurope,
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
  type ScoreParts,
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
 * What the market did to output, plainly: "raised it by 8 %", "cut it by 4 %".
 * Never "adds −4 %" (test round 4), never "takes 8 % off… added 8 %" (judges, wave 3).
 */
export function marketVerb(gain: number, object = 'it'): string {
  const n = Math.abs(Number(gain.toFixed(0)))
  if (n === 0) return `left ${object} unchanged`
  return gain > 0 ? `raised ${object} by ${n}\u00a0%` : `cut ${object} by ${n}\u00a0%`
}

/** A signed whole percentage with a true minus and a non-breaking space: "+8 %", "−4 %". */
export function signedPct(value: number): string {
  const n = Number(value.toFixed(0))
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}\u00a0%`
}

/** Members' output per head against `record`'s in a year, weighted by size, %: what the chips read, as one figure. */
export function outputAgainst(yours: FoundingOutcome, record: FoundingOutcome, year: number): number {
  const mine = yours.years.find((y) => y.year === year)
  const past = record.years.find((y) => y.year === year)
  if (mine === undefined || past === undefined) return 0
  let sum = 0
  let weight = 0
  for (const m of mine.members) {
    const p = past.members.find((x) => x.id === m.id)
    const w = FOUNDING_MEMBERS.find((f) => f.id === m.id)?.weight ?? 0
    if (!m.member || p === undefined || p.income <= 0) continue
    sum += w * (m.income / p.income - 1)
    weight += w
  }
  return weight === 0 ? 0 : (100 * sum) / weight
}

export function foundingRecap(
  yours: FoundingOutcome,
  record: FoundingOutcome,
  standing: FoundingStanding,
): { readonly text: string; readonly good: boolean; readonly theory: { readonly id: string; readonly name: string; readonly line: string } } {
  const mine = integrationGain(yours, 1990)
  const past = integrationGain(record, 1990)
  const theory = tradeTheory(standing.policy.trade, mine, past)
  // The verdict is output per head, as the chips read it, not the market alone (tester round 9: "your market
  // raised Europe's output by 9 %; history's by 8 %" over a chart where every country stood at or below
  // history). The market's share is said after it (QUESTIONS #71).
  const output = outputAgainst(yours, record, 1990)
  const n = Number(output.toFixed(0))
  const head = n === 0 ? 'By 1990, output per head in your Europe is what history’s choices made it' : `By 1990, output per head in your Europe is ${Math.abs(n)}\u00a0% ${n > 0 ? 'above' : 'below'} history’s choices`
  // Tester rounds 10 and 11: "1 % below … your market raised it by 9 %, history's raised it by 8 %" read as two
  // verdicts that disagree. The pair is said as the one gap it is — what the market added against history's — and
  // where that gap and output point opposite ways, the rest is named (QUESTIONS #76).
  const marketGap = Number(mine.toFixed(0)) - Number(past.toFixed(0))
  const market = marketGap === 0 ? 'your market added as much as history’s' : `your market added ${Math.abs(marketGap)} point${Math.abs(marketGap) === 1 ? '' : 's'} ${marketGap > 0 ? 'more' : 'less'} than history’s`
  const opposite = marketGap !== 0 && Math.sign(marketGap) !== Math.sign(n)
  const rest = opposite ? `, and slumps and catching-up along the way ${marketGap > 0 ? (n === 0 ? 'took that back' : 'took more than that back') : n === 0 ? 'made up for it' : 'made up more than that'}` : ''
  return { text: `${head}: ${market}${rest}.`, good: n >= 0, theory }
}

export function polityName(id: PolityId): string {
  return POLITIES.find((p) => p.id === id)?.name ?? id
}

/**
 * How many countries a people of the model stands for at the table: Belgium
 * carries Luxembourg (tester round 5: no Luxembourg in 1950), and the East is
 * the ten members of 2004, who vote as one ("12 of 12 ratified" after 2004).
 */
export function seatsOf(id: PolityId): number {
  return id === 'east' ? 10 : id === 'be' ? 2 : 1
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
  // The figures every screen calls "history" are what happened (the model on the reforms actually
  // made, at their dates); the score a run is held against is history's cards on this seed, the
  // same luck at the polls (QUESTIONS #63).
  const record = historyRecord(start)
  const replay = historyRun(seed, start)
  // Before 1991 the yardstick is history's cards on this seed's votes, the score's own (QUESTIONS #71): the
  // record's founding years have France and Italy leaving the snake, which no card plays, so a player who
  // tied the currencies as history did read "France −4 %, Italy −4 %" with nothing to blame (tester round 9).
  const founding = start === 1950 ? (playEurope(replay).founding?.outcome ?? record.founding) : record.founding
  const value = { outcome: record.outcome, score: scoreOfRun(replay), founding }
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
    text: `In your Europe, unemployment in ${memberName(worst.member)} peaked at ${worst.value.toFixed(0)}\u00a0%. History’s choices, in the model: ${past.toFixed(0)}\u00a0%.`,
    good: worst.value <= past + 0.5,
  }
}

/** The theory of an era, named after it (rule 4). */
export function theoryOfEra(
  era: EraId,
  outcome: HistoryOutcome,
  standing: Architecture,
  named: ReadonlySet<LessonId> = new Set(),
  /** One money signed before 1991: there was no 1992–93 crisis on this road (QUESTIONS #58). */
  oneMoneyEarly = false,
  /** The currencies floated from 1979: no band, no 1992–93 crisis either (tester round 5). */
  floated = false,
  /** Capital moved freely before 1991: without it the band was realigned, never attacked (tester round 6). */
  capitalFree = true,
): Lesson | { readonly id: string; readonly name: string; readonly line: string } | null {
  if (era === 'maastricht') {
    if (oneMoneyEarly) {
      return {
        id: 'triangle',
        name: 'Four goals that cannot all hold (Padoa-Schioppa)',
        line: 'Free trade, free capital, fixed rates and national policies cannot last together. Your one money, shared since the 1970s, left no band to attack in 1992–93.',
      }
    }
    return standing.nationalCurrency === 0
      ? {
          id: 'triangle',
          name: 'Four goals that cannot all hold (Padoa-Schioppa)',
          line: floated
            ? 'Free trade, free capital, fixed rates and national policies cannot last together. Your currencies floated instead, and one money ended the exchange risk.'
            : !capitalFree
              ? 'Free trade, free capital, fixed rates and national policies cannot last together. Your Europe kept capital controlled, so its band was realigned rather than attacked; one money ended the realignments.'
              : 'Free trade, free capital, fixed rates and national policies cannot last together: 1992–93 proved it, and one money was the way out.',
        }
      : {
          id: 'triangle',
          name: 'Fixed rates, free capital, your own policy: only two at once (Mundell)',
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

// ---------------------------------------------------------------- figures and reasons (QUESTIONS #58)

/**
 * A whole percentage with a true minus and a non-breaking space, never "-0 %":
 * a rate of −0.3 rounds to 0 and reads "0 %" (test round 4 saw "-0 %").
 */
export function wholePct(value: number): string {
  const n = Math.round(value)
  return `${n < 0 ? '\u2212' : ''}${Math.abs(n)}\u00a0%`
}

const PART_GAIN: Readonly<Record<keyof ScoreParts, string>> = {
  prices: 'it held prices down',
  jobs: 'it saved jobs',
  output: 'it spared output',
  trade: 'it added trade',
  other: 'it kept the union whole',
  future: 'it cushioned the shocks of 2025–2040, the years the score runs on after the last stop',
}

const PART_LOSS: Readonly<Record<keyof ScoreParts, string>> = {
  prices: 'the inflation it let in',
  jobs: 'the jobs it cost',
  output: 'the output it lost',
  trade: 'the trade it lost',
  other: 'what it cost the union',
  future: 'what the shocks after 2024 cost it',
}

/**
 * Why a choice moved the score, in words, from its parts: what it gained most,
 * and what it cost most if that is worth naming. A choice credited with the
 * whole score while it took Italy to 21 % jobless (test round 4) now says
 * both: "It held prices down, worth more than the jobs it cost."
 */
export function moverReason(parts: ScoreParts, points: number): string {
  const entries = (Object.keys(parts) as Array<keyof ScoreParts>).map((key) => ({ key, value: parts[key] }))
  const gains = entries.filter((e) => e.value > 0).sort((a, b) => b.value - a.value)
  const losses = entries.filter((e) => e.value < 0).sort((a, b) => a.value - b.value)
  const up = points >= 0
  const lead = up ? gains[0] : losses[0]
  const against = up ? losses[0] : gains[0]
  if (lead === undefined) return ''
  const named = (key: keyof ScoreParts, gain: boolean): string => (gain ? PART_GAIN[key] : PART_LOSS[key])
  // Below a tenth of the lead, the other side is not worth a clause.
  const weighs = against !== undefined && Math.abs(against.value) >= Math.max(3, 0.1 * Math.abs(lead.value))
  if (up) {
    const head = named(lead.key, true)
    return weighs ? `${capitalise(head)}, worth more than ${named(against!.key, false)}.` : `${capitalise(head)}.`
  }
  const cost = PART_LOSS[lead.key]
  return weighs ? `${capitalise(cost)} outweighed ${PART_GAIN[against!.key].replace(/^it /, 'how it ')}.` : `${capitalise(cost)} weighed most.`
}

const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * The record, where the repo holds it (docs/EURO.md, rounded; QUESTIONS #67):
 * unemployment in the benchmark years the founding model is held to (AMECO,
 * OECD) and the two euro-crisis peaks (Eurostat, une_rt_a). Every other year
 * the screens show is the model, and say so ("history's choices, in the
 * model"): tester round 7 read Germany's model 8 % in 2019 as the record. No
 * year is interpolated: a value is printed only for a year listed here.
 */
export const RECORD_UNEMPLOYMENT: Readonly<Record<string, Readonly<Record<number, number>>>> = {
  de: { 1960: 1, 1985: 7, 1993: 8 },
  fr: { 1960: 2, 1985: 10, 1993: 11 },
  it: { 1960: 5, 1985: 10, 1993: 10 },
  uk: { 1960: 2, 1985: 11, 1993: 10 },
  es: { 1960: 2, 1985: 21, 1993: 22, 2013: 26 },
  gr: { 1960: 5, 1985: 8, 1993: 9, 2013: 28 },
}

/** " Record: 26 %." where the repo holds the year's figure, else nothing. */
export function recordNote(id: string, year: number): string {
  const value = RECORD_UNEMPLOYMENT[id]?.[year]
  return value === undefined ? '' : ` Record: ${value}\u00a0%.`
}

/**
 * The widest borrowing cost over Germany the record shows per member, annual
 * average, basis points (docs/EURO.md: Italy about 400 in 2012, Spain about
 * 435, Greece about 2,100). Twice that is past anything on record: the game's
 * enlargement of your departure (QUESTIONS #54), said as such, not printed as
 * a figure (tester round 7: "Italy borrows at 18.0 points over Germany in 2012").
 */
export const SPREAD_RECORD_BP: Readonly<Record<string, number>> = { it: 400, es: 435, gr: 2100 }
export const spreadPastRecord = (id: string, bp: number): boolean => bp > 2 * (SPREAD_RECORD_BP[id] ?? 450)
