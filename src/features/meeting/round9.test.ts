import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION, createRunConfig, projectPath, rehearseMeeting, startRun, submitMeeting, tutorAdvice, type RunSession } from '../../simulation/index.ts'
import { tutorOrder } from './order.ts'
import { FORECAST_DRIFT, drawnDrift, forecastDrift } from '../../simulation/index.ts'
import { projectionOf, ratePackage } from './cockpit/readings.ts'
import { policyVerdict, toward, type CounterfactualLine } from './counterfactualLine.ts'
import { endingGauges, orientation, politicalDemand, rateInstrumentLabel, type EndingGauge } from '../../simulation/index.ts'
import { endingWord, movedWord, strainCause } from './QuickMeeting.tsx'
import { marketDayWords } from '../policy/marketMoves.ts'
import { verdictWords } from '../policy/verdictWords.ts'
import { shockHow } from '../result/againstNothing.ts'
import { pressQuestion } from './pressConference.ts'
import { pricedMoveBp } from './surprise.ts'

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
          // Carried apart, for the compact banner that drops the detail (tester round 10).
          expect(order.why).toMatch(/\.$/)
          expect(order.detail.startsWith(order.why!)).toBe(true)
        } else {
          expect(order.detail).not.toMatch(/holding lands nearer target/)
          expect(order.why).toBeUndefined()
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
    // Drawn from this economy's own futures since QUESTIONS #77.
    const drift = drawnDrift(session.state, 16)!.jobs[16]!
    expect(drift).toBeGreaterThan(0.1)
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

// ---- Items 4 to 9 (QUESTIONS #70) ----------------------------------------

const medium = (institution: 'fed' | 'ecb', seed: string): RunSession => startRun(createRunConfig({ institution, difficulty: 'medium', seed, simulationVersion: SIMULATION_VERSION }))

describe('every ending on the desk, the reserves that move (QUESTIONS #70, item 4)', () => {
  it('gives every end condition a gauge, most pressing first, closeness inside 0..1.2', () => {
    for (const institution of ['fed', 'ecb'] as const) {
      const session = medium(institution, 'R9-GAUGES')
      const gauges = endingGauges(session.state, session.outcome)
      expect(gauges.length).toBeGreaterThanOrEqual(5)
      expect(gauges.some((g) => g.id === 'dismissed')).toBe(true)
      expect(gauges.some((g) => g.id === 'fragmentation_crisis')).toBe(institution === 'ecb')
      for (let i = 1; i < gauges.length; i += 1) {
        const rank = (g: EndingGauge) => (g.state === 'failing' ? 2 : g.state === 'watch' ? 1 : 0) + g.closeness / 10
        expect(rank(gauges[i - 1]!)).toBeGreaterThanOrEqual(rank(gauges[i]!) - 1e-9)
      }
      for (const g of gauges) {
        expect(g.closeness).toBeGreaterThanOrEqual(0)
        expect(g.closeness).toBeLessThanOrEqual(1.2)
        expect(endingWord(g)).not.toBe('')
      }
    }
  })

  it('says when a reserve moved, and says nothing under two points', () => {
    expect(movedWord(60, 63)).toBe(', falling')
    expect(movedWord(66, 63)).toBe(', rising')
    expect(movedWord(64, 63)).toBe('')
    expect(movedWord(64, null)).toBe('')
  })

  it('names no strain cause before a vote has been taken', () => {
    expect(strainCause(medium('fed', 'R9-STRAIN'))).toBe('')
  })
})

describe('one market figure, one value (QUESTIONS #70, item 5)', () => {
  it('says why the priced rate fell on a rise', () => {
    expect(marketDayWords(-0.2, 1)).toMatch(/smaller rise than priced/)
    expect(marketDayWords(0.2, 1)).toMatch(/bigger rise than priced/)
    expect(marketDayWords(0, 1)).toBe('on the day')
  })
})

describe('the round-9 bugs (QUESTIONS #70, item 6)', () => {
  it('a trend at the first meetings carries no repeated opening value', () => {
    const session = medium('fed', 'R9-TREND')
    const trend = session.observation.indicators.core_inflation?.trend ?? []
    const drawn = trend.filter((v) => v !== null)
    expect(drawn.length).toBeLessThanOrEqual(2)
  })

  it('reads a meeting as printed: an unchanged print is no change', () => {
    const session = medium('fed', 'R9-VERDICT')
    const before = session.observation
    const core = before.indicators.core_inflation!
    const after = { ...before, indicators: { ...before.indicators, core_inflation: { ...core, value: (core.value ?? 0) + 0.04 } } }
    expect(verdictWords(before, after, session.state.config)).not.toMatch(/inflation (closer|further)/)
  })

  it('a request for cuts is named one, and the ECB\'s is not addressed by "the administration"', () => {
    for (const institution of ['fed', 'ecb'] as const) {
      const session = medium(institution, 'R9-DEMAND')
      const state = {
        ...session.state,
        latent: {
          ...session.state.latent,
          politicalPressure: 60,
          unemployment: session.state.latent.naturalUnemployment + 2,
          policyRate: session.state.latent.inflationHeadline + 3,
          debtPressure: 0,
          publicTrust: 80,
        },
      }
      const demand = politicalDemand(state)
      expect(demand?.title).toBe('A public request to cut')
      if (institution === 'ecb') expect(demand?.body).not.toMatch(/administration/i)
    }
  })
})

describe('labels of 1979 (QUESTIONS #70, item 7)', () => {
  const volcker = createRunConfig({ institution: 'fed', difficulty: 'hard', seed: 'R9-1979', simulationVersion: SIMULATION_VERSION, scenario: 'volcker_1979' })
  it('no target range and no 2 % "equal in law" before they existed', () => {
    expect(rateInstrumentLabel(volcker)).toBe('Federal funds rate')
    const words = orientation(volcker).map((p) => p.body).join(' ')
    expect(words).not.toMatch(/equal in law/)
    expect(words).toMatch(/only in 2012/)
  })
  it('a fictional mandate keeps its wording', () => {
    const words = orientation(medium('fed', 'R9-LAW').state.config).map((p) => p.body).join(' ')
    expect(words).toMatch(/equal in law/)
  })
})

describe('the press and the crises (QUESTIONS #70, item 8)', () => {
  it('a crisis met with nothing new is not "you came out ahead"', () => {
    expect(shockHow({ swing: 40, answered: false })).toMatch(/nothing new chosen/)
    expect(shockHow({ swing: 40, answered: true })).toBe('you came out ahead')
    expect(shockHow({ swing: -5, answered: false })).toMatch(/cost/)
  })

  it('the same surprise does not get the same question at the next press conference', () => {
    const session = medium('fed', 'R9-PRESS')
    const priced = pricedMoveBp(session) ?? 0
    const first = pressQuestion(session, priced - 75)
    expect(first).not.toBeNull()
    const pressed = {
      ...session,
      decisions: [
        ...session.decisions,
        { package: { actions: [], communication: { tone: 'neutral', emphasis: 'data_dependence', commitment: 'none', channel: 'press_conference' } } },
        { package: { actions: [], communication: null } },
      ],
    } as unknown as RunSession
    const second = pressQuestion(pressed, priced - 75)
    expect(second?.question).not.toBe(first?.question)
  })
})
