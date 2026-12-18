import { describe, expect, it } from 'vitest'
import { inForce } from './history.ts'
import { lessonsInChain } from './causes.ts'
import { tradeTheory } from './foundingLessons.ts'
import {
  STOPS,
  cardAvailable,
  cardsOf,
  cardsOn,
  historyDecision,
  momentOf,
  oddsWith,
  playBy,
  previewOf,
  toggleCard,
  voteAt,
  type EuropeDecision,
  type EuropeRun,
  type StopView,
} from './europe.ts'
import { NO_ARCHITECTURE } from './architecture.ts'

/**
 * The world remembers what the player built (a naive playtest, Dec 2026,
 * QUESTIONS #55): a political union already holds the federal budget, the
 * common debt and the lender; one money signed in 1970 is not entered again
 * in 1998; majority voting is not offered twice; an exit is told.
 */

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
  const offered = (view: StopView) => cardsOn(view).filter((c) => cardAvailable(c, view.standing, view.founding))
  const text = (view: StopView): string => [momentOf(view), ...offered(view).flatMap((c) => [c.label, c.brings, c.costs])].join(' ')
  return { run, views, at: (id: string) => views.find((v) => v.stop.id === id), offered, text }
}

/** The playtester's choices: political union in 1950, one money in 1970. */
const FEDERAL_MONEY = {
  schuman: { cards: ['coal', 'union'], onRefusal: 'revote' as const },
  edc: { cards: ['army'], onRefusal: 'revote' as const },
  werner: { cards: ['currency-now'], onRefusal: 'revote' as const },
}

describe('a political union already holds what the later cards offer', () => {
  it('in force: a political union brings the federal budget, the common debt and the lender', () => {
    const held = inForce({ ...NO_ARCHITECTURE, politicalUnion: 1 })
    expect(held.federalBudget).toBe(3)
    expect(held.commonDebt).toBe(2)
    expect(held.lastResort).toBe(2)
    expect(inForce(NO_ARCHITECTURE)).toEqual(NO_ARCHITECTURE)
  })

  it('2010 on a federal road: only the cards that still change something are offered, and each moves the forecast', { timeout: 60_000 }, () => {
    let federal = 0
    for (let i = 0; i < 40 && federal < 2; i += 1) {
      const r = road(`fed-${i}`, 1950, FEDERAL_MONEY)
      const debt = r.at('debt')
      if (debt === undefined || !debt.facts.political) continue
      federal += 1
      const ids = r.offered(debt).map((c) => c.id)
      for (const gone of ['esm', 'eurobonds', 'ecb', 'union']) expect(ids).not.toContain(gone)
      expect(ids).toContain('reinsurance')
      expect(momentOf(debt)).toMatch(/already stand behind every member/)
      for (const view of r.views.filter((v) => v.stop.year >= 1992)) {
        const offered = r.offered(view).map((c) => c.id)
        // No federal budget, fiscal union, common investment or majority voting offered to a federation.
        for (const gone of ['budget', 'fiscal', 'invest', 'majority', 'resort']) expect(offered).not.toContain(gone)
      }
    }
    expect(federal).toBeGreaterThan(0)
  })

  it('a government above the nations decides by majority: the empty chair and the Constitution are not put again', { timeout: 60_000 }, () => {
    let federal = 0
    for (let i = 0; i < 40 && federal < 3; i += 1) {
      const r = road(`fed-${i}`, 1950, FEDERAL_MONEY)
      const rome = r.at('rome')
      if (rome === undefined || !rome.facts.political) continue
      federal += 1
      expect(rome.state.qualifiedMajority).toBe(true)
      expect(r.at('empty-chair')).toBeUndefined()
      expect(r.at('constitution')).toBeUndefined()
    }
    expect(federal).toBeGreaterThan(0)
  })
})

describe('one money signed in 1970 is remembered', () => {
  it('no band to defend, no mark to give up, nobody entering the euro, no Greece asking to join', () => {
    let played = 0
    for (let i = 0; i < 8; i += 1) {
      const r = road(`money-${i}`, 1950, { werner: { cards: ['currency-now'], onRefusal: 'revote' } })
      const snake = r.at('snake')!
      if (snake.facts.money !== 'single') continue
      played += 1
      expect(momentOf(snake)).toMatch(/already share one money/)
      expect(r.at('ems')).toBeUndefined()
      expect(r.at('entry')).toBeUndefined()
      expect(r.at('greece')).toBeUndefined()
      const pact = r.at('pact')!
      expect(momentOf(pact)).not.toMatch(/giving up the mark/)
      const maastricht = r.offered(r.at('maastricht')!).map((c) => c.id)
      for (const gone of ['euro', 'opt-outs', 'opt-out-uk', 'opt-out-dk']) expect(maastricht).not.toContain(gone)
    }
    expect(played).toBeGreaterThan(0)
  })
})

