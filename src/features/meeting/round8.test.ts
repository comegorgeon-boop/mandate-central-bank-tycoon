import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION, createRunConfig, startRun, submitMeeting, inflationTargetFor, type RunSession } from '../../simulation/index.ts'
import { readOrder, zoneSide } from './order.ts'
import { readingWord } from './IntervalPlayer.tsx'
import { ballotWord, trustWord } from './QuickMeeting.tsx'
import { pressQuestion, stanceOf } from './pressConference.ts'

/** The interface contradictions of tester round 8 (QUESTIONS #68), one test each. */

const run = (institution: 'fed' | 'ecb', difficulty: 'medium' | 'hard', seed: string, meetings: number): RunSession[] => {
  let s = startRun(createRunConfig({ institution, difficulty, seed, simulationVersion: SIMULATION_VERSION }))
  const out = [s]
  for (let m = 0; m < meetings; m += 1) {
    const r = submitMeeting(s, { actions: [], communication: null })
    if (!r.ok || r.session.outcome.status !== 'active') break
    s = r.session
    out.push(s)
  }
  return out
}

describe('the order line never contradicts the chip', () => {
  it('orders inflation down only while the chip reads it above its zone, or just back inside it', () => {
    for (const [inst, diff, seed] of [['fed', 'medium', 'R8-A'], ['ecb', 'hard', 'R8-B'], ['fed', 'hard', 'R8-C']] as const) {
      for (const s of run(inst, diff, seed, 20)) {
        const core = s.observation.indicators.core_inflation?.value
        if (core == null) continue
        const side = zoneSide(core, inflationTargetFor(s.state.config))
        const order = readOrder(s).command
        if (/^Bring inflation back down/i.test(order)) expect(side).toBe(1)
        if (/^Get inflation back up/i.test(order)) expect(side).toBe(-1)
        if (/^Keep inflation coming (down|up)/i.test(order)) expect(side).toBe(0)
      }
    }
  })

  it('judges the zone on the printed figure, edges inclusive', () => {
    expect(zoneSide(2.54, 2)).toBe(0)
    expect(zoneSide(2.56, 2)).toBe(1)
    expect(zoneSide(1.46, 2)).toBe(0)
  })
})

describe('the interval says a market against the move as such', () => {
  it('"You cut the rate." is not followed by a bare "Markets now expect a higher rate."', () => {
    expect(readingWord('market_expected_rate', 1, -50)).toContain('despite your cut')
    expect(readingWord('market_expected_rate', -1, -50)).not.toContain('despite')
  })
})

describe('the committee', () => {
  it('a wing within tolerance that wants another move goes along; only the same move is "with you"', () => {
    expect(ballotWord({ preferred: 75, dissents: false }, 25)).toBe('goes along')
    expect(ballotWord({ preferred: 25, dissents: false }, 25)).toBe('with you')
    expect(ballotWord({ preferred: -50, dissents: true }, 25)).toBe('against')
  })
})

describe('the press conference', () => {
  it('a hold is backed or fought by no words', () => {
    expect(stanceOf('hawkish', 0)).toBe('none')
    expect(stanceOf('dovish', 0)).toBe('none')
  })

  it('never asks "gone soft on inflation" with core far below target', () => {
    for (const s of run('fed', 'medium', 'R8-PRESS', 24)) {
      const core = s.observation.indicators.core_inflation?.value
      if (core == null) continue
      for (const move of [-100, -50, 0, 50, 100]) {
        const q = pressQuestion(s, move)
        if (q === null) continue
        if (core < inflationTargetFor(s.state.config) - 1) expect(q.question).not.toContain('gone soft')
        if (move <= 0) expect(q.question).not.toContain('start of more')
      }
    }
  })
})

describe('public trust says why it falls', () => {
  it('names energy when headline runs well above core', () => {
    const config = createRunConfig({ institution: 'ecb', difficulty: 'medium', seed: 'R8-T', simulationVersion: SIMULATION_VERSION })
    expect(trustWord(40, { inflationHeadline: 8, inflationCore: 3, unemployment: 6.6, policyRate: 2 }, config)).toBe('thin: energy prices')
    expect(trustWord(80, { inflationHeadline: 8, inflationCore: 3, unemployment: 6.6, policyRate: 2 }, config)).toBe('strong')
  })
})
