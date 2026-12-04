import { describe, expect, it } from 'vitest'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { SIMULATION_VERSION } from '../version.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import { PER_MANDATE_CAP } from './cheers.ts'

/**
 * Cheers follow the bulletin's rules: transitions only, at most one a
 * meeting, capped per mandate, never on top of an alarm — and they must fire
 * at all, or the whole module is decoration.
 */
function play(seed: string, institution: 'fed' | 'ecb'): RunSession[] {
  let session = startRun(
    createRunConfig({ institution, difficulty: 'easy', seed, simulationVersion: SIMULATION_VERSION }),
  )
  const out = [session]
  for (let meeting = 0; meeting < 40; meeting += 1) {
    const result = submitMeeting(session, toolkitPackage(session, institution, 'easy'))
    if (!result.ok) break
    session = result.session
    out.push(session)
    if (session.outcome.status !== 'active') break
  }
  return out
}

describe('cheers', () => {
  const runs = Array.from({ length: 12 }, (_, index) => play(`cheer-${index}`, index % 2 === 0 ? 'fed' : 'ecb'))

  it('fire for a competent chair', () => {
    const kinds = new Set(runs.flat().flatMap((session) => (session.cheer === null ? [] : [session.cheer.kind])))
    expect(kinds.has('into_zone')).toBe(true)
    expect(kinds.size).toBeGreaterThanOrEqual(2)
  })

  it('stay inside the allowance and never share a meeting with a bulletin', () => {
    for (const run of runs) {
      const shown = run.filter((session) => session.cheer !== null).length
      expect(shown).toBeLessThanOrEqual(PER_MANDATE_CAP)
      expect(run.at(-1)?.cheersShown).toBe(shown)
      for (const session of run) {
        if (session.cheer !== null) expect(session.bulletin).toBeNull()
      }
    }
  })

  it('replay identically', () => {
    const again = play('cheer-0', 'fed')
    expect(again.map((session) => session.cheer?.line ?? null)).toEqual(runs[0].map((session) => session.cheer?.line ?? null))
  })
})
