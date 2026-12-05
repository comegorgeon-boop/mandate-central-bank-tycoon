import { describe, expect, it } from 'vitest'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun } from '../replay/replayRun.ts'
import { SIMULATION_VERSION } from '../version.ts'
import type { AreaObservation } from '../observation/memberObservation.ts'
import { LAUNCH_ARCHITECTURE } from './architecture.ts'
import { policyMix, policyMixLine } from './policyMix.ts'

/** The ECB's real area at meeting one, with one member put in a slump at a wide spread. */
function slumpIn(id: string, spread: number): AreaObservation {
  const session = startRun(
    createRunConfig({ institution: 'ecb', difficulty: 'medium', seed: 'mix', simulationVersion: SIMULATION_VERSION }),
  )
  const area = session.observation.area
  if (area === null) throw new Error('no area')
  return {
    ...area,
    members: area.members.map((member) =>
      member.id === id ? { ...member, spread, unemploymentGap: 3 } : { ...member, unemploymentGap: 0 },
    ),
  }
}

describe('the policy mix on screen (BRIEF phase 3)', () => {
  it('with strict rules, the member in a slump gets less of the rate and a budget that cuts', () => {
    const mix = policyMix(slumpIn('es', 420), { ...LAUNCH_ARCHITECTURE, fiscalRules: 2 })
    expect(mix.worst?.member.id).toBe('es')
    expect(mix.worst?.reach).toBeLessThan(0.9)
    expect(mix.worst?.budget).toBe('cutting')
    expect(policyMixLine(mix)).toMatch(/Spain.*% of your rate arrives.*rules take back/)
  })

  it('a federal budget turns the same slump into one that is supported', () => {
    const mix = policyMix(slumpIn('es', 420), { ...LAUNCH_ARCHITECTURE, fiscalRules: 1, federalBudget: 2 })
    expect(mix.worst?.budget).toBe('supported')
  })

  it('outside the campaign the rate game knows no architecture: the budget is the member’s own', () => {
    expect(policyMix(slumpIn('es', 420), undefined).worst?.budget).toBe('its own')
  })

  it('says nothing when no member in a slump is losing the rate or its budget', () => {
    expect(policyMixLine(policyMix(slumpIn('es', 60), undefined))).toBeNull()
  })
})
