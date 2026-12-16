/**
 * Why a Europe failed: a chain of causes, three links at most, each with the
 * theory that had predicted it (CAMPAGNE-EUROPE part 5, "Pourquoi on gagne,
 * pourquoi on rate").
 *
 *     "The slump hit Spain hardest (Mundell). No federal budget cushioned it
 *      (Kenen). Without a lender of last resort, fear pushed its rate to
 *      620 bp (De Grauwe)."
 *
 * Every link is read off this run's own figures and its architecture: a link
 * appears only if its mechanism fired, and quotes the number that shows it.
 * The words are ours; the names are the published works the course cites.
 *
 * Pure. No React, no network, no randomness.
 */

import type { Architecture } from './architecture.ts'
import { HISTORY_MEMBERS, type HistoryMemberId, type HistoryOutcome, type MemberYear } from './history.ts'
import type { LessonId } from './lessons.ts'

export interface Link {
  /** One short sentence with this run's figures. */
  readonly text: string
  /** The theory that predicted it, as a correcteur would expect it named. */
  readonly theory: string
}

/** The lesson (`lessons.ts`) that tells the same mechanism as a link, by the link's theory. */
const SAME_AS: Readonly<Record<string, LessonId>> = {
  imbalances: 'imbalances',
  Mundell: 'asymmetric_shock',
  Kenen: 'transfers',
  'De Grauwe': 'fragility',
  'the doom loop': 'doom_loop',
  'the cost of leaving': 'exit_cost',
}

/**
 * The lessons a chain already tells: the final screen passes them as named,
 * so that the same mechanism, with the same country and figure, is not told
 * twice (a playtester read Greece's imbalance in the chain, then again as a
 * lesson; QUESTIONS #55).
 */
export function lessonsInChain(chain: readonly Link[]): ReadonlySet<LessonId> {
  return new Set(chain.flatMap((link) => (SAME_AS[link.theory] === undefined ? [] : [SAME_AS[link.theory]!])))
}

const nameOf = (id: HistoryMemberId): string => HISTORY_MEMBERS.find((m) => m.id === id)?.name ?? id

function yearsOf(outcome: HistoryOutcome, from: number, to: number) {
  return outcome.years.filter((y) => y.year >= from && y.year <= to)
}

function memberIn(year: { readonly members: readonly MemberYear[] }, id: HistoryMemberId): MemberYear | undefined {
  return year.members.find((m) => m.id === id)
}

/** The member a failure is about: the first to leave, else the worst unemployment peak. */
function victimOf(outcome: HistoryOutcome, from: number, to: number): { id: HistoryMemberId; year: number; left: boolean } | null {
  const years = yearsOf(outcome, from, to)
  for (const y of years) {
    const previous = outcome.years.find((p) => p.year === y.year - 1)
    for (const m of y.members) {
      if (m.exited && !(previous !== undefined && memberIn(previous, m.id)?.exited === true)) return { id: m.id, year: y.year, left: true }
    }
  }
  let worst: { id: HistoryMemberId; year: number; value: number } | null = null
  for (const y of years) {
    for (const m of y.members) {
      if (!m.joined) continue
      if (worst === null || m.unemployment > worst.value) worst = { id: m.id, year: y.year, value: m.unemployment }
    }
  }
  return worst === null ? null : { id: worst.id, year: worst.year, left: false }
}

/**
 * The chain of an economic failure in `from`–`to`: why one member was hurt,
 * why nothing cushioned it, why it turned into a panic. Empty when no
 * mechanism of the list fired (the failure is then a milder cycle than
 * history's, and the striking line says it alone).
 */
