import { VOLATILITY, type Institution, type ObservationSet, type SeriesId } from '../../simulation/index.ts'
import { fmt } from '../../components/instrument/parts.tsx'

/**
 * The markets that answer the same day, in plain names, with the size of a
 * move a newcomer would call "a move" — so the ranking compares a yield and
 * a share index on one footing. Equities are compared in per cent.
 */
const MARKETS: readonly {
  readonly id: SeriesId
  readonly name: (institution: Institution, change: number) => string
  readonly unit: number
  readonly kind: 'pt' | 'pct' | 'stress' | 'currency'
}[] = [
  { id: 'long_rate', name: () => '10-year yield', unit: 0.1, kind: 'pt' },
  { id: 'equity_index', name: () => 'Shares', unit: 1, kind: 'pct' },
  // A volatility index has no unit a newcomer can read ("Market jitters
  // +2.9", judges, winter 2026; "+2.9 pts" still meant little without
  // knowing what calm is): the word carries the meaning, the change stays
  // exact in the index's own points, and the reference line under it gives
  // the level now against the level the model calls calm (`VOLATILITY.base`).
  { id: 'market_volatility', name: (_, change) => (change > 0 ? 'Markets more nervous' : 'Markets calmer'), unit: 1, kind: 'stress' },
  // A trade-weighted index ("The euro +0.6") is read as a per cent change
  // of the currency's value against its trading partners.
  {
    id: 'exchange_rate',
    name: (institution, change) => `${institution === 'ecb' ? 'The euro' : 'The dollar'} ${change > 0 ? 'stronger' : 'weaker'}`,
    unit: 0.5,
    kind: 'currency',
  },
  { id: 'credit_spread', name: () => 'Company borrowing costs', unit: 0.05, kind: 'pt' },
  { id: 'market_expected_rate', name: () => 'Rates markets expect', unit: 0.1, kind: 'pt' },
  { id: 'inflation_expectations_1y', name: () => 'Inflation people expect', unit: 0.05, kind: 'pt' },
]

/**
 * What the market path's move on the day is (QUESTIONS #70): the change from
 * the last meeting's reading to the day of the decision, which is the part of
 * the decision markets had not priced. A hike with the path falling is a
 * smaller hike than priced, not markets defying it ("now 7.5, not 7.2: your
 * +50" beside "↘ −0.30 pt", tester round 9).
 */
export function marketDayWords(change: number, decided: number | null): string {
  if (decided === null || Math.abs(change) < 0.005) return 'on the day'
  if (Math.abs(decided) < 0.005) return change > 0 ? 'on the day: they had priced a cut' : 'on the day: they had priced a rise'
  if (Math.sign(change) === Math.sign(decided)) return decided > 0 ? 'on the day: a bigger rise than priced' : 'on the day: a bigger cut than priced'
  return decided > 0 ? 'on the day: a smaller rise than priced' : 'on the day: a smaller cut than priced'
}

export interface MarketMove {
  readonly id: SeriesId
  readonly name: string
  readonly change: number
  readonly text: string
  /** What the figure is measured against, in a few words, when it is not obvious. */
  readonly reference: string | null
}

/** The two biggest same-day moves, biggest first. Nothing that did not move. */
export function biggestMoves(before: ObservationSet, onTheDay: ObservationSet, institution: Institution, count = 2): readonly MarketMove[] {
  // The rate decided, read off the two sets: what a market move on the day is said against (QUESTIONS #70).
  const rateThen = before.indicators.policy_rate?.value ?? null
  const rateNow = onTheDay.indicators.policy_rate?.value ?? null
  const decided = rateThen === null || rateNow === null ? null : rateNow - rateThen
  const moves: (MarketMove & { readonly size: number })[] = []
  for (const market of MARKETS) {
    const then = before.indicators[market.id]?.value ?? null
    const now = onTheDay.indicators[market.id]?.value ?? null
    if (then === null || now === null) continue
    const raw = now - then
    const relative = market.kind === 'pct' || market.kind === 'currency'
    const change = relative ? (then === 0 ? 0 : (raw / then) * 100) : raw
    const text =
      market.kind === 'pt'
        ? `${fmt(change, { decimals: 2, sign: true })} pt`
        : market.kind === 'stress'
          ? // Both ends, not "+4.5 pts": the change is from the reading the
            // committee voted on, and printed alone it read as a rise beside
            // a level lower than the one the player remembered (round 5:
            // "+4.5 pts" while the level went 54.4 to 50.4 between screens).
            `${fmt(then)} → ${fmt(now)}`
          : `${fmt(change, { sign: true })} %`
    // Rounded to nothing is not a move.
    if (/^[+−-]?[0.]+( pts?| %)?$/.test(text)) continue
    if (market.kind === 'stress' && fmt(then) === fmt(now)) continue
    const reference =
      market.kind === 'stress'
        ? // The cause (QUESTIONS #73): the only same-day push on nerves is the
          // size of the surprise (`applyPolicyPackage`, `policySurprise`), so
          // "Markets more nervous" after every hold priced as a rise read as
          // noise (tester round 10). Said once, with where calm is.
          change > 0
          ? `a decision they had not priced unsettles them; calm is ${VOLATILITY.base}`
          : `on the day, against ${VOLATILITY.base} when calm`
        : market.kind === 'currency'
          ? 'against its trading partners'
          : market.id === 'market_expected_rate'
            ? marketDayWords(change, decided)
            : null
    moves.push({ id: market.id, name: market.name(institution, change), change, text, reference, size: Math.abs(change) / market.unit })
  }
  return moves
    .sort((a, b) => b.size - a.size)
    .slice(0, count)
    .map(({ id, name, change, text, reference }) => ({ id, name, change, text, reference }))
}
