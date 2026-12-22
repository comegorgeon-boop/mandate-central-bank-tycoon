import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION, createRunConfig, orientation, startRun, submitMeeting, type SeriesAttribution } from '../../simulation/index.ts'
import { tradeOffWords, decisiveFork } from '../../simulation/policy/toolOffers.ts'
import { repeatedTitle } from '../../simulation/events/resolveEvent.ts'
import { DRIVER } from '../../simulation/politics/pressure.ts'
import { toolkitPackage } from '../../simulation/policy/toolkitRule.ts'
import { alsoWords, counterfactualLine } from './counterfactualLine.ts'
import { credibilityWhy } from './QuickMeeting.tsx'

/** Tester round 10's mandate fixes (QUESTIONS #73), one test each. */

const att = (seriesId: SeriesAttribution['seriesId'], total: number): SeriesAttribution => ({
  seriesId,
  label: seriesId === 'core_inflation' ? 'Core inflation' : 'Unemployment rate',
  unit: '%',
  decimals: 1,
  actual: 3 + total,
  counterfactual: 3,
  total,
  byLever: {},
})

describe('Your policy leads on what it moved most (#73, item 1)', () => {
  it('leads on unemployment when it moved more than inflation, and names inflation in words', () => {
    const line = counterfactualLine([att('core_inflation', -0.1), att('unemployment', 0.6)], 10)
    expect(line?.figure?.series).toBe('unemployment rate')
    expect(alsoWords(line)).toBe('')
    const both = counterfactualLine([att('core_inflation', -0.3), att('unemployment', 0.6)], 10)
    expect(alsoWords(both)).toBe("; inflation without energy lower than doing nothing's")
  })
  it('keeps inflation on a printed tie', () => {
    expect(counterfactualLine([att('core_inflation', -0.42), att('unemployment', 0.38)], 10)?.figure?.series).toBe('inflation without energy')
  })
})

describe('the crisis fork tells its answers apart (#73, item 3)', () => {
  it('words each trade-off from the engine’s two-year difference', () => {
    expect(tradeOffWords('buy', { core: 0.8, unemployment: -0.8 })).toMatch(/inflation higher/)
    expect(tradeOffWords('lend', { core: 0.01, unemployment: -0.02 })).toMatch(/barely move/)
    expect(tradeOffWords('let', { core: -0.2, unemployment: 0.3 })).toMatch(/out of work/)
  })
  it('gives lending and buying different two-year prices wherever a fork opens', () => {
    let forks = 0
    for (let s = 0; s < 4 && forks < 3; s += 1) {
      let session = startRun(createRunConfig({ institution: 'fed', difficulty: 'medium', seed: `fork-${s}`, simulationVersion: SIMULATION_VERSION }))
      for (let m = 0; m < 64 && session.outcome.status === 'active' && forks < 3; m += 1) {
        const fork = decisiveFork(session, 0)
        if (fork !== null) {
          const lend = fork.options.find((o) => o.id === 'lend')
          const buy = fork.options.find((o) => o.id === 'buy')
          if (lend !== undefined && buy !== undefined) {
            forks += 1
            expect(buy.later.core - lend.later.core).toBeGreaterThan(0.2)
            expect(buy.tradeOff).not.toBe(lend.tradeOff)
          }
        }
        const r = submitMeeting(session, toolkitPackage(session, 'fed', 'medium'))
        if (!r.ok) break
        session = r.session
      }
    }
    expect(forks).toBeGreaterThan(0)
  }, 60_000)
})

describe('words that agreed with nothing (#73, items 5–7)', () => {
  it('names why credibility falls when energy keeps inflation off target', () => {
    const config = createRunConfig({ institution: 'fed', difficulty: 'medium', seed: 'c', simulationVersion: SIMULATION_VERSION })
    expect(credibilityWhy({ inflationHeadline: 4.5, inflationCore: 2.1 }, 90, 10, config)).toBe(': energy, unexplained')
    expect(credibilityWhy({ inflationHeadline: 4.5, inflationCore: 2.1 }, 90, 10, config, true)).toBe(': energy, explained')
    expect(credibilityWhy({ inflationHeadline: 2.0, inflationCore: 2.0 }, 60, 10, config)).toBe(': belief in the target')
    expect(credibilityWhy({ inflationHeadline: 2.0, inflationCore: 2.0 }, 99, 4, config)).toBe('')
  })
  it('says the hearing’s rule, and no longer that nobody hands you a score', () => {
    const config = createRunConfig({ institution: 'fed', difficulty: 'medium', seed: 'c', simulationVersion: SIMULATION_VERSION })
    const text = JSON.stringify(orientation(config))
    expect(text).toMatch(/your credibility must clear a bar/)
    expect(text).not.toMatch(/Nobody hands you a target score/)
  })
  it('does not call political pressure "quiet times"', () => {
    expect(DRIVER.calm.word).not.toMatch(/quiet/)
  })
  it('marks a recurring headline', () => {
    expect(repeatedTitle('A rout', 0)).toBe('A rout')
    expect(repeatedTitle('A rout', 1)).toBe('A rout, again')
    expect(repeatedTitle('A rout', 2)).toBe('A rout, for a third time')
    expect(repeatedTitle('A rout', 6)).toBe('A rout, for a seventh time')
    expect(repeatedTitle('A rout', 12)).toBe('A rout, once more')
  })
})
