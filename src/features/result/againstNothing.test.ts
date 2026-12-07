import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION } from '../../simulation/version.ts'
import { createRunConfig } from '../../simulation/engine/initialState.ts'
import { playRun } from '../../simulation/replay/replayRun.ts'
import { bankedTotal } from '../../simulation/scoring/banked.ts'
import { buildAgainstNothing } from './againstNothing.ts'

const config = (seed: string) =>
  createRunConfig({ institution: 'fed', difficulty: 'easy', seed, simulationVersion: SIMULATION_VERSION })

describe('you against doing nothing', () => {
  it('is exactly zero for a mandate that did nothing', () => {
    const session = playRun(config('nothing-at-all'), () => ({ actions: [], communication: null }))
    const against = buildAgainstNothing(session)!
    expect(against.gain).toBe(0)
    expect(against.nothingBanked).toBe(bankedTotal(session.state).total)
    expect(against.nothing.history.length).toBe(session.state.history.length)
  })

  it('banks the same figure as the headline, and names at most three moments in order', () => {
    // Raise hard at the start, then hold: a real policy with a real effect.
    const session = playRun(config('against-nothing'), (current) => ({
      actions:
        current.state.meetingIndex < 3 ? [{ instrument: 'policy_rate', magnitude: 50 }] : [],
      communication: null,
    }))
    const against = buildAgainstNothing(session)!
    expect(against.youBanked).toBe(bankedTotal(session.state).total)
    expect(against.gain).toBe(against.youBanked - against.nothingBanked)
    expect(against.gain).not.toBe(0)

    const { moments } = against
    expect(moments.length).toBeGreaterThan(0)
    expect(moments.length).toBeLessThanOrEqual(3)
    expect(moments.map((m) => m.meeting)).toEqual([...moments.map((m) => m.meeting)].sort((a, b) => a - b))
    expect(new Set(moments.map((m) => m.meeting)).size).toBe(moments.length)
    for (const moment of moments) {
      expect(Number.isInteger(moment.swing)).toBe(true)
      expect(moment.title).not.toMatch(/\.$/)
    }
  })
})
