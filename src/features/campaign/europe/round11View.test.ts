/**
 * Build Europe after tester round 11 (QUESTIONS #76): the recap's badge names its cause; the 1990 sentence says one gap.
 */
import { describe, expect, it } from 'vitest'
import { playBy, playEurope, type EuropeDecision, type StopView } from '../../../simulation/index.ts'
import { foundingRecap, historyOn } from './europeView.ts'
import { eraDriver } from './BuildEurope.tsx'

const britain = (v: StopView): EuropeDecision => ({ stop: v.stop.id, cards: v.stop.id === 'schuman' ? ['coal'] : v.stop.id === 'rome' ? ['common-market', 'with-britain'] : v.stop.id === 'cap' ? ['prices'] : ['nothing'] })

describe('the recap after tester round 11', () => {
  it('the 1990 sentence says the market’s gap once, never two "raised it by" figures', () => {
    const run = playBy('r11v', britain, 1950)
    const mine = playEurope(run).founding!
    const recap = foundingRecap(mine.outcome, historyOn('r11v', 1950).founding!, mine.standing)
    expect(recap.text).not.toMatch(/raised it by/)
    expect(recap.text).toMatch(/your market added/)
  }, 60_000)

  it('the badge names the departure that makes at least half of it, with the same sign', () => {
    const item = (year: number, label: string, points: number) => ({ stop: { year }, label, points })
    expect(eraDriver([item(1957, 'Bring Britain in now', 55.2), item(1962, 'Aids', 30)], 89)).toBe('1957 · Bring Britain in now makes +55 of it')
    expect(eraDriver([item(1957, 'A', 30), item(1962, 'B', 30)], 89)).toBeNull()
    expect(eraDriver([item(1957, 'A', -60), item(1962, 'B', 150)], 89)).toBe('1962 · B makes +150 of it')
    expect(eraDriver([item(1957, 'A', 89)], 89)).toBe('all of it from 1957 · A')
    expect(eraDriver([], 0)).toBeNull()
  })
})
