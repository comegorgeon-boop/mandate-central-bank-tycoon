// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { runHistory } from './history.ts'
import { HISTORICAL_CHOICES, REFERENCE_STRATEGIES } from './strategies.ts'
import { lessonsOf, type LessonId } from './lessons.ts'
import { TREATY_TABLES, eraEnd } from './tables.ts'

const none = { federalBudget: 0, unemploymentReinsurance: 0 }

function campaign(outcome = runHistory(HISTORICAL_CHOICES)) {
  const named = new Set<LessonId>()
  return TREATY_TABLES.map((table, index) => {
    const lessons = lessonsOf(outcome, table.year, eraEnd(index), none, named)
    lessons.forEach((lesson) => named.add(lesson.id))
    return lessons
  })
}

describe('theories, named after they are lived', () => {
  it('names Walters in the boom and the crisis mechanisms in the crisis', () => {
    const eras = campaign()
    expect(eras[0].map((l) => l.id)).toContain('walters')
    const crisis = eras.slice(3, 6).flat().map((l) => l.id)
    expect(crisis).toEqual(expect.arrayContaining(['credit_boom', 'doom_loop', 'fragility']))
  })

  it('names each theory once in a campaign', () => {
    const ids = campaign().flat().map((l) => l.id).filter((id) => id !== 'exit_cost')
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('names the cost of leaving when a member leaves, and only then', () => {
    expect(campaign().flat().some((l) => l.id === 'exit_cost')).toBe(false)
    expect(campaign(runHistory(REFERENCE_STRATEGIES.naive)).flat().some((l) => l.id === 'exit_cost')).toBe(true)
  })

  it('quotes this run’s figures and no real person', () => {
    for (const lesson of campaign().flat()) {
      expect(lesson.line).toMatch(/\d/)
      expect(lesson.line).not.toMatch(/["“”]/)
    }
  })
})

describe('imbalances (PROGRAMME, era 3)', () => {
  it('names the price drift between members before the crash, with this run’s figures', () => {
    const outcome = runHistory(HISTORICAL_CHOICES)
    const lesson = lessonsOf(outcome, 2004, 2007, { federalBudget: 0, unemploymentReinsurance: 0 }).find((l) => l.id === 'imbalances')
    expect(lesson?.line).toMatch(/Spain.*Germany/)
  })
})

describe('a Europe that kept its national currencies', () => {
  it('lives no theory of one currency: only the credit boom and the doom loop can be named', () => {
    const national = runHistory({
      ...HISTORICAL_CHOICES,
      timeline: HISTORICAL_CHOICES.timeline.map((t) => ({ ...t, architecture: { ...t.architecture, nationalCurrency: 1 } })),
    })
    expect(national.years.every((y) => y.currency === 'national')).toBe(true)
    const ids = campaign(national).flat().map((l) => l.id)
    for (const id of ids) expect(['credit_boom', 'doom_loop']).toContain(id)
  })
})
