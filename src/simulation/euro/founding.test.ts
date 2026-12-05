import { describe, expect, it } from 'vitest'
import {
  HISTORICAL_FOUNDING,
  NO_UNION,
  averageGrowth,
  foundingVerdict,
  memberAt,
  runFounding,
  type FoundingChoices,
  type FoundingPolicy,
} from './founding.ts'

const H = HISTORICAL_FOUNDING
const record = runFounding()
const at = (id: Parameters<typeof memberAt>[1], year: number) => memberAt(record, id, year)!

function withMoney(money: FoundingPolicy['money'], independent: boolean): FoundingChoices {
  return {
    joins: H.joins,
    timeline: [
      ...H.timeline.filter((s) => s.year < 1972),
      { year: 1972, policy: { trade: 3, cap: 2, money, capitalFree: false, cohesion: 0, independent } },
      { year: 1990, policy: { trade: 3, cap: 2, money, capitalFree: true, cohesion: 2, independent } },
      { year: 1993, policy: { trade: 4, cap: 2, money, capitalFree: true, cohesion: 2, independent } },
    ],
  }
}

describe('the union that was built reproduces the record’s order of magnitude', () => {
  it('the post-war boom, then its end in 1973 (Maddison: growth per head)', () => {
    expect(averageGrowth(record, 'de', 1950, 1973)).toBeGreaterThan(4)
    expect(averageGrowth(record, 'it', 1950, 1973)).toBeGreaterThan(4)
    expect(averageGrowth(record, 'uk', 1950, 1973)).toBeLessThan(3) // the laggard of the boom
    for (const id of ['de', 'fr', 'it', 'uk'] as const) {
      expect(averageGrowth(record, id, 1974, 1992)).toBeLessThan(averageGrowth(record, id, 1950, 1973) - 1)
    }
  })

  it('the oil shocks: double-digit inflation where wages follow prices, not in Germany', () => {
    expect(at('it', 1975).inflation).toBeGreaterThan(15)
    expect(at('uk', 1975).inflation).toBeGreaterThan(10)
    expect(at('de', 1975).inflation).toBeLessThan(7)
    expect(at('it', 1980).inflation).toBeGreaterThan(12)
  })

  it('the EMS brings French and Italian inflation down to near Germany’s by 1990 (Giavazzi-Pagano)', () => {
    expect(at('fr', 1990).inflation).toBeLessThan(4)
    expect(at('it', 1990).inflation).toBeLessThan(6)
    // Greece, outside the EMS, does not converge.
    expect(at('gr', 1990).inflation).toBeGreaterThan(10)
  })

  it('European unemployment: low in the 1960s, high and lasting after the shocks (hysteresis)', () => {
    expect(at('de', 1960).unemployment).toBeLessThan(3)
    expect(at('fr', 1960).unemployment).toBeLessThan(3)
    expect(at('it', 1985).unemployment).toBeGreaterThan(8)
    expect(at('es', 1993).unemployment).toBeGreaterThan(12)
  })

  it('1992-93: with capital free, the band is attacked (the incompatible quartet)', () => {
    const attacked = record.years.filter((y) => y.year >= 1990 && y.year <= 1993).flatMap((y) => y.members.filter((m) => m.attacked).map((m) => m.id))
    expect(attacked).toContain('es')
    expect(record.attacks).toBeGreaterThan(0)
  })
})

describe('what the course predicts (part 6)', () => {
  const score = (c: FoundingChoices) => foundingVerdict(runFounding(c))

  it('each rung of the trade ladder pays: nothing < a free-trade area < a customs union (Viner, Balassa)', () => {
    const nothing = score({ timeline: [], joins: {} })
    const fta = score({ timeline: [{ year: 1960, policy: { ...NO_UNION, trade: 2 } }], joins: H.joins })
    const customs = score({ timeline: [{ year: 1958, policy: { ...NO_UNION, trade: 3 } }], joins: H.joins })
    expect(fta).toBeLessThan(nothing)
    expect(customs).toBeLessThan(fta)
  })

  it('an outsider loses from the trade diverted from it', () => {
    const out = runFounding({ ...H, joins: { ...H.joins, uk: undefined } })
    expect(memberAt(out, 'uk', 1990)!.tradeGain).toBeLessThan(0)
    expect(memberAt(record, 'uk', 1990)!.tradeGain).toBeGreaterThan(0)
  })

  it('income aids waste less than guaranteed prices (the 1992 reform)', () => {
    const aids = { ...H, timeline: H.timeline.map((s) => ({ ...s, policy: { ...s.policy, cap: s.policy.cap === 2 ? (1 as const) : s.policy.cap } })) }
    expect(score(aids)).toBeLessThan(score(H))
  })

  it('a single market with capital freed in 1979 brings the attacks forward', () => {
    const early = runFounding({ ...H, timeline: [...H.timeline.filter((s) => s.year < 1979), { year: 1979, policy: { trade: 4, cap: 2, money: 'anchored', capitalFree: true, cohesion: 1 } }] })
    expect(early.attacks).toBeGreaterThan(record.attacks * 2)
  })

  it('Werner without an independent bank: Germany imports inflation, and the union does worse than history', () => {
    const pooled = runFounding(withMoney('single', false))
    expect(memberAt(pooled, 'de', 1980)!.inflation).toBeGreaterThan(at('de', 1980).inflation + 2)
    expect(foundingVerdict(pooled)).toBeGreaterThan(foundingVerdict(record))
  })

  it('a single currency cannot devalue away Italy’s wage spiral: lost competitiveness, more unemployment', () => {
    const one = runFounding(withMoney('single', true))
    expect(memberAt(one, 'it', 1985)!.unemployment).toBeGreaterThan(at('it', 1985).unemployment)
  })

  it('is deterministic', () => {
    expect(runFounding()).toEqual(record)
  })
})

describe('the single market without a competition policy (Cecchini)', () => {
  it('keeps its national champions and loses the competition share of its gain, not the rest', () => {
    const unpoliced: FoundingChoices = { ...H, timeline: H.timeline.map((s) => ({ ...s, policy: { ...s.policy, competition: false } })) }
    const gain = (o: ReturnType<typeof runFounding>) => memberAt(o, 'fr', 1998)!.tradeGain
    const policed = gain(record)
    const without = gain(runFounding(unpoliced))
    expect(without).toBeLessThan(policed)
    // Only the single market's competition share goes: the customs union's gain stays.
    expect(without).toBeGreaterThan(policed - 5 * 0.3 - 0.01)
  })
})
