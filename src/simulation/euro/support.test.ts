// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { LAUNCH_ARCHITECTURE as L, type Architecture } from './architecture.ts'
import { runHistory } from './history.ts'
import { PROPOSAL_ROADS } from './roads.ts'
import { HISTORICAL_CHOICES } from './strategies.ts'
import {
  BEFORE_MAASTRICHT,
  NO_CRISIS,
  POLITIES,
  SUPPORT,
  applyExits,
  baseSupport,
  canOptOut,
  crisisWindow,
  enlargementCost,
  exitVotes,
  initialPolity,
  isConstitutional,
  isTreaty,
  liveYear,
  playRoad,
  ratificationOdds,
  ratify,
  reformCost,
  roadVerdict,
  signMove,
  type CrisisWindow,
  type PolityId,
  type PolityState,
} from './support.ts'

const MAASTRICHT: Architecture = { ...BEFORE_MAASTRICHT, nationalCurrency: 0, structuralFunds: 1 }
const union1999 = (): PolityState => initialPolity(1999)
const cost = (state: PolityState, id: PolityId, from: Architecture, to: Architecture, window: CrisisWindow = NO_CRISIS) =>
  reformCost(state, id, from, to, { window, size: state.members.length })

const SEEDS = Array.from({ length: 40 }, (_, i) => `support-${i}`)
const mean = (values: readonly number[]) => values.reduce((s, v) => s + v, 0) / values.length

describe('the support gauge is computed, never written by hand', () => {
  it('starts where each temperament puts it, and stays there when nothing happens', () => {
    const state = initialPolity(1991)
    for (const id of state.members) expect(state.support[id]).toBe(baseSupport(id))
    let calm = state
    for (let i = 0; i < 10; i += 1) calm = liveYear(calm, BEFORE_MAASTRICHT, null)
    for (const id of state.members) expect(calm.support[id]).toBeCloseTo(baseSupport(id), 6)
  })

  it('the sovereigntists start lowest and the federalists highest (part 4)', () => {
    const state = initialPolity(1991)
    const order = [...state.members].sort((a, b) => (state.support[a] ?? 0) - (state.support[b] ?? 0))
    expect(order.slice(0, 2).sort()).toEqual(['dk', 'uk'])
    expect(order.slice(-2).sort()).toEqual(['be', 'it'])
  })

  it('the United Kingdom is in the union from 1973 and never in the euro by itself', () => {
    expect(initialPolity(1972).members).not.toContain('uk')
    expect(initialPolity(1973).members).toContain('uk')
    expect(POLITIES.find((p) => p.id === 'uk')?.economy).toBeNull()
  })
})

describe('every reform costs support, most where a country gives up most or pays', () => {
  it('the euro costs the United Kingdom and Denmark more than Belgium and Italy', () => {
    const state = initialPolity(1991)
    const euro = (id: PolityId) => cost(state, id, BEFORE_MAASTRICHT, MAASTRICHT)
    for (const sovereigntist of ['uk', 'dk'] as const) {
      for (const federalist of ['be', 'it'] as const) expect(euro(sovereigntist)).toBeGreaterThan(euro(federalist))
    }
  })

  it('a federal budget costs the payers and pays the receivers', () => {
    const state = union1999()
    const budget = { ...L, federalBudget: 1 }
    expect(cost(state, 'de', L, budget)).toBeGreaterThan(cost(state, 'gr', L, budget))
    expect(cost(state, 'gr', L, budget)).toBeLessThan(cost(state, 'de', L, budget) / 2)
  })

  it('rules are the payers’ guarantee and the debtors’ constraint', () => {
    const state = union1999()
    const rules = { ...L, fiscalRules: 2 }
    expect(cost(state, 'gr', L, rules)).toBeGreaterThan(cost(state, 'de', L, rules))
  })

  it('a country that opted out of the euro pays nothing for the euro area’s own reforms', () => {
    const state: PolityState = { ...union1999(), optOuts: [{ polity: 'uk', lever: 'nationalCurrency' }] }
    expect(cost(state, 'uk', L, { ...L, bankingUnion: 2 })).toBe(0)
    // ...but the union's own levers reach it.
    expect(cost(state, 'uk', L, { ...L, mobility: 1 })).toBeGreaterThan(0)
  })

  it('a political union asks less once much has been built together (Monnet, Haas)', () => {
    const state = union1999()
    const early = cost(state, 'fr', BEFORE_MAASTRICHT, { ...BEFORE_MAASTRICHT, politicalUnion: 1 })
    const built = { ...L, bankingUnion: 2, lastResort: 1, mobility: 2 }
    const late = cost(state, 'fr', built, { ...built, politicalUnion: 1 })
    expect(late).toBeLessThan(early)
  })

  it('an enlargement costs the incumbents, the payers and the sovereigntists most', () => {
    const state = initialPolity(2003)
    expect(enlargementCost(state, 'nl', 'east')).toBeGreaterThan(enlargementCost(state, 'be', 'east'))
    expect(enlargementCost(state, 'uk', 'east')).toBeGreaterThan(enlargementCost(state, 'it', 'east'))
  })
})

