import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION } from '../../simulation/version.ts'
import { createRunConfig } from '../../simulation/engine/initialState.ts'
import { playRun } from '../../simulation/replay/replayRun.ts'
import { calculateScore } from '../../simulation/scoring/calculateScore.ts'
import { SCENARIOS } from '../../simulation/scenarios/scenarios.ts'
import { buildTheStandard } from './theStandard.ts'

describe('the standard counts the meetings the header counts', () => {
  it('leaves out the inherited opening', () => {
    const scenario = SCENARIOS.find((entry) => entry.id === 'great_contraction_1929')!
    const config = createRunConfig({
      institution: scenario.institution,
      difficulty: scenario.rules,
      seed: 'standard-count',
      simulationVersion: SIMULATION_VERSION,
      scenario: scenario.id,
    })
    const session = playRun(config, () => ({ actions: [], communication: null }))
    const standard = buildTheStandard(session, calculateScore(session.state, session.outcome))!
    expect(standard.served).toBe(Math.min(session.state.meetingIndex, scenario.calendar.length - 1))
    expect(standard.tighter + standard.easier).toBeLessThanOrEqual(standard.served)
  })
})
