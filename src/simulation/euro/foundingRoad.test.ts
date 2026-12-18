import { describe, expect, it } from 'vitest'
import { HISTORY_FOUNDING_PROPOSALS, foundingCost, playFounding, type FoundingStanding } from './foundingRoad.ts'
import { NO_UNION, runFounding } from './founding.ts'
import { adviserDecision, historyRun, nextStop, playBy, playEurope, scoreOfRun } from './europe.ts'

const seeds = Array.from({ length: 20 }, (_, i) => `f${i}`)
const passRate = (year: number) =>
  seeds.filter((seed) => playFounding(HISTORY_FOUNDING_PROPOSALS, seed).steps.some((s) => s.year === year && s.passed)).length / seeds.length

describe('the founding decades as a road (step 2)', () => {
  it('the Six pool coal and steel, then make the common market, every time', () => {
    expect(passRate(1951)).toBe(1)
    expect(passRate(1957)).toBe(1)
  })

  it('the defence community of 1954 falls more often than not: political union with nothing built first (Monnet)', () => {
    const many = Array.from({ length: 200 }, (_, i) => `z${i}`)
    const passed = many.filter((seed) => playFounding(HISTORY_FOUNDING_PROPOSALS.slice(0, 2), seed, { lastYear: 1954 }).steps.some((s) => s.year === 1954 && s.passed))
    expect(passed.length / many.length).toBeLessThan(0.4)
  })

  it('political union costs less once the market stands (Haas): 1954 against the same ask after Rome', () => {
    const state = playFounding([], 'cost').final
    const bare: FoundingStanding = { policy: NO_UNION, political: false }
    const built: FoundingStanding = { policy: { ...NO_UNION, trade: 3 }, political: false }
    expect(foundingCost(state, 'fr', built, { political: true })).toBeLessThan(foundingCost(state, 'fr', bare, { political: true }))
  })

  it('freeing capital takes nothing from a country already free (the United Kingdom since 1979)', () => {
    const state = { ...playFounding([], 'cost').final, members: ['de', 'fr', 'uk'] as const }
    const standing: FoundingStanding = { policy: { ...NO_UNION, trade: 3 }, political: false }
    expect(foundingCost(state as never, 'uk', standing, { capitalFree: true })).toBeLessThanOrEqual(0)
    expect(foundingCost(state as never, 'fr', standing, { capitalFree: true })).toBeGreaterThan(0)
  })

  it('a refused enlargement keeps the country out to 1991, and Maastricht starts without it', () => {
    const r = playFounding(HISTORY_FOUNDING_PROPOSALS, 'out', { refusedEntry: ['uk'] })
    expect(r.final.members).not.toContain('uk')
    expect(r.refusedEntry).toContain('uk')
  })

  it('a currency floating outside the band when the road stops floats on to 1998 (QUESTIONS #71)', () => {
    // It used to rejoin the band in 1991 by default: the pound, the peseta and the drachma were then
    // attacked every year from 1991 to 1998, 24 attacks the record never had, and Greece's disinflation
    // in those years was handed to the euro years.
    const r = playFounding(HISTORY_FOUNDING_PROPOSALS, 'q', { lastYear: 1990 })
    expect(r.choices.outOfBand?.gr?.at(-1)?.[1]).toBe(1998)
    expect(r.outcome.years.filter((y) => y.year > 1990).flatMap((y) => y.members.filter((m) => m.attacked && m.id === 'gr'))).toHaveLength(0)
  })

  it('freeing capital under fixed bands brings attacks on a currency tied without converging (the incompatible quartet)', () => {
    const r = playFounding(HISTORY_FOUNDING_PROPOSALS, 'q', { lastYear: 1990 })
    const tied = { ...r.choices, outOfBand: { ...r.choices.outOfBand, gr: [[1981, 1990] as const] } }
    expect(runFounding(tied).attacks).toBeGreaterThan(0)
  })
})

describe('Build Europe from 1950', () => {
  it('starts at the Schuman Declaration and reaches Maastricht with the union it built', () => {
    expect(nextStop({ seed: 'a', decisions: [], start: 1950 })?.stop.id).toBe('schuman')
    expect(nextStop({ seed: 'a', decisions: [] })?.stop.id).toBe('maastricht')
    const run = historyRun('a', 1950)
    expect(run.decisions[0]?.stop).toBe('schuman')
    expect(run.decisions.map((d) => d.stop)).toContain('maastricht')
    const result = playEurope(run)
    expect(result.founding).not.toBeNull()
    expect(result.final.members).toContain('uk')
  })

  it('keeping Britain out in 1972 leaves it out of Maastricht and of Brexit', () => {
    const run = playBy('b', (view) => (view.stop.id === 'snake' ? { stop: 'snake', cards: ['band', 'no-enlargement'] } : adviserDecision(view)), 1950)
    const result = playEurope(run)
    expect(result.final.members).not.toContain('uk')
    expect(run.decisions.map((d) => d.stop)).not.toContain('brexit')
  })

  it('easy’s adviser beats history from 1950 too', () => {
    for (const seed of ['x1', 'x2', 'x3']) {
      expect(scoreOfRun(playBy(seed, adviserDecision, 1950))).toBeLessThan(scoreOfRun(historyRun(seed, 1950)))
    }
  })

  it('a run that starts in 1991 is unchanged by the founding decades', () => {
    expect(playEurope({ seed: 'c', decisions: [] }).founding).toBeNull()
  })
})
