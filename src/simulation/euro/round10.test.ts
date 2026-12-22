/**
 * Build Europe after tester round 10 (QUESTIONS #74): the contradictions the testers read, held fixed.
 */
import { describe, expect, it } from 'vitest'
import { adviserDecision, brexitMoment, cardsOn, momentOf, nextStop, playBy, type EuropeDecision, type EuropeRun, type StopView } from './europe.ts'
import { BAND_CHAPTERS, adviserStory } from './band.ts'
import { choiceLine, packageOutlook, swingCause } from './consequences.ts'
import { SUPPORT } from './support.ts'

const britainEarly = (v: StopView): EuropeDecision => {
  const d = adviserDecision(v)
  return v.stop.id === 'rome' ? { ...d, cards: [...d.cards.filter((c) => c !== 'nothing'), 'with-britain'] } : d
}

describe('one sign convention: points are points, output is %', () => {
  it('a swing names its cause in % of output, never "points of it", and says why the score differs where it does', () => {
    let seen = 0
    for (const seed of ['r10a', 'r10b', 'r10c']) {
      const run = playBy(seed, britainEarly, 1950)
      for (const year of [1972, 1978, 1985, 1990]) {
        const swing = swingCause(run, year)
        if (swing === null) continue
        expect(swing.text).not.toMatch(/points of it/)
        if (swing.cause === null) continue
        seen += 1
        expect(swing.text).toMatch(/alone makes \d+\u00a0% of it/)
        if (Math.sign(swing.cause.score) !== Math.sign(swing.rel) && Math.round(swing.cause.score) !== 0) expect(swing.text).toMatch(/It still scores [+−]\d+ on your final score/)
      }
    }
    expect(seen).toBeGreaterThan(0)
  }, 120_000)

  it('a decision worth a point or two is said as small, with its sign, never "about the same on every reading"', () => {
    for (const seed of ['r10d', 'r10e']) {
      const run = playBy(seed, adviserDecision, 1991)
      run.decisions.forEach((_, index) => {
        const line = choiceLine(run, index)
        if (line === null) return
        expect(line.text).not.toMatch(/About the same as history’s choice, on every reading/)
      })
    }
  }, 120_000)
})

describe('texts for the road built', () => {
  it('the 2016 stop says British support as it stands and the model’s rule, not "collapsed"', () => {
    const run = playBy('r10f', britainEarly, 1950)
    for (let i = 0; i < run.decisions.length; i += 1) {
      const view = nextStop({ ...run, decisions: run.decisions.slice(0, i) })
      if (view?.stop.id !== 'brexit') continue
      const moment = momentOf(view)
      expect(moment).toBe(brexitMoment(view))
      expect(moment).toContain(String(Math.round(view.state.support.uk ?? 0)))
      expect(moment).toContain(String(SUPPORT.exitTrigger))
      expect(moment).not.toMatch(/collapsed/)
    }
  }, 120_000)

  it('1993 under capital controls does not say speculators test the franc', () => {
    const controls = (v: StopView): EuropeDecision => {
      const d = adviserDecision(v)
      const cards = cardsOn(v).map((c) => c.id)
      // Refuse free capital wherever a table offers it.
      const free = d.cards.filter((c) => !/capital/.test(c) || c === 'capital-one')
      return cards.includes('capital-one') ? { ...d, cards: free.length === 0 ? ['nothing'] : free } : { ...d, cards: d.cards.filter((c) => c !== 'capital') }
    }
    const run: EuropeRun = playBy('r10g', controls, 1950)
    const index = run.decisions.findIndex((d) => d.stop === 'ems')
    if (index === -1) return
    const view = nextStop({ ...run, decisions: run.decisions.slice(0, index) })!
    if (view.facts.capitalFree === false) expect(momentOf(view)).not.toMatch(/speculators test the franc/)
  }, 120_000)

  it('a key’s stake names only economies at the table: no Greece or Spain in 1950', () => {
    const view = nextStop({ seed: 'r10h', decisions: [], start: 1950 })!
    expect(view.stop.id).toBe('schuman')
    for (const card of cardsOn(view)) {
      if (card.kind === 'nothing') continue
      const outlook = packageOutlook(view, { seed: 'r10h', decisions: [], start: 1950 }, [card.id])
      for (const gap of [outlook.risk, outlook.upside]) if (gap !== null && gap.id !== undefined) expect(['gr', 'es']).not.toContain(gap.id)
    }
  }, 120_000)
})

describe('the band game says what the adviser did', () => {
  it('one sentence per chapter: how it handled the band, never a negative rate inside a band it left', () => {
    for (const chapter of Object.values(BAND_CHAPTERS)) {
      const story = adviserStory(chapter)
      expect(story.text).toMatch(/^The adviser: it (held|left) the band/)
      expect(story.score).toBeGreaterThanOrEqual(0)
    }
  })
})
