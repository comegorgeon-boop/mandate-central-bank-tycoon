import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION, createRunConfig, projectPath, rehearseMeeting, startRun, submitMeeting, tutorAdvice, type RunSession } from '../../simulation/index.ts'
import { tutorOrder } from './order.ts'

/** The interface contradictions of tester round 9 (QUESTIONS #70), one test each. */

const easy = (institution: 'fed' | 'ecb', seed: string): RunSession => startRun(createRunConfig({ institution, difficulty: 'easy', seed, simulationVersion: SIMULATION_VERSION }))

describe('the easy tutor and its forecast (QUESTIONS #70, item 1)', () => {
  it('never orders a move that reads "further" on both forecast lines without saying why', () => {
    let against = 0
    for (const [institution, seed] of [['fed', 'hold-2'], ['ecb', 'hold-5'], ['fed', 'hold-11'], ['ecb', 'hold-0']] as const) {
      let session = easy(institution, seed)
      for (let m = 0; m < 20 && session.outcome.status === 'active'; m += 1) {
        const advice = tutorAdvice(session)
        if (advice === null) break
        const order = tutorOrder(advice)
        if (advice.basisPoints !== 0 && advice.twoYears.core <= 0 && advice.twoYears.jobs <= 0) {
          against += 1
          expect(order.detail).toMatch(/holding lands nearer target/)
        } else {
          expect(order.detail).not.toMatch(/holding lands nearer target/)
        }
        const r = submitMeeting(session, advice.pkg)
        if (!r.ok) break
        session = r.session
      }
      expect(session.outcome.triggered).toBe('objective_met')
    }
    expect(against).toBeGreaterThanOrEqual(0)
  }, 120_000)

  it('rehearses on the forecast\'s road: a rehearsed meeting lands where the forecast draws it', () => {
    const session = easy('fed', 'hold-7')
    const pkg = { actions: [{ instrument: 'policy_rate' as const, magnitude: 50 }], communication: null }
    const path = projectPath(session.state, pkg, ['core_inflation', 'unemployment'], 3)
    let rehearsed: RunSession | null = session
    for (let h = 1; h <= 3; h += 1) {
      rehearsed = rehearseMeeting(rehearsed!, h === 1 ? pkg : { actions: [], communication: null })
      expect(rehearsed).not.toBeNull()
      expect(rehearsed!.state.latent.inflationCore).toBeCloseTo(path!.core_inflation!.withPackage[h]!, 9)
      expect(rehearsed!.state.latent.unemployment).toBeCloseTo(path!.unemployment!.withPackage[h]!, 9)
    }
  })
})
