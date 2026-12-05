// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { CALM_SHOCKS, HISTORICAL_SHOCKS, runHistory, type HistoryOutcome } from './history.ts'
import { HISTORICAL_CHOICES, REFERENCE_STRATEGIES, verdict } from './strategies.ts'
import { LEVERS, LEVER_MAX, NO_ARCHITECTURE } from './architecture.ts'
import type { HistoryChoices } from './history.ts'

const peak = (outcome: HistoryOutcome, id: string, read: (m: HistoryOutcome['years'][number]['members'][number]) => number) =>
  Math.max(...outcome.years.map((y) => read(y.members.find((m) => m.id === id) ?? y.members[0])))

/**
 * What actually happened, held loosely (docs/EURO.md, "What actually
 * happened"): an annual model of seven members is held to orders of
 * magnitude, not to the decimal.
 */
describe('the history model, on the architecture that was built', () => {
  const history = runHistory(HISTORICAL_CHOICES)

  it('keeps every member in (nobody left, 1999-2024)', () => {
    expect(history.exits).toEqual([])
    expect(history.broken).toBe(false)
  })

  it('puts Spain and Greece near their real unemployment peaks (26.1 %, 27.5 %)', () => {
    expect(peak(history, 'es', (m) => m.unemployment)).toBeGreaterThan(20)
    expect(peak(history, 'es', (m) => m.unemployment)).toBeLessThan(28)
    expect(peak(history, 'gr', (m) => m.unemployment)).toBeGreaterThan(18)
    expect(peak(history, 'gr', (m) => m.unemployment)).toBeLessThan(31)
    expect(peak(history, 'de', (m) => m.unemployment)).toBeLessThan(12)
  })

  it('puts the spreads in the right order of magnitude (2012 annual averages)', () => {
    expect(peak(history, 'it', (m) => m.spread)).toBeGreaterThan(200)
    expect(peak(history, 'it', (m) => m.spread)).toBeLessThan(500)
    expect(peak(history, 'es', (m) => m.spread)).toBeGreaterThan(300)
    expect(peak(history, 'es', (m) => m.spread)).toBeLessThan(600)
    expect(peak(history, 'gr', (m) => m.spread)).toBeGreaterThan(600)
    expect(peak(history, 'de', (m) => m.spread)).toBeLessThan(150)
  })

  it('has the spreads vanish before 2008 and the rate hit the floor after', () => {
    const y2005 = history.years.find((y) => y.year === 2005)
    expect(Math.max(...(y2005?.members.map((m) => m.spread) ?? [999]))).toBeLessThan(80)
    expect(history.years.find((y) => y.year === 2009)?.rate).toBe(0)
  })
})

describe('strategic depth (BRIEF phase 3 B): the three figures', () => {
  const run = (choices: HistoryChoices) => runHistory(choices)
  const expert = run(REFERENCE_STRATEGIES.expert)
  const naive = run(REFERENCE_STRATEGIES.naive)
  const bad = run(REFERENCE_STRATEGIES.bad)

  it('the expert crosses 2010 with nobody leaving and Spain far below its real peak', () => {
    expect(expert.exits).toEqual([])
    expect(peak(expert, 'es', (m) => m.unemployment)).toBeLessThan(20)
  })

  it('the naive and the bad strategies break the union', () => {
    expect(naive.broken).toBe(true)
    expect(bad.broken).toBe(true)
    expect(naive.exits.length).toBeGreaterThan(0)
  })

  it('the gap is enormous, not 0.93 against 0.96', () => {
    expect(naive.peakUnemployment.value - expert.peakUnemployment.value).toBeGreaterThan(10)
    expect(verdict(naive, REFERENCE_STRATEGIES.naive)).toBeGreaterThan(
      3 * verdict(expert, REFERENCE_STRATEGIES.expert),
    )
    expect(bad.peakUnemployment.value).toBeGreaterThan(naive.peakUnemployment.value)
  })

  it('the expert beats what actually happened', () => {
    expect(verdict(expert, REFERENCE_STRATEGIES.expert)).toBeLessThan(
      verdict(runHistory(HISTORICAL_CHOICES), HISTORICAL_CHOICES),
    )
  })

  it('admitting an unprepared member is paid for later', () => {
    const refused = { ...REFERENCE_STRATEGIES.naive, refused: ['gr' as const] }
    expect(runHistory(refused, CALM_SHOCKS).exits).toEqual([])
    expect(runHistory(REFERENCE_STRATEGIES.naive, CALM_SHOCKS).exits).toContain('gr')
  })
})

