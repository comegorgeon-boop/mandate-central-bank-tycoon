// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { LAUNCH_ARCHITECTURE as L } from './architecture.ts'
import {
  STOPS,
  adviserDecision,
  applyCards,
  cardAvailable,
  cardsOf,
  historyDecision,
  historyRun,
  nextStop,
  playBy,
  playEurope,
  previewOf,
  remedies,
  scoreOfRun,
  toggleCard,
  voteAt,
  type EuropeRun,
} from './europe.ts'
import { BEFORE_MAASTRICHT } from './support.ts'

const SEEDS = Array.from({ length: 20 }, (_, i) => `europe-${i}`)
const stop = (id: string) => STOPS.find((s) => s.id === id)!

describe('the stops, 1990 to 2024 (CAMPAGNE-EUROPE parts 2 and 9)', () => {
  it('stop at every crisis and key moment, 2005, 2008, 2012, 2015 and 2016 included, in order', () => {
    const years = STOPS.map((s) => s.year)
    expect([...years].sort((a, b) => a - b)).toEqual(years)
    for (const year of [1992, 1993, 1997, 1998, 2001, 2005, 2008, 2010, 2012, 2015, 2016, 2020, 2022, 2024]) {
      expect(years).toContain(year)
    }
  })

  it('put three to six cards of their own on the table, plus political union and nothing', () => {
    for (const s of STOPS) {
      expect(s.cards.length).toBeLessThanOrEqual(6)
      expect(cardsOf(s).length).toBeGreaterThanOrEqual(3)
      expect(cardsOf(s).some((c) => c.kind === 'union')).toBe(true)
      expect(cardsOf(s).some((c) => c.kind === 'nothing')).toBe(true)
    }
  })

  it('mark what history chose, and say it in one line', () => {
    for (const s of STOPS) {
      expect(s.cards.filter((c) => c.history === true).length).toBeGreaterThan(0)
      expect(s.record.length).toBeGreaterThan(10)
    }
  })

  it('let several cards be signed; a group keeps one; "nothing" clears the rest', () => {
    const pact = stop('pact')
    let selected = toggleCard(pact, [], 'pact')
    selected = toggleCard(pact, selected, 'mobility')
    expect(selected.sort()).toEqual(['mobility', 'pact'])
    expect(toggleCard(pact, selected, 'strict').sort()).toEqual(['mobility', 'strict'])
    expect(toggleCard(pact, selected, 'nothing')).toEqual(['nothing'])
    expect(toggleCard(pact, ['nothing'], 'pact')).toEqual(['pact'])
  })

  it('hide a card that would change nothing on what stands', () => {
    const euro = cardsOf(stop('ems')).find((c) => c.id === 'euro-now')!
    expect(cardAvailable(euro, BEFORE_MAASTRICHT)).toBe(true)
    expect(cardAvailable(euro, L)).toBe(false)
    expect(applyCards(BEFORE_MAASTRICHT, [euro]).nationalCurrency).toBe(0)
  })
})

describe('a run, stop by stop', () => {
  it('without the euro, the euro’s own stops are not played', () => {
    const run = playBy('no-euro', (view) => ({ stop: view.stop.id, cards: ['nothing'] }))
    const played = run.decisions.map((d) => d.stop)
    expect(played).not.toContain('entry')
    expect(played).not.toContain('greece')
    expect(played).not.toContain('greece-again')
    expect(playEurope(run).outcome.years.every((y) => y.currency === 'national')).toBe(true)
  })

  it('the 2016 stop comes only when British support has collapsed', () => {
    for (const seed of SEEDS.slice(0, 8)) {
      const run = historyRun(seed)
      const shown = run.decisions.some((d) => d.stop === 'brexit')
      const road = playEurope(run, 2015)
      expect(shown).toBe((road.final.support.uk ?? 100) < 44)
    }
  })

  it('a stop opens on the union of its year, and previews what each country is asked', () => {
    const view = nextStop({ seed: 's', decisions: [] })!
    expect(view.stop.id).toBe('maastricht')
    expect(view.state.members).toContain('uk')
    expect(view.window.kinds).toEqual([])
    const preview = previewOf(view, ['euro', 'opt-outs'])
    expect(preview.treaty).toBe(true)
    expect(preview.odds.find((o) => o.polity === 'uk')?.cost).toBeLessThan(preview.odds.find((o) => o.polity === 'fr')?.cost ?? 0)
    expect(previewOf(view, ['nothing']).odds).toEqual([])
  })

  it('a no at the vote offers the ways out, an opt-out only for a small country', () => {
    let found = false
    for (const seed of SEEDS) {
      const run: EuropeRun = { seed, decisions: [{ stop: 'maastricht', cards: ['euro', 'cohesion'] }] }
      const vote = voteAt(run, 'maastricht')
      if (vote === null || vote.step.passed) continue
      found = true
      const small = vote.step.result.blockers.every((id) => id === 'dk' || id === 'ie')
      expect(remedies(vote.step).includes('optOut')).toBe(small)
      expect(remedies(vote.step)).toContain('revote')
    }
    expect(found).toBe(true)
  })

  it('is seeded: one seed, one road', () => {
    expect(scoreOfRun(historyRun('same'))).toBe(scoreOfRun(historyRun('same')))
  })

  it('a political union proposed at Maastricht almost never passes', () => {
    const passed = SEEDS.filter((seed) => voteAt({ seed, decisions: [{ stop: 'maastricht', cards: ['euro', 'union'] }] }, 'maastricht')?.step.passed).length
    expect(passed / SEEDS.length).toBeLessThan(0.15)
  })
})

describe('difficulty and the roads (parts 6 and 7)', () => {
  it('easy: following the adviser beats history on every seed', () => {
    for (const seed of SEEDS) {
      expect(scoreOfRun(playBy(seed, adviserDecision))).toBeLessThan(scoreOfRun(historyRun(seed)))
    }
  })

  it('history’s own cards keep the union together on most seeds', () => {
    const broken = SEEDS.filter((seed) => playEurope(historyRun(seed)).outcome.broken).length
    expect(broken / SEEDS.length).toBeLessThan(0.2)
  })

  it('every stop’s history decision is a valid pick of its own cards', () => {
    for (const s of STOPS) {
      const decision = historyDecision(s)
      for (const id of decision.cards) expect(cardsOf(s).some((c) => c.id === id)).toBe(true)
    }
  })
})
