import { describe, expect, it } from 'vitest'
import type { ScoreComponent } from '../../simulation/index.ts'
import { biggestLoss, endingLine, gapTone, gapTones, shocksLid } from './firstScreen.ts'

describe('the gap between with you and doing nothing', () => {
  it('is closer when your path sits nearer the target, further when it sits farther', () => {
    expect(gapTone(2.4, 3.1, 2)).toBe('closer')
    expect(gapTone(5.6, 4.9, 4.4)).toBe('further')
    // Overshooting the other way still counts as further.
    expect(gapTone(1.0, 2.5, 2)).toBe('further')
    expect(gapTone(2.01, 2.08, 2)).toBe('level')
  })

  it('is read column by column', () => {
    expect(gapTones([2, 2.5, 3], [2, 3, 2.5], 2)).toEqual(['level', 'closer', 'further'])
  })
})

describe('the sentence under the lanes', () => {
  const lane = (name: string, you: number, nothing: number, centre: number) => ({
    name,
    withYou: [centre, you],
    without: [centre, nothing],
    centre,
  })

  it('says plainly when a variable ended worse than doing nothing (the judges’ run)', () => {
    const line = endingLine([lane('Inflation', 2.3, 2.9, 2), lane('Unemployment', 5.6, 4.6, 4.4)])
    expect(line.tone).toBe('further')
    expect(line.text).toBe('Unemployment ended worse than doing nothing: further from target.')
  })

  it('names what ended closer, and claims nothing when everything ended level', () => {
    expect(endingLine([lane('Inflation', 2.3, 2.9, 2), lane('Unemployment', 4.5, 4.5, 4.4)]).text).toBe(
      'Inflation ended closer to target than doing nothing.',
    )
    expect(endingLine([lane('Inflation', 9, 9, 2), lane('Unemployment', 4.5, 4.5, 4.4)]).tone).toBe('level')
    // A runaway mandate made a hair better is not told it did well.
    expect(endingLine([lane('Inflation', 14.8, 15, 2), lane('Unemployment', 4.2, 4.0, 4.4)]).text).toBe(
      'Inflation and unemployment ended only slightly closer to target than doing nothing.',
    )
  })
})

describe('the biggest loss', () => {
  const component = (id: string, weight: number, raw: number) =>
    ({ id, label: id, weight, raw, explanation: '' }) as unknown as ScoreComponent

  it('is the objective that cost the most points: weight times what was missed', () => {
    const loss = biggestLoss([component('price', 0.4, 0.8), component('jobs', 0.3, 0.2), component('credibility', 0.1, 0)])
    expect(loss?.id).toBe('jobs')
    expect(biggestLoss([])).toBeNull()
  })
})

describe('the lid of what happened', () => {
  it('counts the big shocks in words, never a figure', () => {
    expect(shocksLid(0)).toBe('no big shock')
    expect(shocksLid(1)).toBe('one big shock')
    expect(shocksLid(3)).toBe('three big shocks')
    expect(shocksLid(40)).toBe('many big shocks')
  })
})
