import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { getScenario, mandateSummaryFor, sustainableRateFor } from './scenarios.ts'
import { getSeries } from '../observation/series.ts'
import { committeeVote } from '../policy/committeeVote.ts'

/**
 * The contradictions of tester round 8 that live in the engine (QUESTIONS #68).
 */

const euro = () => {
  const scenario = getScenario('euro_crisis_2010')
  const config = createRunConfig({ institution: 'ecb', difficulty: scenario.rules, seed: 'R8-EURO', simulationVersion: SIMULATION_VERSION, scenario: 'euro_crisis_2010' })
  return { scenario, config, session: startRun(config) }
}

const hold = (session: RunSession, meetings: number): RunSession[] => {
  const out = [session]
  let s = session
  for (let m = 0; m < meetings; m += 1) {
    const r = submitMeeting(s, { actions: [], communication: null })
    if (!r.ok) break
    s = r.session
    out.push(s)
  }
  return out
}

describe('2010–12 opens where history did and stays its own economy', () => {
  it('prints the sourced ten-year yield at the opening, not 1.02 %', () => {
    const { scenario, session } = euro()
    const long = getSeries('long_rate')!.read(session.state.latent)
    expect(long).toBeCloseTo(scenario.opening.longRate, 1)
  })

  it('returns the natural rate to the period’s 9 %, not the invented ECB’s 6.6 %', () => {
    const { config, session } = euro()
    const run = hold(session, 16)
    expect(sustainableRateFor(config)).toBe(9)
    expect(run.at(-1)!.state.latent.naturalUnemployment).toBeGreaterThan(8.3)
  })

  it('states the objective as it then stood', () => {
    expect(mandateSummaryFor(euro().config)).toContain('below, but close to, 2 %')
  })

  it('keeps the core print’s measurement wobble under the latent move (twelve-month window)', () => {
    const { session } = euro()
    const run = hold(session, 16)
    // The meeting-to-meeting change of the measurement error: drawn i.i.d.
    // on an overlapping twelve-month rate it was 0.4–0.5 pt a meeting, as
    // large as a year of the player's effect (coreNoise.ts).
    let measured = 0
    let n = 0
    let last: number | null = null
    for (const s of run.slice(2)) {
      const obs = s.observation.indicators.core_inflation
      const print = obs?.value
      const truth = obs === undefined ? undefined : s.state.history[s.state.meetingIndex - obs.publicationLagMeetings]?.latent.inflationCore
      if (print == null || truth === undefined) continue
      const error = print - truth
      if (last !== null) {
        measured += Math.abs(error - last)
        n += 1
      }
      last = error
    }
    expect(n).toBeGreaterThan(8)
    expect(measured / n).toBeLessThan(0.3)
  })
})

describe('markets answer the decision on the day', () => {
  it('a cut the market did not price lowers the year-ahead expected rate', () => {
    const config = createRunConfig({ institution: 'fed', difficulty: 'medium', seed: 'R8-MKT', simulationVersion: SIMULATION_VERSION })
    const session = startRun(config)
    const held = submitMeeting(session, { actions: [], communication: null })
    const cut = submitMeeting(session, { actions: [{ instrument: 'policy_rate', magnitude: -50 }], communication: null })
    expect(held.ok && cut.ok).toBe(true)
    if (!held.ok || !cut.ok) return
    expect(cut.session.state.latent.marketExpectedRate).toBeLessThan(held.session.state.latent.marketExpectedRate - 0.2)
  })
})

describe('a dissent names the move it is against', () => {
  it('says the chair’s move, not only "tighter"', () => {
    const vote = committeeVote([{ voice: 'Dovish wing', basisPoints: 25 } as never], -50)
    expect(vote.ballots[0]!.statement).toBe('Voted against: wanted +25 bp, not −50 bp (75 bp tighter).')
  })
})
