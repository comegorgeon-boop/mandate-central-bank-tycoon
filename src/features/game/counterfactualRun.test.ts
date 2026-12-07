// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  createRunConfig,
  SIMULATION_VERSION,
  startRun,
  submitMeeting,
  type PolicyPackage,
  type RunSession,
} from '../../simulation/index.ts'
import { advanceArms, openArms } from './counterfactualRun.ts'

const QUIET: PolicyPackage = { actions: [], communication: null }

function advance(session: RunSession): RunSession {
  const result = submitMeeting(session, QUIET)
  if (!result.ok) throw new Error('rejected')
  return result.session
}

/**
 * A mandate that does nothing IS doing nothing: its arm must match the real
 * run exactly. The opener sits in the log at meeting 0 and in every arm's
 * initial state; replaying records by index applied it to the arms twice.
 */
describe('counterfactual arms', () => {
  for (const difficulty of ['easy', 'medium', 'hard'] as const) {
    it(`a quiet ${difficulty} mandate matches its everything-held arm`, () => {
      let session = startRun(
        createRunConfig({ institution: 'fed', difficulty, seed: 'arms-opener', simulationVersion: SIMULATION_VERSION }),
      )
      let arms = openArms(session)
      for (let meeting = 0; meeting < 4; meeting += 1) {
        const next = advance(session)
        arms = advanceArms(arms, session, next, QUIET)
        session = next
      }
      const arm = arms.everything
      expect(arm).toBeDefined()
      expect(arm!.latent.inflationCore).toBeCloseTo(session.state.latent.inflationCore, 9)
      expect(arm!.latent.unemployment).toBeCloseTo(session.state.latent.unemployment, 9)
    })
  }
})
