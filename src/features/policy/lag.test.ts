import { describe, expect, it } from 'vitest'
import { formatMeetings, transmissionLag } from './lag.ts'

describe('transmissionLag', () => {
  it('reports a peak of about one meeting on easy (BRIEF, PHASE 2bis, point 5)', () => {
    expect(transmissionLag('easy').peakMeetings).toBeGreaterThanOrEqual(0.75)
    expect(transmissionLag('easy').peakMeetings).toBeLessThanOrEqual(1.5)
  })

  it('is short on easy and medium and realistic only on hard', () => {
    const easy = transmissionLag('easy')
    const medium = transmissionLag('medium')
    const hard = transmissionLag('hard')

    expect(medium.peakMeetings).toBe(easy.peakMeetings)
    expect(hard.peakMeetings).toBeGreaterThan(4 * medium.peakMeetings)
  })

  it('delivers most of the response after the peak, never before', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const lag = transmissionLag(difficulty)
      expect(lag.spanMeetings).toBeGreaterThan(lag.peakMeetings)
    }
  })
})

describe('formatMeetings', () => {
  it('singularises exactly one meeting', () => {
    expect(formatMeetings(1)).toBe('1 meeting')
    expect(formatMeetings(1.5)).toBe('1.5 meetings')
    expect(formatMeetings(3.25)).toBe('3.3 meetings')
  })
})
