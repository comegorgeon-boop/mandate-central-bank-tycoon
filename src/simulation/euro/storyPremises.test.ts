import { describe, expect, it } from 'vitest'
import {
  STOPS,
  cardsOn,
  historyDecision,
  historyRun,
  momentOf,
  playBy,
  weightiestChoices,
  type EuropeDecision,
  type StopView,
} from './europe.ts'

/**
 * Later stops read what the player built (a naive playtester's report, Dec
 * 2026): a card or a moment never presupposes an outcome the player changed.
 */

/** History's road, except where the player chose otherwise; every view opened on the way. */
function road(seed: string, start: 1950 | 1991, overrides: Readonly<Record<string, Omit<EuropeDecision, 'stop'>>>) {
  const views: StopView[] = []
  const run = playBy(
    seed,
    (view) => {
      views.push(view)
      const own = overrides[view.stop.id]
      return own === undefined ? historyDecision(view.stop, view.facts) : { stop: view.stop.id, ...own }
    },
    start,
  )
  const text = (view: StopView): string => [momentOf(view), ...cardsOn(view).flatMap((c) => [c.label, c.brings, c.costs])].join(' ')
  return { run, views, at: (id: string) => views.find((v) => v.stop.id === id), text }
}

const SEEDS = ['a', 'b', 'c', 'd', 'e', 'f']

