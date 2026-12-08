// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { toolkitPackage } from './toolkitRule.ts'
import { validatePolicyPackage } from '../engine/applyPolicyPackage.ts'
import { NERVES_BAR, decisiveFork, toolOffers } from './toolOffers.ts'

/** The round-4 tester's mandate (QUESTIONS #57, #60), played by the toolkit rule. */
function mandate(institution: 'fed' | 'ecb', meetings: number): RunSession[] {
  let session = startRun(createRunConfig({ institution, difficulty: 'easy', seed: 'DZGZ-D7BD', simulationVersion: SIMULATION_VERSION }))
  const out = [session]
  for (let meeting = 0; meeting < meetings && session.outcome.status === 'active'; meeting += 1) {
    const result = submitMeeting(session, toolkitPackage(session, institution, 'easy'))
    if (!result.ok) break
    session = result.session
    out.push(session)
  }
  return out
}

describe('tool keys on the cockpit (QUESTIONS #60)', () => {
  const fed = mandate('fed', 12)

  it('offers at most two, each valid, each with an effect that shows', () => {
    for (const session of fed) {
      const offers = toolOffers(session, 0)
      expect(offers.length).toBeLessThanOrEqual(2)
      for (const offer of offers) {
        const pkg = { actions: offer.actions, communication: offer.communication }
        expect(validatePolicyPackage(session.state, pkg).ok).toBe(true)
        expect(Math.abs(offer.effect.change)).toBeGreaterThan(0)
        expect(offer.does.length).toBeGreaterThan(0)
        expect(offer.price.length).toBeGreaterThan(0)
      }
    }
  })

  it('answers market nerves far above calm with a key that calms them', () => {
    const nervous = fed.filter((session) => (session.observation.indicators.market_volatility?.value ?? 0) >= NERVES_BAR && session.state.stance.swapLinesLevel < 2)
    expect(nervous.length).toBeGreaterThan(0)
    const offered = nervous.filter((session) => toolOffers(session, 0).some((offer) => offer.effect.series === 'market_volatility'))
    expect(offered.length).toBeGreaterThan(0)
    for (const session of offered) {
      const key = toolOffers(session, 0).find((offer) => offer.effect.series === 'market_volatility')!
      expect(key.effect.change).toBeLessThan(0)
    }
  })

  it('leaves the session untouched: the same call gives the same keys, and the run replays', () => {
    const session = fed[6]!
    const a = JSON.stringify(toolOffers(session, 25))
    const b = JSON.stringify(toolOffers(session, 25))
    expect(a).toBe(b)
    const once = submitMeeting(session, { actions: [], communication: null })
    const twice = submitMeeting(session, { actions: [], communication: null })
    expect(once.ok && twice.ok && JSON.stringify(once.session.state.latent) === JSON.stringify(twice.session.state.latent)).toBe(true)
  })

  it('opens a fork at the bank failure whose outcomes are far apart', () => {
    const fork = decisiveFork(fed[0]!, 0)
    expect(fork).not.toBeNull()
    expect(fork!.options.map((option) => option.id)).toEqual(['lend', 'buy', 'let'])
    const outcomes = fork!.options.map((option) => option.outcome)
    expect(Math.max(...outcomes) - Math.min(...outcomes)).toBeGreaterThan(10)
    // Letting markets sort it out leaves the banks the most strained.
    expect(fork!.options.find((option) => option.id === 'let')!.outcome).toBe(Math.max(...outcomes))
  })

  it('opens no fork at a meeting without a financial crisis', () => {
    const quiet = fed.filter((session) => session.majorEvent === null && session.minorEvents.every((event) => event.eventId !== 'sovereign_repricing'))
    expect(quiet.length).toBeGreaterThan(0)
    for (const session of quiet) expect(decisiveFork(session, 0)).toBeNull()
  })
})