describe('the larger and more varied the union, the harder unanimity (Alesina and Spolaore)', () => {
  it('the same treaty is likelier to pass at twelve than at fifteen', () => {
    const passes = (state: PolityState) =>
      ratificationOdds(state, L, { ...L, federalBudget: 1 }, NO_CRISIS).reduce((p, o) => p * o.odds, 1)
    const twelve = initialPolity(1994)
    const fifteen = initialPolity(1995)
    expect(twelve.members.length).toBeLessThan(fifteen.members.length)
    expect(passes(twelve)).toBeGreaterThan(passes(fifteen))
  })

  it('majority voting lets an ordinary law past a blocker — at a price in sovereignty', () => {
    const state: PolityState = { ...union1999(), support: { ...union1999().support, at: 30 } }
    const law = { ...L, mobility: 1 }
    expect(isTreaty(L, law)).toBe(false)
    expect(ratify(state, L, law, NO_CRISIS, 's').passed).toBe(false)
    expect(ratify({ ...state, qualifiedMajority: true }, L, law, NO_CRISIS, 's').passed).toBe(true)
    // Adopting it is a constitutional treaty, and costs everyone.
    expect(isConstitutional(L, L, true)).toBe(true)
    for (const id of state.members) expect(reformCost(state, id, L, L, { window: NO_CRISIS, size: 12 }, true)).toBeGreaterThan(0)
  })

  it('a government does not block what costs it nothing, however sour its people', () => {
    const state: PolityState = { ...union1999(), support: { ...union1999().support, gr: 5 } }
    const funds = { ...L, structuralFunds: 2 }
    expect(cost(state, 'gr', L, funds)).toBeLessThan(0)
    expect(ratify(state, L, funds, NO_CRISIS, 's').votes.find((v) => v.polity === 'gr')?.yes).toBe(true)
  })
})