export function economicChain(outcome: HistoryOutcome, from: number, to: number, built: Architecture): readonly Link[] {
  const victim = victimOf(outcome, from, to)
  if (victim === null) return []
  const years = yearsOf(outcome, from, to)
  const name = nameOf(victim.id)
  const euro = years.some((y) => y.currency === 'euro' && memberIn(y, victim.id)?.inArea === true)
  const links: Array<Link & { order: number }> = []

  // 1. The shock: one member hurt more than the rest (Mundell), or prices
  // that drifted apart inside one money (imbalances).
  const peak = years.reduce<{ gap: number; year: number }>((best, y) => {
    const m = memberIn(y, victim.id)
    const inside = y.members.filter((o) => o.inArea && o.id !== victim.id)
    if (m === undefined || inside.length === 0) return best
    const mean = inside.reduce((s, o) => s + o.unemployment, 0) / inside.length
    return m.unemployment - mean > best.gap ? { gap: m.unemployment - mean, year: y.year } : best
  }, { gap: 0, year: from })
  const drift = years
    .filter((y) => y.year < 2008)
    .reduce((best, y) => Math.max(best, (memberIn(y, victim.id)?.competitiveness ?? 0) - (memberIn(y, 'de')?.competitiveness ?? 0)), 0)
  if (euro && drift > 10) {
    links.push({ order: 1, text: `${name}'s prices had risen ${Math.round(drift)} % above Germany's, and no exchange rate could correct it.`, theory: 'imbalances' })
  } else if (peak.gap > 4) {
    links.push({ order: 1, text: `In ${peak.year} the slump hit ${name} far harder than the rest: ${Math.round(peak.gap)} points more unemployment.`, theory: 'Mundell' })
  }

  // 2. Nothing cushioned it (Kenen).
  if (euro && built.federalBudget + built.unemploymentReinsurance + built.politicalUnion === 0 && peak.gap > 4) {
    links.push({ order: 2, text: 'No federal budget cushioned it.', theory: 'Kenen' })
  }

  // 2b. Rules absent: deficits run in the good years.
  const boom = years.filter((y) => y.year < 2008).map((y) => memberIn(y, victim.id)).filter((m): m is MemberYear => m !== undefined && m.inArea)
  const boomDeficit = boom.length === 0 ? 0 : boom.reduce((s, m) => s + m.deficit, 0) / boom.length
  if (euro && built.fiscalRules === 0 && boomDeficit > 3) {
    links.push({ order: 2.5, text: `With no rules, it had run deficits of ${boomDeficit.toFixed(0)} % in the good years.`, theory: 'Stability and Growth Pact' })
  }

  // 3. The panic: no lender of last resort (De Grauwe), or the doom loop.
  const spread = years.reduce((best, y) => Math.max(best, memberIn(y, victim.id)?.spread ?? 0), 0)
  const stress = years.reduce((best, y) => Math.max(best, memberIn(y, victim.id)?.bankStress ?? 0), 0)
  if (euro && spread > 300 && built.lastResort === 0) {
    links.push({ order: 3, text: `Without a lender of last resort, fear pushed its rate ${Math.round(spread)} bp above Germany's.`, theory: 'De Grauwe' })
  } else if (euro && stress > 0.2 && spread > 250 && built.bankingUnion < 2) {
    links.push({ order: 3, text: 'Its banks and its state dragged each other down.', theory: 'the doom loop' })
  }

  if (victim.left) links.push({ order: 4, text: `${name} left the euro in ${victim.year}.`, theory: 'the cost of leaving' })

  // Three links at most: the shock first, the outcome last; what drops first
  // is what failed to cushion (the panic says more).
  const chosen = links.sort((a, b) => a.order - b.order)
  while (chosen.length > 3) {
    const cushion = chosen.findIndex((l) => l.order >= 2 && l.order < 3)
    chosen.splice(cushion >= 0 ? cushion : 1, 1)
  }
  return chosen.map(({ text, theory }) => ({ text, theory }))
}

/**
 * Why a people said no, in one sentence and its theory. `asked` is the price
 * of the proposal in sovereignty points, `support` the people's support
 * before the vote, `built` how far the union had come (0 nothing yet, 1 a
 * single market and more).
 */
export function refusalLink(country: string, asked: number, support: number, built: number, year: number, who: string = country, place: string = country): Link {
  // `who` is everyone who said no ("Britain’s parliament and Ireland’s voters": tester round 8 read "Ireland’s voters
  // said no" over a table where Denmark said no too); the reason is the first of them's, by its `place` name.
  if (asked > 8 && built < 0.35 && year < 1990) {
    return { text: `${who} said no: you asked for a great deal of sovereignty from countries that had built little together yet.`, theory: 'Monnet’s method: concrete achievements first' }
  }
  // Hooghe and Marks date the end of the permissive consensus to Maastricht: before it, a sceptical people is
  // just that (tester round 8: "constraining dissensus" applied to 1987). Support is the country's own, not the
  // union's gauge (it read "Strong" beside it).
  if (support < 45) {
    return year >= 1992
      ? { text: `${who} said no: support for the union in ${place} was already low.`, theory: 'from permissive consensus to constraining dissensus (Hooghe and Marks)' }
      : { text: `${who} said no: support for the union in ${place} was already low.`, theory: 'a sceptical people at home' }
  }
  if (asked > 8) return { text: `${who} said no: ${who === country ? 'it was' : 'they were'} asked to give up more than ${who === country ? 'it' : 'they'} would.`, theory: 'intergovernmentalism (Moravcsik)' }
  return { text: `${who} said no, by a narrow margin.`, theory: '' }
}
