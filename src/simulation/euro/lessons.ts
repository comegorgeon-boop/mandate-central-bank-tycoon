/**
 * Theories, named after they are lived (BRIEF phase 3 C).
 *
 * Reads one era of the player's own history and names the mechanisms that
 * actually fired in it, each with the figure that shows it. Nothing here is
 * a lecture: a lesson appears only when its condition was met in this run,
 * and its sentence quotes this run's numbers. Every reference is a published
 * work the course cites; the words are ours, never a quotation.
 *
 * Pure. No React, no network, no randomness.
 */

import { HISTORY_MEMBERS, type HistoryMemberId, type HistoryOutcome, type MemberYear } from './history.ts'

export type LessonId =
  | 'walters'
  | 'credit_boom'
  | 'fragility'
  | 'doom_loop'
  | 'policy_mix'
  | 'internal_devaluation'
  | 'exit_cost'
  | 'asymmetric_shock'
  | 'transfers'
  | 'imbalances'

export interface Lesson {
  readonly id: LessonId
  /** The theory's name and its reference, as a correcteur would expect it. */
  readonly name: string
  /** One sentence with this run's figures. */
  readonly line: string
}

const nameOf = (id: HistoryMemberId): string => HISTORY_MEMBERS.find((m) => m.id === id)?.name ?? id

function membersIn(outcome: HistoryOutcome, from: number, to: number) {
  return outcome.years.filter((y) => y.year >= from && y.year <= to)
}

/**
 * The rate a member would have set for itself that year, by the same rule
 * the ECB applies to the area — the measure of how far one rate fits it.
 */
export function ownRate(member: MemberYear, year: number): number {
  const neutral = year >= 2009 ? -1 : 2
  return Math.max(0, neutral + member.inflation + 0.5 * (member.inflation - 2) + 0.5 * member.outputGap)
}

/**
 * The lessons of the era `from`–`to`, at most three, most telling first.
 * `alreadyNamed` holds the lessons earlier eras named: a theory is named
 * once, the first time it is lived.
 */