describe('neutrality (BRIEF phase 3 E): all-federal is never trivially optimal', () => {
  const everything: HistoryChoices = {
    refused: [],
    timeline: [{ from: 1999, architecture: Object.fromEntries(LEVERS.map((l) => [l, LEVER_MAX[l]])) as never }],
  }

  it('everything at maximum loses the calm decade to a lighter build', () => {
    const light = { ...REFERENCE_STRATEGIES.expert, refused: ['gr' as const] }
    expect(verdict(runHistory(everything, CALM_SHOCKS), everything)).toBeGreaterThan(
      verdict(runHistory(light, CALM_SHOCKS), light),
    )
  })

  it('moral hazard is real: insurance raises structural unemployment where rules are weak', () => {
    const insured: HistoryChoices = {
      refused: ['gr'],
      timeline: [{ from: 1999, architecture: { ...NO_ARCHITECTURE, commonDebt: 2, federalBudget: 3, lastResort: 2 } }],
    }
    const bare: HistoryChoices = { refused: ['gr'], timeline: [{ from: 1999, architecture: NO_ARCHITECTURE }] }
    expect(runHistory(insured, CALM_SHOCKS).excessUnemployment).toBeGreaterThan(
      runHistory(bare, CALM_SHOCKS).excessUnemployment,
    )
  })

  it('is deterministic', () => {
    expect(runHistory(HISTORICAL_CHOICES, HISTORICAL_SHOCKS)).toEqual(runHistory(HISTORICAL_CHOICES, HISTORICAL_SHOCKS))
  })
})

describe('admissions are decisions (BRIEF phase 3, "qui entre dans l’euro")', () => {
  const score = (choices: HistoryChoices) => verdict(runHistory(choices), choices)
  it('letting Greece in pays on a strong architecture and costs dearly on a bare one', () => {
    const expert = REFERENCE_STRATEGIES.expert
    const naive = REFERENCE_STRATEGIES.naive
    expect(score(expert)).toBeLessThan(score({ ...expert, refused: ['gr'] }))
    expect(score(naive) - score({ ...naive, refused: ['gr'] })).toBeGreaterThan(10)
  })

  it('the Baltic states join in 2014, and in 2022 the one rate is too low for them', () => {
    const inside = runHistory(HISTORICAL_CHOICES)
    const outside = runHistory({ ...HISTORICAL_CHOICES, refused: ['east'] })
    const peak = (o: ReturnType<typeof runHistory>) =>
      Math.max(...o.years.filter((y) => y.year >= 2021).map((y) => y.members.find((m) => m.id === 'east')?.inflation ?? 0))
    expect(inside.years.find((y) => y.year === 2014)?.members.find((m) => m.id === 'east')?.inArea).toBe(true)
    expect(peak(inside)).toBeGreaterThan(peak(outside))
  })
})

describe('fiscal rules have their reason to exist (QUESTIONS #42.1, CAMPAGNE-EUROPE part 5)', () => {
  const withRules = (rules: number) => ({
    refused: [],
    timeline: [{ from: 1999, architecture: { ...REFERENCE_STRATEGIES.naive.timeline[0]!.architecture, fiscalRules: rules } }],
  })
  const meanU = (o: ReturnType<typeof runHistory>, from: number, to: number) => {
    let sum = 0
    let n = 0
    for (const y of o.years) {
      if (y.year < from || y.year > to) continue
      for (const m of y.members) if (m.inArea) {
        sum += m.unemployment
        n += 1
      }
    }
    return sum / n
  }

  it('no rule shines in the calm: the good years run hotter', () => {
    expect(meanU(runHistory(withRules(0)), 1999, 2007)).toBeLessThan(meanU(runHistory(withRules(1)), 1999, 2007))
  })

  it('and costs when the debt crisis comes: more debt in 2008, a worse crisis', () => {
    const debt = (o: ReturnType<typeof runHistory>) =>
      o.years.find((y) => y.year === 2008)!.members.find((m) => m.id === 'it')!.debt
    const none = runHistory(withRules(0))
    const pact = runHistory(withRules(1))
    expect(debt(none)).toBeGreaterThan(debt(pact) + 3)
    const itPeak = (o: ReturnType<typeof runHistory>) =>
      Math.max(...o.years.map((y) => y.members.find((m) => m.id === 'it')!.spread))
    expect(itPeak(none)).toBeGreaterThan(itPeak(pact))
  })
})