describe('majority voting is signed once', () => {
  it('“Keep the veto” and “Vote by majority” exclude each other', () => {
    const chair = STOPS.find((s) => s.id === 'empty-chair')!
    const veto = cardsOf(chair).find((c) => c.id === 'veto')!
    const majority = cardsOf(chair).find((c) => c.id === 'majority')!
    expect(veto.group).toBeDefined()
    expect(veto.group).toBe(majority.group)
    expect(toggleCard(chair, ['veto'], 'majority')).toEqual(['majority'])
  })

  it('adopted in 1965: not offered at Maastricht, and no Constitution to put in 2005', () => {
    let played = 0
    for (const seed of ['a', 'b', 'c', 'd']) {
      const r = road(seed, 1950, { 'empty-chair': { cards: ['majority'], onRefusal: 'revote' } })
      const maastricht = r.at('maastricht')
      if (maastricht === undefined || !maastricht.state.qualifiedMajority) continue
      played += 1
      expect(cardsOn(maastricht).map((c) => c.id)).not.toContain('majority')
      expect(r.at('constitution')).toBeUndefined()
    }
    expect(played).toBeGreaterThan(0)
  })
})

describe('the odds shown are the vote’s', () => {
  it('under majority voting, a law shows the chance the vote will give it (0 or 1), not 1 always', () => {
    let checked = 0
    for (const seed of ['a', 'b', 'c']) {
      const r = road(seed, 1950, { 'empty-chair': { cards: ['majority'], onRefusal: 'revote' } })
      for (const view of r.views.filter((v) => v.stop.year >= 1992 && v.state.qualifiedMajority)) {
        for (const card of r.offered(view).filter((c) => c.kind === undefined)) {
          const preview = previewOf(view, [card.id])
          if (preview.treaty || preview.odds.length === 0) continue
          const before: EuropeRun = { ...r.run, decisions: r.run.decisions.slice(0, r.run.decisions.findIndex((d) => d.stop === view.stop.id)) }
          const vote = voteAt({ ...before, decisions: [...before.decisions, { stop: view.stop.id, cards: [card.id], onRefusal: 'abandon' }] }, view.stop.id)
          expect(vote).not.toBeNull()
          expect(preview.passes).toBe(vote!.step.passed ? 1 : 0)
          checked += 1
        }
      }
    }
    expect(checked).toBeGreaterThan(3)
  })

  it('a card’s odds within the selection are the package’s odds', () => {
    const r = road('a', 1991, {})
    const view = r.at('maastricht')!
    expect(oddsWith(view, ['euro', 'opt-outs'], 'cohesion')).toBeCloseTo(previewOf(view, ['euro', 'opt-outs', 'cohesion']).passes)
    expect(oddsWith(view, ['nothing'], 'cohesion')).toBeCloseTo(previewOf(view, ['cohesion']).passes)
  })
})

describe('an exit is an event the player sees', () => {
  it('Britain voting itself out is told at the next stop, and Britain has one name', () => {
    let told = 0
    for (let i = 0; i < 40 && told < 2; i += 1) {
      const r = road(`fed-${i}`, 1950, { ...FEDERAL_MONEY, rome: { cards: ['common-market', 'with-britain'] } })
      const exit = r.views.findIndex((v, j) => j > 0 && r.views[j - 1]!.facts.members.includes('uk') && !v.facts.members.includes('uk'))
      if (exit === -1) continue
      told += 1
      expect(momentOf(r.views[exit]!)).toMatch(/^In \d{4}, Britain voted to leave the union\. /)
      // Told once: the stop after does not repeat it.
      const after = r.views[exit + 1]
      if (after !== undefined) expect(momentOf(after)).not.toMatch(/voted to leave/)
    }
    expect(told).toBeGreaterThan(0)
  }, 60_000)

  it('no stop calls it the United Kingdom, and no stop says “the Six”', () => {
    for (const [seed, start, overrides] of [
      ['a', 1950, {}],
      ['b', 1950, { rome: { cards: ['common-market', 'with-britain'] } }],
      ['fed-1', 1950, FEDERAL_MONEY],
    ] as const) {
      const r = road(seed, start, overrides)
      for (const view of r.views) {
        expect(r.text(view)).not.toMatch(/United Kingdom|the Six\b/)
        expect(view.stop.record).not.toMatch(/United Kingdom/)
      }
    }
  })
})

describe('lines said once', () => {
  it('no card says its date twice (“from 1975. + Money… from 1975.”)', () => {
    for (const stop of STOPS) {
      for (const card of stop.cards) {
        const years = `${card.label} ${card.brings}`.match(/\b(19|20)\d\d\b/g) ?? []
        expect(new Set(years).size, `${stop.id}/${card.id}`).toBe(years.length)
      }
    }
  })

  it('the Viner line follows the player’s own market', () => {
    const lost = tradeTheory(3, -4, 8).line
    expect(lost).not.toMatch(/by far|it did:/)
    expect(lost).toMatch(/did not.*−4 %.*\+8 %/)
    expect(tradeTheory(3, 1, 8).line).toMatch(/barely/)
    expect(tradeTheory(4, 9, 8).line).toMatch(/it did: by 1990 the market adds 9 %/)
    expect(tradeTheory(2, 3, 8).id).toBe('balassa')
  })

  it('a mechanism told in the chain of causes is not told again as a lesson', () => {
    const named = lessonsInChain([
      { text: 'Greece’s prices had risen 30 % above Germany’s.', theory: 'imbalances' },
      { text: 'Without a lender of last resort…', theory: 'De Grauwe' },
    ])
    expect([...named].sort()).toEqual(['fragility', 'imbalances'])
  })
})
