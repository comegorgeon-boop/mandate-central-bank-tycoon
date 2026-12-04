import { describe, expect, it } from 'vitest'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun } from '../replay/replayRun.ts'
import { SIMULATION_VERSION } from '../version.ts'
import { readMandate, TOLERANCE, GROWTH_FLOOR } from './mandate.ts'

/**
 * The landing zone drawn on each gauge is the zone the board itself calls
 * met — one tolerance, read twice, never typed twice. A zone wider than the
 * score's would show a player "in" while the board says otherwise.
 */
describe('the landing zone', () => {
  for (const institution of ['fed', 'ecb'] as const) {
    it(`matches the tolerance and sits on its track (${institution})`, () => {
      const session = startRun(
        createRunConfig({ institution, difficulty: 'easy', seed: 'zone', simulationVersion: SIMULATION_VERSION }),
      )
      const board = readMandate(session.state.latent, session.state.config)
      for (const reading of board.readings) {
        expect(reading.track.min).toBeLessThan(reading.zone.low)
        if (reading.kind === 'target') {
          const tolerance = TOLERANCE[reading.id as 'inflation' | 'unemployment']
          expect(reading.zone.low).toBeCloseTo(reading.objective - tolerance)
          expect(reading.zone.high).toBeCloseTo(reading.objective + tolerance)
          expect(reading.track.max).toBeGreaterThan(reading.zone.high ?? Infinity)
        } else {
          expect(reading.zone.low).toBe(GROWTH_FLOOR)
          expect(reading.zone.high).toBeNull()
        }
      }
    })
  }
})
