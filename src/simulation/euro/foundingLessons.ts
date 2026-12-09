/**
 * The founding era's theories, named after they are lived (BRIEF phase 3 C,
 * "l'histoire : du plan Werner au rapport Delors, du SME à l'euro").
 *
 * Like `lessons.ts` for the euro years: a lesson appears only when its
 * mechanism fired in this run's 1950–1990, and its sentence quotes this run's
 * figures. The words are ours; the names are the published works the course
 * cites (docs/EURO.md, "Before the euro").
 *
 * Pure. No React, no network, no randomness.
 */

import { FOUNDING_MEMBERS, type FoundingId, type FoundingOutcome, type FoundingPolicy, type TradeLevel } from './founding.ts'

export type FoundingLessonId = 'quartet' | 'realignments' | 'barro_gordon' | 'credibility' | 'bruno_sachs' | 'pooled_bank' | 'triffin'

export interface FoundingLesson {
  readonly id: FoundingLessonId
  readonly name: string
  readonly line: string
}

const nameOf = (id: FoundingId): string => {
  const name = FOUNDING_MEMBERS.find((m) => m.id === id)?.name ?? id
  return name.charAt(0).toUpperCase() + name.slice(1)
}

const fixed = (p: FoundingPolicy): boolean => p.money === 'band' || p.money === 'anchored'