describe('crises open windows, and a blamed crisis keeps the purse shut', () => {
  const fate: CrisisWindow = { kinds: ['recession'], blamed: false }
  const blamed: CrisisWindow = { kinds: ['sovereign', 'banking'], blamed: true }

  it('a reform answering the crisis just lived costs less (failing forward)', () => {
    const state = union1999()
    const backstop = { ...L, lastResort: 1 }
    expect(cost(state, 'fr', L, backstop, { kinds: ['sovereign'], blamed: false })).toBeLessThan(cost(state, 'fr', L, backstop))
  })

  it('common debt costs the payers far more in 2010 than in 2020 (QUESTIONS #42)', () => {
    const state = union1999()
    const debt = { ...L, commonDebt: 1 }
    for (const payer of ['de', 'nl', 'at', 'fi'] as const) {
      expect(cost(state, payer, L, debt, blamed)).toBeGreaterThan(2 * cost(state, payer, L, debt, fate))
    }
  })

  it('the model reads 2010 as blamed and 2020 as fate, on the Europe that was built', () => {
    const outcome = runHistory(HISTORICAL_CHOICES)
    expect(crisisWindow(outcome, 2010).blamed).toBe(true)
    expect(crisisWindow(outcome, 2012).kinds).toContain('sovereign')
    expect(crisisWindow(outcome, 2020)).toMatchObject({ blamed: false })
    expect(crisisWindow(outcome, 2020).kinds).toContain('recession')
    expect(crisisWindow(outcome, 1993).kinds).toEqual(['currency'])
    expect(crisisWindow(outcome, 1992).kinds).toEqual([])
  })

  it('a crisis your Europe did not live opens no window', () => {
    // A federation's states borrow like American states: no sovereign panic.
    const federal = runHistory({ refused: [], timeline: [{ from: 1999, architecture: { ...L, politicalUnion: 1 } }] })
    expect(crisisWindow(federal, 2012).kinds).not.toContain('sovereign')
    // Without the euro, Greece's trouble is a currency crisis.
    const national = runHistory({ refused: [], timeline: [{ from: 1999, architecture: { ...L, nationalCurrency: 1 } }] })
    expect(crisisWindow(national, 2012).kinds).not.toContain('sovereign')
  })
})

describe('ratification, country by country, and what to do with a no', () => {
  it('only constitutional treaties go to the peoples; the 2020 fund went through parliaments', () => {
    const state = union1999()
    const fund = { ...L, commonDebt: 1, unemploymentReinsurance: 1 }
    expect(isTreaty(L, fund)).toBe(true)
    expect(ratificationOdds(state, L, fund, NO_CRISIS).every((o) => o.method === 'parliament')).toBe(true)
    const maastricht = ratificationOdds(initialPolity(1992), BEFORE_MAASTRICHT, MAASTRICHT, NO_CRISIS)
    expect(maastricht.find((o) => o.polity === 'dk')?.method).toBe('referendum')
    expect(maastricht.find((o) => o.polity === 'de')?.method).toBe('parliament')
  })

  it('Denmark’s 1992 vote on Maastricht is close; Germany’s parliament is not', () => {
    const odds = ratificationOdds(initialPolity(1992), BEFORE_MAASTRICHT, MAASTRICHT, { kinds: ['currency'], blamed: false })
    const dk = odds.find((o) => o.polity === 'dk')?.odds ?? 0
    expect(dk).toBeGreaterThan(0.2)
    expect(dk).toBeLessThan(0.65)
    expect(odds.find((o) => o.polity === 'de')?.odds).toBeGreaterThan(0.95)
  })

  it('an opt-out lets the treaty pass without the small country that blocks; a big one sinks it', () => {
    const state = initialPolity(1992)
    expect(canOptOut(state, 'dk')).toBe(true)
    expect(canOptOut(state, 'fr')).toBe(false)
    const result = { ...ratify(state, BEFORE_MAASTRICHT, MAASTRICHT, NO_CRISIS, 'x'), passed: true }
    const signed = signMove(state, BEFORE_MAASTRICHT, MAASTRICHT, NO_CRISIS, result, ['dk'])
    expect(signed.optOuts).toContainEqual({ polity: 'dk', lever: 'nationalCurrency' })
    expect(signed.support.dk).toBe(state.support.dk)
    expect(signed.support.fr).toBeLessThan(state.support.fr ?? 0)
  })

  it('a second vote with guarantees costs the blocker less (Ireland, 2002 and 2009)', () => {
    const state = union1999()
    const to = { ...L, federalBudget: 1 }
    const first = reformCost(state, 'ie', L, to, { window: NO_CRISIS, size: 12 })
    const second = reformCost(state, 'ie', L, to, { window: NO_CRISIS, size: 12, guaranteed: true })
    expect(Math.abs(second)).toBeLessThan(Math.abs(first))
  })

  it('the draws are seeded: one seed, one result', () => {
    const a = playRoad(PROPOSAL_ROADS.history!.proposals, 'same')
    const b = playRoad(PROPOSAL_ROADS.history!.proposals, 'same')
    expect(a.ratifications.map((r) => r.passed)).toEqual(b.ratifications.map((r) => r.passed))
    expect(a.support).toEqual(b.support)
  })
})

