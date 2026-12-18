import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION, createRunConfig, projectPath, rehearseMeeting, startRun, submitMeeting, tutorAdvice, type RunSession } from '../../simulation/index.ts'
import { tutorOrder } from './order.ts'
import { FORECAST_DRIFT, forecastDrift } from '../../simulation/index.ts'
import { projectionOf, ratePackage } from './cockpit/readings.ts'
import { policyVerdict, toward, type CounterfactualLine } from './counterfactualLine.ts'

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

describe('the forecast carries the mean of the shocks to come (QUESTIONS #70, item 2)', () => {
  it('adds the events\' measured drift to both paths, leaving a move\'s gap to holding unchanged', () => {
    const session = startRun(createRunConfig({ institution: 'fed', difficulty: 'medium', seed: 'R9-F', simulationVersion: SIMULATION_VERSION }))
    const now = { inflation: session.state.latent.inflationCore, jobs: session.state.latent.unemployment }
    const proj = projectionOf(session, ratePackage(50), now)!
    const raw = projectPath(session.state, ratePackage(50), ['core_inflation', 'unemployment'], 16)!
    const drift = forecastDrift('medium', 'jobs', 16)
    expect(drift).toBeGreaterThan(0.3)
    expect(proj.jobs.without.at(-1)! - raw.unemployment!.holding[16]!).toBeCloseTo(drift, 9)
    expect(proj.jobs.withYou.at(-1)! - proj.jobs.without.at(-1)!).toBeCloseTo(raw.unemployment!.withPackage[16]! - raw.unemployment!.holding[16]!, 9)
  })

  it('reads the table\'s odd steps halfway, and nothing in a historical mandate', () => {
    expect(forecastDrift('easy', 'jobs', 0)).toBe(0)
    expect(forecastDrift('medium', 'jobs', 3)).toBeCloseTo((FORECAST_DRIFT.medium.jobs[0]! + FORECAST_DRIFT.medium.jobs[1]!) / 2, 9)
    expect(forecastDrift('hard', 'core', 16, true)).toBe(0)
  })
})

describe('"Your policy" judged against the objective (QUESTIONS #70, item 3)', () => {
  const line = (actual: number, value: number, rateNow: number, rateNothing: number): CounterfactualLine => ({
    headline: '',
    detail: '',
    arrived: true,
    figure: { value, decimals: 1, unit: 'pt', series: 'inflation without energy', actual, counterfactual: actual - value },
    judged: { objective: 2, rateNow, rateNothing },
  })

  it('reads +0.5 pt of inflation as closer when doing nothing would sit below target', () => {
    const l = line(2.0, 0.5, 4.5, 4.5)
    expect(policyVerdict(l, l.figure)).toEqual({ tone: 'closer', residue: true })
    expect(toward(policyVerdict(l, l.figure))).toBe(', closer to target')
  })

  it('reads the same +0.5 as further above target, and no residue while the rate differs', () => {
    const l = line(3.0, 0.5, 5.0, 4.5)
    expect(policyVerdict(l, l.figure)).toEqual({ tone: 'further', residue: false })
  })

  it('says nothing about the objective when the line carries none', () => {
    const l: CounterfactualLine = { ...line(2, 0.5, 4, 4), judged: undefined }
    expect(policyVerdict(l, l.figure)).toBeNull()
  })
})