describe('the story follows the player’s choices', () => {
  it('Greece kept out of the euro in 2001: no “Greece keeps / leaves the euro” in 2015', () => {
    let played = 0
    for (const seed of SEEDS) {
      const r = road(seed, 1991, { greece: { cards: ['refuse'] } })
      // On some seeds Maastricht fails and there is no euro to keep Greece out of.
      if (!r.run.decisions.some((d) => d.stop === 'greece')) continue
      played += 1
      expect(r.at('greece-again')).toBeUndefined()
      for (const view of r.views) {
        expect(r.text(view)).not.toMatch(/Greece keeps the euro|Greece leaves the euro/)
      }
    }
    expect(played).toBeGreaterThan(0)
  })

  it('Greece admitted: the 2015 stop is still played on history’s road', () => {
    const played = SEEDS.filter((seed) => road(seed, 1991, {}).at('greece-again') !== undefined)
    expect(played.length).toBeGreaterThan(0)
  })

  it('Greece kept waiting in 1979: Greece never asks for the euro', () => {
    const r = road('a', 1950, { 'monetary-system': { cards: ['anchored', 'greece-later'] } })
    expect(r.at('greece')).toBeUndefined()
    expect(r.at('greece-again')).toBeUndefined()
  })

  it('a European army that passed: no “army’s failure” in 1957, and when it failed, the record says so', () => {
    let passed = 0
    let failed = 0
    for (let i = 0; i < 30; i += 1) {
      const r = road(`army-${i}`, 1950, { edc: { cards: ['army'], onRefusal: 'revote' } })
      const rome = r.at('rome')
      if (rome === undefined) continue
      if (rome.facts.political) {
        passed += 1
        expect(momentOf(rome)).not.toMatch(/failure/)
      } else {
        failed += 1
        expect(momentOf(rome)).toMatch(/army’s failure/)
      }
    }
    expect(passed).toBeGreaterThan(0)
    expect(failed).toBeGreaterThan(0)
  }, 60_000)

  it('no army proposed: no failure to speak of', () => {
    const r = road('a', 1950, { edc: { cards: ['nato'] } })
    expect(momentOf(r.at('rome')!)).not.toMatch(/failure/)
  })

  it('political union signed in 1950: the army stop is not offered', () => {
    for (let i = 0; i < 30; i += 1) {
      const r = road(`union-${i}`, 1950, { schuman: { cards: ['coal', 'union'], onRefusal: 'revote' } })
      const edc = r.at('edc')
      const rome = r.at('rome')!
      if (rome.facts.political) {
        expect(edc).toBeUndefined()
        return
      }
    }
    throw new Error('political union never passed in 30 seeds')
  })

  it('Britain in from 1958: no Britain asking to join in 1972, no card keeping it out', () => {
    for (const seed of SEEDS) {
      const r = road(seed, 1950, { rome: { cards: ['common-market', 'with-britain'] } })
      const snake = r.at('snake')!
      expect(snake.facts.members).toContain('uk')
      expect(momentOf(snake)).not.toMatch(/Britain/)
      expect(momentOf(snake)).toMatch(/Ireland and Denmark ask to join/)
      const ids = cardsOn(snake).map((c) => c.id)
      expect(ids).not.toContain('no-enlargement')
      expect(ids).toContain('no-enlargement-two')
    }
  })

  it('on history’s road the record’s moments stand unchanged', () => {
    const r = road('a', 1950, {})
    expect(momentOf(r.at('snake')!)).toBe('The currencies float. Britain, Ireland and Denmark ask to join.')
    expect(momentOf(r.at('rome')!)).toBe('After the army’s failure, the founders try again through the economy.')
    expect(momentOf(r.at('maastricht')!)).toBe('Germany is reunited. Twelve governments meet at Maastricht in December 1991 and sign in February 1992: they decide what Europe becomes.')
    expect(momentOf(r.at('ems')!)).toMatch(/The pound and the lira/)
  })

  it('Britain kept out in 1972: no pound in the band, no London opt-out, no British question', () => {
    const r = road('a', 1950, { snake: { cards: ['band', 'funds', 'no-enlargement'] } })
    expect(momentOf(r.at('ems')!)).not.toMatch(/pound/)
    expect(cardsOn(r.at('maastricht')!).map((c) => c.id)).not.toContain('opt-outs')
    expect(cardsOn(r.at('maastricht')!).map((c) => c.id)).not.toContain('opt-out-uk')
    expect(momentOf(r.at('maastricht')!)).not.toMatch(/Twelve/)
    expect(r.at('brexit')).toBeUndefined()
  })

  it('currencies left to float in 1979: no band to be forced out of, no bands to widen', () => {
    for (const seed of SEEDS) {
      const r = road(seed, 1950, { 'monetary-system': { cards: ['float'] } })
      const ems = r.at('ems')
      if (ems === undefined) continue
      if (ems.facts.money !== 'float') continue
      expect(momentOf(ems)).not.toMatch(/band/)
      expect(cardsOn(ems).map((c) => c.id)).not.toContain('bands')
    }
  })

  it('without the euro, no card names the ECB', () => {
    const r = road('a', 1991, { maastricht: { cards: ['cohesion'] } })
    for (const view of r.views.filter((v) => v.stop.year >= 1999)) {
      expect(view.facts.euro).toBe(false)
      expect(r.text(view)).not.toMatch(/ECB/)
    }
  })

  it('the premises are declared on the cards themselves', () => {
    const gated = STOPS.flatMap((s) => s.cards.filter((c) => c.when !== undefined).map((c) => `${s.id}/${c.id}`))
    expect(gated.length).toBeGreaterThan(10)
  })
})

describe('the choices that moved the score', () => {
  it('history’s own road has none', () => {
    expect(weightiestChoices(historyRun('a', 1991))).toEqual([])
  })

  it('names at most three, the largest first, deterministically', () => {
    const r = road('a', 1991, { greece: { cards: ['refuse'] }, pact: { cards: ['strict'] }, crash: { cards: ['banking'] }, debt: { cards: ['eurobonds'] } })
    const once = weightiestChoices(r.run)
    const twice = weightiestChoices(r.run)
    expect(once.map((w) => [w.stop.id, w.points])).toEqual(twice.map((w) => [w.stop.id, w.points]))
    expect(once.length).toBeGreaterThan(0)
    expect(once.length).toBeLessThanOrEqual(3)
    for (let i = 1; i < once.length; i += 1) expect(Math.abs(once[i - 1]!.points)).toBeGreaterThanOrEqual(Math.abs(once[i]!.points))
    for (const w of once) expect(['greece', 'pact', 'crash', 'debt']).toContain(w.stop.id)
  })
})