describe('results, austerity and exit', () => {
  it('support follows results (Scharpf): a slump year costs, a recovery pays', () => {
    const outcome = runHistory(HISTORICAL_CHOICES)
    const state = union1999()
    const year = (y: number) => ({ year: outcome.years.find((a) => a.year === y)!, previous: outcome.years.find((a) => a.year === y - 1) })
    const slump = liveYear({ ...state, year: 2009 }, L, year(2009))
    const recovery = liveYear({ ...state, year: 2021 }, L, year(2021))
    expect(slump.support.de ?? 0).toBeLessThan(recovery.support.de ?? 0)
  })

  it('a programme’s imposed austerity costs Greece its support on history’s road', () => {
    const history = mean(SEEDS.slice(0, 10).map((seed) => playRoad(PROPOSAL_ROADS.history!.proposals, seed).support.find((s) => s.year === 2014)?.support.gr ?? 0))
    const noEuro = mean(SEEDS.slice(0, 10).map((seed) => playRoad(PROPOSAL_ROADS.noEuro!.proposals, seed).support.find((s) => s.year === 2014)?.support.gr ?? 0))
    expect(history).toBeLessThan(noEuro - 10)
  })

  it('a collapse brings an exit referendum; the euro locks the door harder; once in a generation', () => {
    const base = union1999()
    const low: PolityState = { ...base, year: 2016, support: { ...base.support, uk: 25, gr: 25 }, lowYears: { uk: 2, gr: 2 } }
    const votes = exitVotes(low, 'seed', ['gr'])
    const uk = votes.find((v) => v.polity === 'uk')
    const gr = votes.find((v) => v.polity === 'gr')
    expect(uk?.odds ?? 0).toBeGreaterThan(gr?.odds ?? 1)
    const after = applyExits(low, votes.map((v) => ({ ...v, leaves: false })))
    expect(exitVotes({ ...after, year: 2018, lowYears: { uk: 2, gr: 2 } }, 'seed', ['gr'])).toEqual([])
    expect(SUPPORT.exitInterval).toBeGreaterThanOrEqual(10)
  })

  it('history’s Europe holds together: Greece stays in the great majority of seeds', () => {
    const left = SEEDS.filter((seed) => playRoad(PROPOSAL_ROADS.history!.proposals, seed).final.left.includes('gr')).length
    expect(left / SEEDS.length).toBeLessThan(0.3)
  })
})

describe('the roads with their political price (part 6)', () => {
  const score = (name: string) => mean(SEEDS.map((seed) => roadVerdict(playRoad(PROPOSAL_ROADS[name]!.proposals, seed))))

  it('a federation proposed in 1999 almost never passes its ratifications', () => {
    const passed = SEEDS.filter((seed) =>
      playRoad(PROPOSAL_ROADS.federation!.proposals, seed).ratifications.some((r) => r.year === 1999 && r.passed),
    ).length
    expect(passed / SEEDS.length).toBeLessThan(0.15)
  })

  it('the federation is no longer the cheapest road: its political price is paid', () => {
    expect(score('federation')).toBeGreaterThan(score('mastermind') + 10)
  })

  it('the mastermind still beats history clearly, with the support it needs', () => {
    expect(score('mastermind')).toBeLessThan(score('history') - 10)
  })

  it('no euro beats the money without shock absorbers', () => {
    expect(score('noEuro')).toBeLessThan(score('bareEuro'))
  })
})
