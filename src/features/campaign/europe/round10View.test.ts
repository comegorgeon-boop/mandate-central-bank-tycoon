/**
 * Build Europe's screens after tester round 10 (QUESTIONS #74): one sign convention for a no, the model's gaps
 * said on the years' chart, the recap's verdict on the final screen's arithmetic.
 */
import { describe, expect, it } from 'vitest'
import { EUROPE_STOPS, departuresFromHistory, playBy, adviserDecision, wholePoints, type EuropeDecision, type StopView } from '../../../simulation/index.ts'
import { eraDecisions, modelNote, refusalFigure, refusalTitle } from './BuildEurope.tsx'

describe('a no, in its own words', () => {
  it('never a signed figure "against passing": the road that did not happen, worse or better', () => {
    expect(refusalFigure(54)).toBe('had it passed, 54 points worse')
    expect(refusalFigure(-12)).toBe('had it passed, 12 points better')
    expect(refusalFigure(0.3)).toBe('had it passed, about the same')
    expect(refusalTitle('better')).toBe('What the no spared you')
    expect(refusalTitle('worse')).toBe('What the no cost')
  })

  it('the recap rows never print "against passing"', () => {
    const refuse = (v: StopView): EuropeDecision => (v.stop.id === 'maastricht' ? { stop: v.stop.id, cards: ['euro', 'union'] } : adviserDecision(v))
    const run = playBy('r10v', refuse, 1991)
    for (const row of eraDecisions(run, 1991, 2024)) expect(row.what).not.toMatch(/against passing/)
  }, 120_000)
})

describe('the recap’s verdict is the final screen’s era row', () => {
  it('the era’s points are the departures of its years, rounded as the final rounds them', () => {
    const run = playBy('r10w', adviserDecision, 1950)
    const items = departuresFromHistory(run).items
    const era = items.filter((d) => d.stop.year <= 1990).reduce((a, d) => a + wholePoints(d.points), 0)
    // The same computation on the run cut at 1990 (the recap is shown before the later decisions exist).
    const cut = { ...run, decisions: run.decisions.filter((d) => (EUROPE_STOPS.find((s) => s.id === d.stop)?.year ?? 9999) <= 1990) }
    const early = departuresFromHistory(cut).items.filter((d) => d.stop.year <= 1990).reduce((a, d) => a + wholePoints(d.points), 0)
    expect(early).toBe(era)
  }, 120_000)
})

describe('what the chart leaves out', () => {
  it('the 1950s, Denmark and Ireland, Sweden', () => {
    expect(modelNote(1950, 1954)).toMatch(/calm 1950/)
    expect(modelNote(1970, 1979)).toMatch(/Denmark and Ireland/)
    expect(modelNote(1992, 1998)).toMatch(/Sweden/)
    expect(modelNote(2008, 2010)).toBeNull()
  })
})