/** The lessons of 1950–1990, most telling first. */
export function foundingLessons(outcome: FoundingOutcome, lastYear = 1990): readonly FoundingLesson[] {
  const years = outcome.years.filter((y) => y.year <= lastYear)
  const found: Array<FoundingLesson & { weight: number }> = []

  // The incompatible quartet: fixed rates, free capital, national policies —
  // markets attack (Padoa-Schioppa). Under controls the same strain comes out
  // as forced realignments instead.
  const attacked = years.flatMap((y) => y.members.filter((m) => m.member && m.attacked).map((m) => ({ id: m.id, year: y.year, free: y.policy.capitalFree, fixed: fixed(y.policy) })))
  const underFree = attacked.filter((a) => a.free && a.fixed)
  if (underFree.length > 0) {
    const first = underFree[0]
    found.push({
      id: 'quartet',
      name: 'Four goals that cannot all hold (Padoa-Schioppa)',
      line: `In ${first.year}, with capital free and the band fixed, markets attacked ${nameOf(first.id)}. Fixed rates, free capital, free trade and national policies cannot all last together.`,
      weight: 4 + underFree.length,
    })
  } else {
    // Counted inside the EMS, where everyone was in the band (in the snake the
    // weak currencies mostly floated outside it).
    const realigned = attacked.filter((a) => a.fixed && years.find((y) => y.year === a.year)?.policy.money === 'anchored')
    if (realigned.length >= 2) {
      const counts = new Map<FoundingId, number>()
      for (const a of realigned) counts.set(a.id, (counts.get(a.id) ?? 0) + 1)
      const [id, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
      found.push({
        id: 'realignments',
        name: 'Fixed rates, free capital, your own policy: only two at once (Mundell)',
        line: `${nameOf(id)} had to devalue inside the band ${n === 1 ? 'once' : `${n} times`}. Capital controls bought time for national policies; they did not make the rates hold.`,
        weight: 2 + realigned.length / 2,
      })
    }
  }

  // Barro–Gordon: a floating currency with no credible bank, inflation runs.
  let worst = { id: 'it' as FoundingId, year: 0, inflation: 0 }
  for (const y of years.filter((year) => year.policy.money === 'float' && year.year >= 1973)) {
    for (const m of y.members) if (m.member && m.inflation > worst.inflation) worst = { id: m.id, year: y.year, inflation: m.inflation }
  }
  if (worst.inflation > 12) {
    found.push({
      id: 'barro_gordon',
      name: 'A central bank nobody believes cannot hold prices (Barro and Gordon)',
      line: `With no anchor, inflation in ${nameOf(worst.id)} reached ${worst.inflation.toFixed(0)} % in ${worst.year}. A central bank free to surprise is expected to, and prices run ahead of it.`,
      weight: 2 + worst.inflation / 10,
    })
  }

  // Giavazzi–Pagano: tied to the mark, a weak currency imports credibility.
  const anchored = years.filter((y) => y.policy.money === 'anchored')
  if (anchored.length >= 5) {
    const start = anchored[0]
    const end = anchored[anchored.length - 1]
    let best = { id: 'it' as FoundingId, from: 0, to: 0 }
    for (const m of start.members) {
      const later = end.members.find((o) => o.id === m.id)
      if (!m.member || later === undefined || !later.member || m.id === 'de') continue
      if (m.inflation - later.inflation > best.from - best.to) best = { id: m.id, from: m.inflation, to: later.inflation }
    }
    if (best.from - best.to > 4) {
      found.push({
        id: 'credibility',
        name: 'Borrowing a strict central bank’s word (Giavazzi and Pagano)',
        line: `Tied to the mark, ${nameOf(best.id)}’s inflation fell from ${best.from.toFixed(0)} % in ${start.year} to ${best.to.toFixed(0)} % in ${end.year}: it borrowed the Bundesbank’s credibility.`,
        weight: 2.5 + (best.from - best.to) / 5,
      })
    }
  }

  // Werner's money with a pooled bank: the anchor imports the others' inflation.
  const pooled = years.filter((y) => y.policy.money === 'single' && y.policy.independent !== true)
  const de = pooled.map((y) => y.members.find((m) => m.id === 'de')?.inflation ?? 0)
  const peakDe = Math.max(0, ...de)
  if (pooled.length > 0 && peakDe > 5) {
    found.push({
      id: 'pooled_bank',
      name: 'Credibility cannot be pooled (Barro and Gordon; Werner)',
      line: `One money with a bank answerable to every government: Germany’s inflation rose to ${peakDe.toFixed(0)} %. The union took the average credibility, not the best.`,
      weight: 5,
    })
  }

  // Bruno–Sachs: wages kept up with oil, and the jobs went.
  const at = (year: number) => years.find((y) => y.year === year)
  const before = at(1973)
  const after = at(1985)
  if (before !== undefined && after !== undefined) {
    let rise = { id: 'fr' as FoundingId, from: 0, to: 0 }
    for (const m of after.members) {
      const was = before.members.find((o) => o.id === m.id)
      if (was === undefined || !m.member) continue
      if (m.unemployment - was.unemployment > rise.to - rise.from) rise = { id: m.id, from: was.unemployment, to: m.unemployment }
    }
    if (rise.to - rise.from > 3) {
      found.push({
        id: 'bruno_sachs',
        name: 'When oil rises, wages that chase prices cost jobs (Bruno and Sachs)',
        line: `Unemployment in ${nameOf(rise.id)} rose from ${rise.from.toFixed(0)} % in 1973 to ${rise.to.toFixed(0)} % in 1985: wages kept pace with oil prices, and the jobs went — and stayed gone.`,
        weight: 1.5 + (rise.to - rise.from) / 5,
      })
    }
  }

  // Triffin: Bretton Woods exported the dollar's inflation, until 1971. Read
  // on Germany, the anchor, which imported it while it kept the parity.
  const de65 = at(1965)?.members.find((m) => m.id === 'de')?.inflation
  const de71 = at(1971)?.members.find((m) => m.id === 'de')?.inflation
  if (de65 !== undefined && de71 !== undefined && de71 - de65 > 1) {
    found.push({
      id: 'triffin',
      name: 'The dollar system could not last (Triffin)',
      line: `Germany's inflation rose from ${de65.toFixed(0)} % in 1965 to ${de71.toFixed(0)} % in 1971, imported with the dollars it had to buy. The world needed ever more dollars, and the more there were, the less their gold could be believed; in 1971 it ended.`,
      weight: 1.5 + (de71 - de65) / 2,
    })
  }

  return found.sort((a, b) => b.weight - a.weight).map(({ id, name, line }) => ({ id, name, line }))
}

/** What a market adds to output, % of GDP, under which the recap says it barely paid. */
const BARELY = 2

const signed = (x: number): string => (Math.round(x) < 0 ? `−${Math.abs(Math.round(x))}` : `+${Math.round(x)}`)

/**
 * The founding era's trade theory, told by this run's own market: `mine` and
 * `past` are what the player's market and history's add to output by 1990,
 * GDP-weighted %, net of the farm policy's waste (`integrationGain` on
 * screen). The Viner line used to end "In Europe it did, by far" on every
 * road with a customs union, right after "your market was −4 %" (QUESTIONS #55).
 */
export function tradeTheory(trade: TradeLevel, mine: number, past: number): { readonly id: 'viner' | 'balassa'; readonly name: string; readonly line: string } {
  if (trade >= 3) {
    const rule = 'A customs union pays when the trade it creates among its members outweighs the trade it diverts from cheaper outsiders.'
    const against = `against history’s ${signed(past)} %`
    const yours =
      mine >= BARELY
        ? `In your Europe it did: by 1990 the market adds ${mine.toFixed(0)} % to output.`
        : mine >= 0
          ? `In your Europe it barely did: by 1990 the market adds ${mine.toFixed(0)} %, ${against}.`
          : `In your Europe it did not: by 1990 the market stands at ${signed(mine)} % of output, ${against}.`
    return { id: 'viner', name: 'A union adds trade inside and diverts some from outside (Viner)', line: `${rule} ${yours}` }
  }
  return {
    id: 'balassa',
    name: 'Integration, one step at a time (Balassa)',
    line: 'Without a customs union, Europe stays on the lowest rungs: each market keeps its barriers, and the gains of scale and competition (Krugman) stay small.',
  }
}
