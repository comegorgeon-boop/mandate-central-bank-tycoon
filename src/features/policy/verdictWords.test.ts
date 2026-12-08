// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  createRunConfig,
  inflationTargetFor,
  sustainableRateFor,
  SIMULATION_VERSION,
  type IndicatorObservation,
  type ObservationSet,
  type SeriesId,
} from '../../simulation/index.ts'
import { meetingVerdict } from '../meeting/verdict.ts'
import { verdictWords } from './verdictWords.ts'

/**
 * The tag beside the effect screen's lamp names what moved, so it cannot say
 * "closer to your goal" next to an inflation figure that held without saying
 * which figure got closer — and it never disagrees with the lamp.
 */

function indicator(seriesId: SeriesId, value: number): IndicatorObservation {
  return {
    seriesId,
    label: seriesId,
    unit: '%',
    definition: 'definition',
    meaning: 'meaning',
    category: 'official_statistic',
    value,
    previous: value,
    revision: null,
    publicationLagMeetings: 1,
    trend: [value],
    uncertainty: 0.2,
    missing: false,
  }
}

function observation(values: Partial<Record<SeriesId, number>>): ObservationSet {
  const indicators: Partial<Record<SeriesId, IndicatorObservation>> = {}
  for (const [id, value] of Object.entries(values)) indicators[id as SeriesId] = indicator(id as SeriesId, value)
  return { meetingIndex: 3, indicators, forecasts: [], newswire: [], clues: [], taylorBenchmark: 3, diagnosis: null, area: null }
}

const config = createRunConfig({ institution: 'fed', difficulty: 'easy', seed: 'WORDS', simulationVersion: SIMULATION_VERSION })
const target = inflationTargetFor(config)
const natural = sustainableRateFor(config)

describe('the effect verdict names what moved', () => {
  it('says unemployment when only unemployment got closer, core inflation held', () => {
    const before = observation({ headline_inflation: target + 1, core_inflation: 3, unemployment: natural + 1 })
    const after = observation({ headline_inflation: target + 1, core_inflation: 3, unemployment: natural + 0.6 })
    expect(meetingVerdict(before, after, config)).toBe('better')
    expect(verdictWords(before, after, config)).toBe('jobs closer to target')
  })

  it('calls headline inflation by the name that sets it apart from the big figure', () => {
    const before = observation({ headline_inflation: target + 1, unemployment: natural })
    const after = observation({ headline_inflation: target + 1.4, unemployment: natural })
    expect(meetingVerdict(before, after, config)).toBe('worse')
    expect(verdictWords(before, after, config)).toBe('inflation with energy further from target')
  })

  it('names both sides of a mixed meeting', () => {
    const before = observation({ headline_inflation: target + 1, unemployment: natural + 1 })
    const after = observation({ headline_inflation: target + 0.5, unemployment: natural + 1.5 })
    expect(meetingVerdict(before, after, config)).toBe('mixed')
    expect(verdictWords(before, after, config)).toBe('inflation with energy closer, jobs further')
  })

  it('names both when both got closer, and says nothing moved under the noise', () => {
    const before = observation({ headline_inflation: target + 1, unemployment: natural + 1 })
    expect(verdictWords(before, observation({ headline_inflation: target + 0.5, unemployment: natural + 0.5 }), config)).toBe(
      'jobs and inflation with energy closer to target',
    )
    expect(verdictWords(before, observation({ headline_inflation: target + 0.98, unemployment: natural + 1.02 }), config)).toBe('no clear change yet')
  })
})

describe('a move inside the landing zone is on target, not closer or further', () => {
  it('reads 4.2 to 4.1 against a 4.2 sustainable rate as on target, in the tag and the lamp', () => {
    // Round 4: "jobs further" beside a jobs gauge saying "on target".
    const before = observation({ headline_inflation: target + 2, unemployment: natural })
    const after = observation({ headline_inflation: target + 1.5, unemployment: natural - 0.1 })
    expect(verdictWords(before, after, config)).toBe('inflation with energy closer to target')
    expect(meetingVerdict(before, after, config)).toBe('better')
  })

  it('says both on target when both stayed in their zones', () => {
    const before = observation({ headline_inflation: target + 0.3, unemployment: natural + 0.2 })
    const after = observation({ headline_inflation: target - 0.2, unemployment: natural - 0.3 })
    expect(verdictWords(before, after, config)).toBe('both on target')
    expect(meetingVerdict(before, after, config)).toBe('mixed')
  })
})