export function lessonsOf(
  outcome: HistoryOutcome,
  from: number,
  to: number,
  built: { readonly federalBudget: number; readonly unemploymentReinsurance: number; readonly lastResort?: number },
  alreadyNamed: ReadonlySet<LessonId> = new Set(),
): readonly Lesson[] {
  const years = membersIn(outcome, from, to)
  // Most theories here are about one currency: one rate, no exchange rate
  // between members, debts in a money they do not issue. A Europe that kept
  // its national currencies lives none of them, so they read only its euro
  // years. The credit boom and the doom loop need no common money.
  const euro = years.filter((y) => y.currency === 'euro')
  const found: Array<Lesson & { weight: number }> = []

  // Walters: one rate, too low where inflation is highest.
  let walters = { gap: 0, member: 'de' as HistoryMemberId, year: from, rate: 0, own: 0 }
  // Measured in the boom years, where it is the story: after 2008 the gap
  // between members is the slump, and other lessons name it.
  for (const y of euro.filter((year) => year.year < 2008)) {
    for (const m of y.members) {
      if (!m.inArea) continue
      const own = ownRate(m, y.year)
      if (own - y.rate > walters.gap) walters = { gap: own - y.rate, member: m.id, year: y.year, rate: y.rate, own }
    }
  }
  if (walters.gap > 1.5) {
    found.push({
      id: 'walters',
      name: 'One rate for all is too low where prices rise fastest (Walters)',
      line: `In ${walters.year} the model’s one rate stood at ${walters.rate.toFixed(1)} %; ${nameOf(walters.member)} would have needed ${walters.own.toFixed(1)} %. Where inflation is highest, one rate is loosest.`,
      weight: walters.gap,
    })
  }

  // Imbalances: prices drift apart inside one currency, and no exchange rate
  // corrects them. Measured before the crash, where they are built.
  let drift = { gap: 0, year: from, high: 'es' as HistoryMemberId, low: 'de' as HistoryMemberId, hi: 0, lo: 0 }
  for (const y of euro.filter((year) => year.year < 2008)) {
    const inside = y.members.filter((m) => m.inArea)
    if (inside.length < 2) continue
    const high = inside.reduce((a, b) => (b.competitiveness > a.competitiveness ? b : a))
    const low = inside.reduce((a, b) => (b.competitiveness < a.competitiveness ? b : a))
    const gap = high.competitiveness - low.competitiveness
    if (gap > drift.gap) drift = { gap, year: y.year, high: high.id, low: low.id, hi: high.competitiveness, lo: low.competitiveness }
  }
  if (drift.gap > 10) {
    found.push({
      id: 'imbalances',
      name: 'Imbalances — surpluses, deficits, and no exchange rate between them',
      line: `By ${drift.year} prices in ${nameOf(drift.high)} had risen ${drift.gap.toFixed(0)} % more than in ${nameOf(drift.low)} since 1999. One sells, the other buys on credit, and nothing inside one currency moves to correct it.`,
      weight: 1.5 + drift.gap / 10,
    })
  }

  // The credit boom becomes bank stress.
  const stressed = years.filter((y) => y.year === 2008 || y.year === 2009).flatMap((y) => y.members.filter((m) => m.joined && m.bankStress > 0.2).map((m) => ({ m, y: y.year })))
  if (stressed.length > 0) {
    const top = stressed.reduce((a, b) => (b.m.bankStress > a.m.bankStress ? b : a))
    found.push({
      id: 'credit_boom',
      name: 'A boom paid for later — credit, housing and the banks',
      // "The cheap money of the boom years" for a Greece borrowing at 7 points over Germany (tester round 10): said
      // only where borrowing was cheap before the crash (QUESTIONS #74).
      line: boomSpread(outcome, top.m.id) > 200
        ? `${nameOf(top.m.id)}'s banks reached a stress of ${Math.round(top.m.bankStress * 100)} % in ${top.y}: credit at home went bad, though borrowing was never cheap (${(boomSpread(outcome, top.m.id) / 100).toFixed(1)} points over Germany in 2003–07).`
        : `${nameOf(top.m.id)}'s banks reached a stress of ${Math.round(top.m.bankStress * 100)} % in ${top.y}: the cheap money of the boom years came due.`,
      weight: 2 + top.m.bankStress * 3,
    })
  }

  // De Grauwe: spreads jump without a lender of last resort.
  const jumps = euro.flatMap((y) => y.members.filter((m) => m.inArea && m.spread > 450).map((m) => ({ m, y: y.year })))
  if (jumps.length > 0) {
    const top = jumps.reduce((a, b) => (b.m.spread > a.m.spread ? b : a))
    found.push({
      id: 'fragility',
      name: 'A debt in a currency you do not issue — fragility (De Grauwe)',
      // With a lender of last resort the panic is capped: what is left is the debt itself (tester round 6:
      // "fear alone" in a Europe that had one since 1992).
      line:
        // Level 1 is loans with conditions or a backstop, level 2 the central bank (tester round 8: "lender of last
        // resort" when only conditional loans were taken).
        (built.lastResort ?? 0) >= 1
          ? `${nameOf(top.m.id)} paid ${(top.m.spread / 100).toFixed(1)} points more than Germany in ${top.y}, with ${(built.lastResort ?? 0) >= 2 ? 'the central bank' : 'rescue loans'} behind it: the panic was capped, the debt was not.`
          : `${nameOf(top.m.id)} paid ${Math.round(top.m.spread)} bp over Germany in ${top.y}. A member cannot print the euros it owes, so fear alone can push it toward default.`,
      weight: 3 + top.m.spread / 300,
    })
  }

  // The doom loop: banks and their state drag each other down.
  const loop = years.flatMap((y) => y.members.filter((m) => m.inArea && m.bankStress > 0.15 && m.spread > 250).map((m) => ({ m, y: y.year })))
  if (loop.length > 0) {
    const first = loop[0]
    found.push({
      id: 'doom_loop',
      name: 'The doom loop between banks and states',
      line: `In ${first.y} ${nameOf(first.m.id)}'s banks and its state pulled each other down: stressed banks raised its spread, a higher spread hit the banks holding its debt.`,
      weight: 2.5,
    })
  }

  // The policy mix: austerity in a slump, the rate already at its floor.
  const mixed = euro.filter((y) => y.rate === 0).flatMap((y) => y.members.filter((m) => m.inArea && m.outputGap < -3 && m.deficit > 3).map((m) => ({ m, y: y.year })))
  if (mixed.length > 0) {
    const top = mixed.reduce((a, b) => (b.m.outputGap < a.m.outputGap ? b : a))
    found.push({
      id: 'policy_mix',
      name: 'The policy mix — one monetary policy, many budgets (IS–LM–BP)',
      line: `In ${top.y} the rate was at zero and ${nameOf(top.m.id)} was ${Math.abs(top.m.outputGap).toFixed(0)} points below potential. Nothing was left to the rate; the budgets had to act, and the rules pulled them the other way.`,
      weight: 2,
    })
  }

  // Internal devaluation: competitiveness regained through wages, slowly.
  const start = euro[0]
  const end = euro[euro.length - 1]
  if (start !== undefined && end !== undefined) {
    for (const m of end.members) {
      const before = start.members.find((p) => p.id === m.id)
      if (before === undefined || !m.inArea) continue
      if (before.competitiveness - m.competitiveness > 3 && m.unemployment > 15) {
        found.push({
          id: 'internal_devaluation',
          name: 'Internal devaluation — the only adjustment left',
          line: `${nameOf(m.id)} regained ${(before.competitiveness - m.competitiveness).toFixed(0)} points of competitiveness through falling wages, with unemployment at ${m.unemployment.toFixed(0)} %. Without its own currency, that is the price of adjusting.`,
          weight: 2,
        })
        break
      }
    }
  }

  // The exit.
  for (const y of euro) {
    const previous = outcome.years.find((p) => p.year === y.year - 1)
    for (const m of y.members) {
      const was = previous?.members.find((p) => p.id === m.id)
      if (m.exited && !(was?.exited ?? false)) {
        found.push({
          id: 'exit_cost',
          name: 'The cost of leaving',
          line: `${nameOf(m.id)} left in ${y.year}: its debt, still in euros, rose to ${Math.round(m.debt)} % of GDP when its new currency fell, and markets asked who was next.`,
          weight: 10,
        })
      }
    }
  }

  // Asymmetric shocks and transfers (Mundell, Kenen).
  let spreadU = { gap: 0, year: from, high: 'de' as HistoryMemberId, low: 'de' as HistoryMemberId }
  for (const y of euro) {
    const inside = y.members.filter((m) => m.inArea)
    if (inside.length < 2) continue
    const high = inside.reduce((a, b) => (b.unemployment > a.unemployment ? b : a))
    const low = inside.reduce((a, b) => (b.unemployment < a.unemployment ? b : a))
    if (high.unemployment - low.unemployment > spreadU.gap) {
      spreadU = { gap: high.unemployment - low.unemployment, year: y.year, high: high.id, low: low.id }
    }
  }
  if (spreadU.gap > 12) {
    const insured = built.federalBudget + built.unemploymentReinsurance > 0
    found.push({
      id: insured ? 'transfers' : 'asymmetric_shock',
      name: insured
        ? 'Transfers absorb what the rate cannot — Kenen'
        : 'Not the same shock — optimum currency areas (Mundell)',
      line: insured
        ? `${nameOf(spreadU.high)} and ${nameOf(spreadU.low)} were ${spreadU.gap.toFixed(0)} points apart in unemployment in ${spreadU.year}; your common budget pulled them closer than one rate could.`
        : `In ${spreadU.year}, unemployment was ${spreadU.gap.toFixed(0)} points higher in ${nameOf(spreadU.high)} than in ${nameOf(spreadU.low)}. One rate cannot serve both; labour does not move far enough, and no budget moves money between them.`,
      weight: spreadU.gap / 6,
    })
  }

  const once = new Set<LessonId>()
  return found
    .filter((lesson) => {
      if (alreadyNamed.has(lesson.id) || once.has(lesson.id)) return lesson.id === 'exit_cost'
      once.add(lesson.id)
      return true
    })
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 3)
    .map(({ id, name, line }) => ({ id, name, line }))
}

/** A member's average borrowing cost over Germany before the crash, 2003–07, in basis points (0 outside the currency). */
function boomSpread(outcome: HistoryOutcome, id: HistoryMemberId): number {
  const values = outcome.years.filter((y) => y.year >= 2003 && y.year <= 2007).flatMap((y) => y.members.filter((m) => m.id === id && m.inArea).map((m) => m.spread))
  return values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length
}
