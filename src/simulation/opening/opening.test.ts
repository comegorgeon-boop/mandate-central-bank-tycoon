// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { OPENING, arrivalsAt, elementsAt, inOpening } from './opening.ts'

/*
 * The opening was abandoned (BRIEF, PHASE 2bis, point 2): every element is on
 * the table from the first meeting, fictional or historical, at every
 * difficulty. These tests hold that it stays abandoned.
 */
describe('no opening: the whole desk from the first meeting', () => {
  for (const scenario of [null, 'volcker_1979'] as const) {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const config = createRunConfig({
        institution: 'fed',
        difficulty,
        seed: 'open',
        simulationVersion: SIMULATION_VERSION,
        ...(scenario === null ? {} : { scenario }),
      })
      it(`has everything at meeting one (${scenario ?? 'fictional'}, ${difficulty})`, () => {
        expect(elementsAt(config, 0)).toEqual(OPENING.map((step) => step.element))
        expect(inOpening(config, 0)).toBe(false)
        for (let meeting = 0; meeting < 12; meeting += 1) expect(arrivalsAt(config, meeting)).toEqual([])
      })
    }
  }
})
