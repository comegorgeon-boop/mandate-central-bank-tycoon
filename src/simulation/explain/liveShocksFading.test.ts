import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION, createRunConfig, startRun } from '../index.ts'
import { liveShocks } from './liveShocks.ts'

describe('a relief that wears off reads as fading, not as a new push on prices', () => {
  it('marks the reversal of a favourable supply event', () => {
    const { state } = startRun(createRunConfig({ institution: 'ecb', difficulty: 'medium', seed: 'fading', simulationVersion: SIMULATION_VERSION }))
    const withRelief = {
      ...state,
      eventLog: [
        {
          eventId: 'gas_supply_restored',
          family: 'energy_commodity' as const,
          meetingIndex: state.meetingIndex,
          title: 'Import route reopens and national gas prices retrace',
          newswire: '',
          immediate: [{ variable: 'supplyShock' as const, delta: -0.5 }],
          delayedStepDelays: [12],
          delayed: [{ fireAtStep: state.stepIndex + 12, effects: [{ variable: 'supplyShock' as const, delta: 0.5 }] }],
        },
      ],
    }
    const [shock] = liveShocks(withRelief)
    expect(shock.onInflation).toBeGreaterThan(0)
    expect(shock.fading).toBe(true)
  })
})
