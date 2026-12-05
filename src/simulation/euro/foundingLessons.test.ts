import { describe, expect, it } from 'vitest'
import { adviserDecision, historyRun, playBy, playEurope, type EuropeDecision, type StopView } from './europe.ts'
import { foundingLessons } from './foundingLessons.ts'

describe('the founding era’s theories, named after they are lived', () => {
  it('history’s EMS: realignments under controls, then credibility borrowed from the mark', () => {
    const ids = foundingLessons(playEurope(historyRun('a', 1950)).founding!.outcome).map((l) => l.id)
    expect(ids).toContain('credibility')
    expect(ids).toContain('realignments')
    expect(ids).not.toContain('barro_gordon')
    // Bretton Woods exported the dollar's inflation until 1971.
    expect(ids).toContain('triffin')
  })

  it('floating through the 1970s and 1980s names Barro and Gordon, with the run’s own inflation', () => {
    const float = (v: StopView): EuropeDecision => ({ stop: v.stop.id, cards: v.stop.id === 'snake' ? ['funds'] : v.stop.id === 'monetary-system' ? ['float'] : adviserDecision(v).cards, onRefusal: 'optOut' })
    const lessons = foundingLessons(playEurope(playBy('a', float, 1950)).founding!.outcome)
    expect(lessons[0].id).toBe('barro_gordon')
    expect(lessons[0].line).toMatch(/reached \d+ % in 19\d\d/)
    expect(lessons.map((l) => l.id)).not.toContain('credibility')
  })
})
