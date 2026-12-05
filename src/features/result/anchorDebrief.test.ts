import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION, createRunConfig } from '../../simulation/index.ts'
import { anchorDebrief } from './anchorDebrief.ts'

const config = (seed: string, scenario: 'transitory_ecb_2021' | 'euro_crisis_2010' | null) =>
  createRunConfig({ institution: 'ecb', difficulty: 'medium', seed, simulationVersion: SIMULATION_VERSION, ...(scenario === null ? {} : { scenario }) })

describe('the debrief of a hidden anchor (QUESTIONS #39, point 3)', () => {
  it('exists only where the anchor was hidden', () => {
    expect(anchorDebrief(config('A', null))).toBeNull()
    expect(anchorDebrief(config('A', 'euro_crisis_2010'))).toBeNull()
    expect(anchorDebrief(config('A', 'transitory_ecb_2021'))).not.toBeNull()
  })

  it('states both camps, and every kind of anchor is dealt by some seed', () => {
    const draws = new Set<string>()
    for (let i = 0; i < 40; i += 1) {
      const debrief = anchorDebrief(config(`SEED-${i}`, 'transitory_ecb_2021'))!
      expect(debrief.camps).toHaveLength(2)
      draws.add(debrief.draw)
    }
    expect([...draws].sort()).toEqual(['fragile', 'middle', 'robust'])
  })
})
