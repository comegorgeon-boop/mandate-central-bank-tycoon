// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { followTutor } from '../dev/tutorHold.ts'
import { tutorAdvice } from './tutor.ts'
import { startRun } from '../replay/replayRun.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { SIMULATION_VERSION } from '../version.ts'

/*
 * BRIEF, PHASE 2bis, point 3: on easy, a player who applies the tutor to the
 * letter wins. The full measure is `dev/tutorHold.ts` (160 of 160 mandates);
 * this holds a sample of it in the suite.
 */
describe('the easy tutor', () => {
  for (const institution of ['fed', 'ecb'] as const) {
    for (const seed of ['hold-3', 'tutor-22', 'tutor-3']) {
      it(`wins ${institution} ${seed} when followed to the letter`, () => {
        expect(followTutor(institution, seed).outcome.triggered).toBe('objective_met')
      }, 60_000)
    }
  }

  it('speaks only on easy', () => {
    for (const difficulty of ['medium', 'hard'] as const) {
      const session = startRun(
        createRunConfig({ institution: 'fed', difficulty, seed: 'tutor', simulationVersion: SIMULATION_VERSION }),
      )
      expect(tutorAdvice(session)).toBeNull()
    }
  })
})
