// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { LAUNCH_ARCHITECTURE as L } from './architecture.ts'
import {
  STOPS,
  adviserDecision,
  applyCards,
  cardAvailable,
  cardsOf,
  cardsOn,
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
  type EuropeDecision,
  type EuropeRun,
  type StopView,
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
    // A stop may declare variants for roads where a premise changed (Britain already in, no euro):
    // what is on the table on a road is still six at most.
    for (const start of [1950, 1991] as const) {
      playBy('europe-table', (view) => {
        expect(cardsOn(view).filter((c) => c.kind === undefined).length).toBeLessThanOrEqual(6)
        return historyDecision(view.stop, view.facts)
      }, start)
    }
    for (const s of STOPS) {
      expect(s.cards.filter((c) => c.when === undefined).length).toBeLessThanOrEqual(6)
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

  it('a no at the vote offers the ways out, an opt-out only for a small country or one outside the currency model (QUESTIONS #76)', () => {
    let found = false
    for (const seed of SEEDS) {
      const run: EuropeRun = { seed, decisions: [{ stop: 'maastricht', cards: ['euro', 'cohesion'] }] }
      const vote = voteAt(run, 'maastricht')
      if (vote === null || vote.step.passed) continue
      found = true
      const small = vote.step.result.blockers.every((id) => id === 'dk' || id === 'ie' || id === 'uk')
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

  it('from 1950 too, history keeps the union together, and a currency that floated outside the band is no euro opt-out', () => {
    const roads = SEEDS.slice(0, 8).map((seed) => playEurope(historyRun(seed, 1950)))
    expect(roads.filter((r) => r.outcome.broken || r.outcome.exits.length > 0).length).toBeLessThanOrEqual(1)
    for (const r of roads) {
      const euroOuts = r.final.optOuts.filter((o) => o.lever === 'nationalCurrency').map((o) => o.polity)
      expect(euroOuts).not.toContain('gr')
      expect(euroOuts).not.toContain('es')
    }
  }, 60_000)

  it('every stop’s history decision is a valid pick of its own cards', () => {
    for (const s of STOPS) {
      const decision = historyDecision(s)
      for (const id of decision.cards) expect(cardsOf(s).some((c) => c.id === id)).toBe(true)
    }
  })
})

describe('the six roads of part 6, from 1950', () => {
  const seeds = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7']
  type Rule = (v: StopView) => EuropeDecision
  const customsUnion: Rule = (v) => ({ stop: v.stop.id, cards: v.stop.id === 'schuman' ? ['coal'] : v.stop.id === 'rome' ? ['common-market'] : ['nothing'] })
  const bareEuro: Rule = (v) => ({
    stop: v.stop.id,
    // With history's opt-outs for London and Copenhagen: governments sign first, and Britain's
    // would refuse a currency it must share (QUESTIONS #59). Opt-outs are not shock absorbers.
    cards: v.stop.id === 'maastricht' ? ['euro', 'opt-outs', 'opt-out-uk', 'opt-out-dk'] : v.stop.id === 'schuman' ? ['coal'] : v.stop.id === 'rome' ? ['common-market'] : v.stop.id === 'single-act' ? ['market'] : ['nothing'],
    onRefusal: 'optOut',
  })
  const mean = (rule: Rule) => seeds.reduce((s, seed) => s + scoreOfRun(playBy(seed, rule, 1950)), 0) / seeds.length
  const worst2010 = (rule: Rule) =>
    seeds.reduce((s, seed) => {
      const ys = playEurope(playBy(seed, rule, 1950)).outcome.years.filter((y) => y.year >= 2010 && y.year <= 2012)
      return s + ys.reduce((t, y) => t + Math.max(...y.members.filter((m) => m.joined || y.currency === 'national').map((m) => m.unemployment)), 0) / ys.length
    }, 0) / seeds.length

  it('the mastermind beats history clearly; the customs union does worse than it; the bare euro breaks', () => {
    const history = seeds.reduce((s, seed) => s + scoreOfRun(historyRun(seed, 1950)), 0) / seeds.length
    const mastermind = mean(adviserDecision)
    expect(mastermind).toBeLessThan(history - 10)
    expect(mean(customsUnion)).toBeGreaterThan(mastermind)
    // France may say no to the currency in 1992, and since QUESTIONS #59 there is no free second
    // vote: where the euro was signed, it breaks.
    const played = seeds.map((seed) => playEurope(playBy(seed, bareEuro, 1950)))
    const signed = played.filter((r) => r.choices.timeline.some((t) => t.architecture.nationalCurrency === 0))
    expect(signed.length).toBeGreaterThanOrEqual(seeds.length / 2)
    const broke = signed.filter((r) => r.outcome.broken || r.outcome.exits.length > 0).length
    expect(broke).toBeGreaterThanOrEqual(signed.length - 1)
  }, 120_000)

  it('the customs union does better than the bare euro in 2010–12: the course’s lesson, not a bug', () => {
    expect(worst2010(customsUnion)).toBeLessThan(worst2010(bareEuro) - 3)
  }, 120_000)
})

