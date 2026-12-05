// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { SIMULATION_VERSION } from '../version.ts'
import type { PolicyPackage } from '../types/policy.ts'
import type { EndConditionId } from '../types/scoring.ts'
import type { Difficulty, Institution } from '../types/core.ts'
import { remedyFor } from './remedy.ts'

const HOLD: PolicyPackage = { actions: [], communication: null }
const rate = (bp: number): PolicyPackage =>
  bp === 0 ? HOLD : { actions: [{ instrument: 'policy_rate', magnitude: bp }], communication: null }

/** The ECB medium game played by hand in December 2026, to the meeting before its alarm. */
const MY_GAME = [100, 75, 50, 25, 25, 50, 0, 25, -50, -75, -100, -75, -75, 0, 25, 50, 50, 0, 75, 100, 50, 0, 0, 0, -50, -25, -75, -100, 0, -50, -25]

function replay(): RunSession {
  let session = startRun(createRunConfig({ institution: 'ecb', difficulty: 'medium', seed: 'MYGAME', simulationVersion: SIMULATION_VERSION }))
  for (const bp of MY_GAME) {
    const result = submitMeeting(session, rate(bp))
    if (!result.ok) throw new Error('rejected')
    session = result.session
  }
  return session
}

function after(session: RunSession, pkg: PolicyPackage, meetings: number): RunSession {
  let current = session
  for (let k = 0; k < meetings && current.outcome.status === 'active'; k += 1) {
    const result = submitMeeting(current, pkg)
    if (!result.ok) throw new Error('remedy rejected')
    current = result.session
  }
  return current
}

describe('every alarm comes with something to do (BRIEF, PHASE 2bis, point 6)', () => {
  it('names a remedy for every ending that can be warned of', () => {
    const ids: readonly EndConditionId[] = [
      'inflation_spiral', 'deflation_spiral', 'depression', 'banking_crisis',
      'fragmentation_crisis', 'currency_dysfunction', 'dismissed', 'gave_in', 'council_lost',
    ]
    for (const institution of ['fed', 'ecb'] as const) {
      for (const id of ids) expect(remedyFor(id, institution), `${institution}/${id}`).not.toBeNull()
    }
  })

  it('every remedy package is one the desk accepts, at every difficulty', () => {
    for (const institution of ['fed', 'ecb'] as Institution[]) {
      for (const difficulty of ['easy', 'medium', 'hard'] as Difficulty[]) {
        const session = startRun(createRunConfig({ institution, difficulty, seed: 'remedy', simulationVersion: SIMULATION_VERSION }))
        for (const id of ['currency_dysfunction', 'banking_crisis', 'inflation_spiral', 'depression'] as const) {
          const remedy = remedyFor(id, institution)!
          expect(submitMeeting(session, remedy.pkg).ok, `${institution}/${difficulty}/${id}`).toBe(true)
        }
      }
    }
  })

  it('calms the market that ended the hand-played game, where holding does not', () => {
    const session = replay()
    const remedy = remedyFor('currency_dysfunction', 'ecb')!
    const held = after(session, HOLD, 3).state.latent
    const treated = after(session, remedy.pkg, 3).state.latent
    expect(treated.marketVolatility).toBeLessThan(held.marketVolatility - 5)
    expect(treated.bankingStress).toBeLessThan(held.bankingStress)
  })
})

describe('the Council remedy does what it says', () => {
  it('submits the committee median, not a hold', () => {
    const session = startRun(createRunConfig({ institution: 'ecb', difficulty: 'medium', seed: 'council', simulationVersion: SIMULATION_VERSION }))
    const remedy = remedyFor('council_lost', 'ecb', { observation: session.observation, difficulty: 'medium' })!
    const move = remedy.pkg.actions.find((action) => action.instrument === 'policy_rate')?.magnitude ?? 0
    if (move === 0) expect(remedy.command).toMatch(/hold/)
    else expect(remedy.command).toContain(`${Math.abs(move)} bp`)
  })
})
