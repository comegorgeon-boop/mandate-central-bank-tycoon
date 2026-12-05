import { describe, expect, it } from 'vitest'
import { runHistory } from './history.ts'
import { ROADS } from './roads.ts'
import { verdict } from './strategies.ts'

const score = (name: keyof typeof ROADS) => {
  const road = ROADS[name]!
  const outcome = runHistory(road.choices)
  return { outcome, verdict: verdict(outcome, road.choices) }
}
const slump = (name: keyof typeof ROADS, from: number, to: number) => {
  let sum = 0
  for (const y of score(name).outcome.years) {
    if (y.year < from || y.year > to) continue
    for (const m of y.members) if (m.inArea || m.exited) sum += Math.max(0, -m.outputGap)
  }
  return sum
}

describe('the roads of CAMPAGNE-EUROPE part 6, 1999–2024 (lower is better)', () => {
  it('the mastermind beats history clearly', () => {
    expect(score('mastermind').verdict).toBeLessThan(score('history').verdict - 10)
  })

  it('the money without shock absorbers breaks, and no euro does not', () => {
    expect(score('bareEuro').outcome.exits.length).toBeGreaterThan(0)
    expect(score('noEuro').outcome.exits).toEqual([])
  })

  it('no euro does worse than a well-built union, but better than the money without absorbers in 2010–12', () => {
    expect(score('mastermind').verdict).toBeLessThan(score('noEuro').verdict)
    expect(slump('noEuro', 2010, 2012)).toBeLessThan(slump('bareEuro', 2010, 2012))
  })

  it('without the euro there is no trade gain, and its own central bank keeps the panic away', () => {
    expect(score('noEuro').outcome.tradeGain).toBe(0)
    expect(score('history').outcome.tradeGain).toBeGreaterThan(0)
    expect(score('noEuro').outcome.years.every((y) => y.currency === 'national')).toBe(true)
  })

  it('a federation has no sovereign crisis of its own', () => {
    expect(score('federation').outcome.peakSpread.value).toBeLessThan(200)
  })
})
