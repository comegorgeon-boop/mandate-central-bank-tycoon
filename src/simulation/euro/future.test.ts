import { describe, expect, it } from 'vitest'
import { LAUNCH_ARCHITECTURE as L, type Architecture } from './architecture.ts'
import { FUTURE_FIRST, FUTURE_LAST, futureEvents, runFuture } from './future.ts'

const CANDIDATES: Readonly<Record<string, Architecture>> = {
  firewall: { ...L, lastResort: 1, bankingUnion: 2 },
  mixed: { ...L, mobility: 2, bankingUnion: 2, structuralFunds: 2, lastResort: 1, unemploymentReinsurance: 1, federalBudget: 1 },
  insurance: { ...L, unemploymentReinsurance: 2, mobility: 2, bankingUnion: 3, lastResort: 1 },
  federation: { ...L, federalBudget: 3, bankingUnion: 3, lastResort: 2, commonDebt: 2, unemploymentReinsurance: 2, mobility: 2 },
}
const SEEDS = Array.from({ length: 40 }, (_, k) => `s${k}`)

describe('the future chapter (BRIEF phase 3, era 6)', () => {
  it('draws none to five episodes between 2025 and 2040 — calm futures too — the same for the same seed', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const events = futureEvents(seed)
      expect(events.length).toBeLessThanOrEqual(5)
      for (const event of events) {
        expect(event.year).toBeGreaterThan(FUTURE_FIRST)
        expect(event.year).toBeLessThan(FUTURE_LAST)
      }
      expect(futureEvents(seed)).toEqual(events)
    }
    // Some futures are calm: where insurance only costs its price.
    expect(SEEDS.some((seed) => futureEvents(seed).length === 0)).toBe(true)
  })

  it('no architecture dominates every other on every future (BRIEF E, neutrality)', () => {
    const wins: Record<string, number> = {}
    const total: Record<string, number> = {}
    for (const seed of SEEDS) {
      let best = ''
      let bestCost = Infinity
      for (const [name, architecture] of Object.entries(CANDIDATES)) {
        const { cost } = runFuture(architecture, seed)
        total[name] = (total[name] ?? 0) + cost
        if (cost < bestCost) {
          bestCost = cost
          best = name
        }
      }
      wins[best] = (wins[best] ?? 0) + 1
    }
    // Nobody wins every draw, and more than one architecture wins some.
    for (const name of Object.keys(CANDIDATES)) expect(wins[name] ?? 0, name).toBeLessThan(SEEDS.length)
    // At least two winners. It was three before the fiscal rules got their
    // reason to exist (QUESTIONS #43): since then the futures split between
    // insurance and the federation, and bending a coefficient to bring a third
    // back would be forcing a result (CAMPAGNE-EUROPE part 6).
    expect(Object.keys(wins).length).toBeGreaterThanOrEqual(2)
    // "Tout fédéral" is never trivially optimal: it is not the cheapest on average.
    const mean = (name: string) => (total[name] ?? 0) / SEEDS.length
    expect(mean('federation')).toBeGreaterThan(Math.min(mean('firewall'), mean('mixed'), mean('insurance')))
  })

  it('a bare Maastricht does not reach the future whole', () => {
    expect(runFuture(L, 's0').outcome.broken).toBe(true)
  })
})
