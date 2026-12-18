/**
 * Build Europe after tester round 9 (QUESTIONS #71): the screens' readings.
 */
import { describe, expect, it } from 'vitest'
import { playBy, playEurope, type EuropeDecision, type StopView } from '../../../simulation/index.ts'
import { foundingRecap, historyOn, outputAgainst } from './europeView.ts'
import { eraDecisions, refusalsWord } from './BuildEurope.tsx'

const noBand = (v: StopView): EuropeDecision => ({ stop: v.stop.id, cards: v.stop.id === 'schuman' ? ['coal'] : v.stop.id === 'rome' ? ['common-market'] : v.stop.id === 'cap' ? ['prices'] : ['nothing'] })

describe('the 1990 recap and the refusals, as the screens read them', () => {
  it('the recap’s verdict is output per head against history’s choices, the chips’ own figure', () => {
    const run = playBy('r9v', noBand, 1950)
    const mine = playEurope(run).founding!
    const past = historyOn('r9v', 1950).founding!
    const recap = foundingRecap(mine.outcome, past, mine.standing)
    const output = outputAgainst(mine.outcome, past, 1990)
    expect(recap.text).toMatch(/^By 1990, output per head in your Europe is/)
    expect(recap.good).toBe(Math.round(output) >= 0)
  }, 60_000)

  it('the refusals fold names what the noes did by their signs: two that spared the run are not "Mixed"', () => {
    expect(refusalsWord([{ word: 'better' }, { word: 'better' }])).toBe('Spared you')
    expect(refusalsWord([{ word: 'worse' }, { word: 'better' }])).toBe('Mixed')
    expect(refusalsWord([{ word: 'worse' }])).toBe('Costly')
    expect(refusalsWord([])).toBe('Little')
  })

  it('a refused row names the cards the no took, not those that stood', () => {
    const run = playBy('r9v', noBand, 1950)
    for (const row of eraDecisions(run, 1950, 2024)) if (/refused/.test(row.what)) expect(row.what).toMatch(/^“.+” refused/)
  }, 120_000)
})
