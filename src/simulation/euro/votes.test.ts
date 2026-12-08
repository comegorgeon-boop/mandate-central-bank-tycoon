// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { LAUNCH_ARCHITECTURE as L } from './architecture.ts'
import {
  cardsOn,
  historyDecision,
  nextStop,
  playEurope,
  previewOf,
  remedies,
  reopeningOf,
  revoteOffer,
  voteAt,
  type EuropeDecision,
  type EuropeRun,
  type StopView,
} from './europe.ts'
import {
  NO_CRISIS,
  POLITIES,
  SUPPORT,
  defeat,
  gateOf,
  initialPolity,
  learn,
  oddsFor,
  ratificationOdds,
  voteOn,
  type PolityState,
  type ProposalPart,
  type Ratification,
} from './support.ts'

/**
 * Votes made honest (BRIEF priority 1, point 2; QUESTIONS #59): a treaty
 * passes the governments first, then the parliaments and peoples; a package
 * is never likelier than its least acceptable part; a defeat costs support;
 * no second vote unless something changed; an absurd measure stays refused.
 */

const union1999 = (): PolityState => initialPolity(1999)
const part = (id: string, move: (s: typeof L) => typeof L): ProposalPart => ({ id, move })

describe('a treaty: the governments sign first, then each country ratifies', () => {
  it('a government that refuses sinks the treaty, however easy its parliament would have been', () => {
    const state: PolityState = { ...union1999(), support: { ...union1999().support, at: 41 } }
    const budget = { ...L, federalBudget: 1 }
    const odds = ratificationOdds(state, L, budget, NO_CRISIS)
    const austria = odds.find((o) => o.polity === 'at')!
    expect(austria.government).toBe(false)
    expect(austria.odds).toBe(0)
    // Its parliament alone would have said yes more often than not: the bar there is 25.
    expect(austria.rawRatification).toBeGreaterThan(0.5)
  })

  it('a law is the Council alone: the government’s word is the vote, known in advance', () => {
    const odds = ratificationOdds(union1999(), L, { ...L, mobility: 1 }, NO_CRISIS)
    for (const o of odds) {
      expect(o.method).toBe('council')
      expect([0, 1]).toContain(o.odds)
    }
  })

  it('a package is never likelier than its least acceptable part (QUESTIONS #55)', () => {
    const state: PolityState = { ...union1999(), support: { ...union1999().support, fi: 42 } }
    const budget = part('budget', (s) => ({ ...s, federalBudget: 1 }))
    const funds = part('funds', (s) => ({ ...s, structuralFunds: 2 }))
    const debt = part('debt', (s) => ({ ...s, commonDebt: 1 }))
    const alone = ratificationOdds(state, L, { ...L, commonDebt: 1 }, NO_CRISIS)
    const all = { ...L, federalBudget: 1, structuralFunds: 2, commonDebt: 1 }
    const package_ = ratificationOdds(state, L, all, NO_CRISIS, false, [budget, funds, debt])
    for (const o of package_) {
      const single = alone.find((a) => a.polity === o.polity)!
      // A government refusing a part alone refuses the package that holds it.
      if (!single.government) expect(o.government).toBe(false)
    }
    const passes = (list: typeof alone) => list.reduce((p, o) => p * o.odds, 1)
    expect(passes(package_)).toBeLessThanOrEqual(passes(alone) + 1e-12)
  })

  it('a government signs what pays its economy, whatever its people’s mood (Moravcsik)', () => {
    const state: PolityState = { ...union1999(), support: { ...union1999().support, gr: 30 } }
    // Cohesion funds pay Greece: its government signs, though its support is far under the bar.
    const odds = oddsFor(state, [{ polity: 'gr', cost: 1, money: -2, parts: [{ cost: 1, money: -2, question: 'q' }] }], { treaty: true, constitutional: false, parliamentary: false })
    expect(odds[0]!.government).toBe(true)
    // The same cost with no money in it, in sovereignty alone: it refuses.
    const sovereign = oddsFor(state, [{ polity: 'gr', cost: 1, money: 0 }], { treaty: true, constitutional: false, parliamentary: false })
    expect(sovereign[0]!.government).toBe(false)
  })

  it('Denmark ratifies a modest treaty in its parliament (Nice, Lisbon), a constitutional one by referendum', () => {
    expect(POLITIES.find((p) => p.id === 'dk')!.referendum).toBe('by choice')
    const state = union1999()
    const modest = ratificationOdds(state, L, L, NO_CRISIS, true, null, true)
    const full = ratificationOdds(state, L, L, NO_CRISIS, true, null, false)
    expect(modest.find((o) => o.polity === 'dk')!.method).toBe('parliament')
    expect(full.find((o) => o.polity === 'dk')!.method).toBe('referendum')
    expect(modest.find((o) => o.polity === 'ie')!.method).toBe('referendum')
  })
})

describe('a vote reveals a people’s mind: the same question at the same odds gets the same answer', () => {
  it('after a no, the odds of the same question at the same support are nil; with support up, they open', () => {
    const state = initialPolity(1992)
    const to = { ...L, politicalUnion: 1 }
    const odds = ratificationOdds(state, L, to, NO_CRISIS)
    // Find a seed on which some people says no to a vote it could have won.
    for (let i = 0; i < 50; i += 1) {
      const seed = `lean-${i}`
      const first = voteOn(state, odds, true, seed)
      const no = first.votes.find((v) => !v.yes && v.government && v.rawRatification > 0.05)
      if (no === undefined) continue
      const known = learn(state, first)
      const again = ratificationOdds(known, L, to, NO_CRISIS).find((o) => o.polity === no.polity)!
      expect(again.revealed).toBe(true)
      expect(again.ratification).toBe(0)
      expect(voteOn(known, ratificationOdds(known, L, to, NO_CRISIS), true, seed).votes.find((v) => v.polity === no.polity)!.yes).toBe(false)
      // Support well up: the same people may now say yes, and the odds say how likely.
      const warmer: PolityState = { ...known, support: { ...known.support, [no.polity]: (known.support[no.polity] ?? 0) + 15 } }
      expect(ratificationOdds(warmer, L, to, NO_CRISIS).find((o) => o.polity === no.polity)!.ratification).toBeGreaterThan(0)
      return
    }
    throw new Error('no seed gave a winnable no')
  })
})

describe('a defeat has a price, and a second vote needs a reason', () => {
  const state = initialPolity(1999)
  const failed: Ratification = {
    year: 1999,
    treaty: true,
    votes: [],
    blockers: ['fr'],
    passed: false,
  }

  it('costs support where the no won, and a little everywhere', () => {
    const after = defeat(state, failed, { politicalUnion: 1 }, false, NO_CRISIS)
    expect(after.support.fr).toBeCloseTo((state.support.fr ?? 0) - SUPPORT.defeat.refusers)
    expect(after.support.de).toBeCloseTo((state.support.de ?? 0) - SUPPORT.defeat.everyone)
    expect(after.refusals?.at(-1)?.refusers).toEqual(['fr'])
  })

  it('the same measure cannot be put again before the cooldown, unless something changed', () => {
    const after = defeat(state, failed, { politicalUnion: 1, federalBudget: 1 }, false, NO_CRISIS, { politicalUnion: 1 })
    const next = { ...after, year: 2000 }
    // Nothing changed: closed, and it says when it opens.
    const same = gateOf(next, { politicalUnion: 1, federalBudget: 1 })
    expect(same.open).toBe(false)
    expect(same.opens).toBe(1999 + SUPPORT.cooldown)
    // The refused part alone is not a concession.
    expect(gateOf(next, { politicalUnion: 1 }).open).toBe(false)
    // Dropping what France objected to is.
    expect(gateOf(next, { federalBudget: 1 })).toMatchObject({ open: true, reason: 'concession' })
    // An opt-out for France.
    expect(gateOf(next, { politicalUnion: 1 }, { outOf: (id) => id === 'fr' })).toMatchObject({ open: true, reason: 'optOut' })
    // A crisis it answers, not open at the no.
    expect(gateOf(next, { politicalUnion: 1 }, { window: { kinds: ['sovereign'], blamed: true } })).toMatchObject({ open: true, reason: 'crisis' })
    // Support up the threshold in France, against the day of its no.
    const warmer = { ...next, support: { ...next.support, fr: (state.support.fr ?? 0) + SUPPORT.reopening } }
    expect(gateOf(warmer, { politicalUnion: 1 })).toMatchObject({ open: true, reason: 'support' })
    // The cooldown passed.
    expect(gateOf({ ...after, year: 1999 + SUPPORT.cooldown }, { politicalUnion: 1 }).open).toBe(true)
  })
})

/** Political union asked alone at every stop from 1950, a second vote asked after every no. */
function askEverywhere(seed: string): EuropeRun {
  let run: EuropeRun = { seed, decisions: [], start: 1950 }
  for (let guard = 0; guard < 12; guard += 1) {
    const view = nextStop(run)
    if (view === null || view.stop.year > 1990) break
    const union = cardsOn(view).find((c) => c.id === 'army' || c.id === 'union')
    const decision: EuropeDecision = { stop: view.stop.id, cards: union === undefined ? ['nothing'] : [union.id], onRefusal: 'revote' }
    run = { ...run, decisions: [...run.decisions, decision] }
  }
  return run
}

describe('an absurd measure stays refused while support has not moved', () => {
  it('political union refused in 1950 does not pass by asking again: not in 1954, nor later', () => {
    let refused = 0
    for (let i = 0; i < 12; i += 1) {
      const steps = playEurope(askEverywhere(`absurd-${i}`), 1990).founding!.steps
      const first = steps[0]!
      if (first.passed) continue
      refused += 1
      // Never put again within five years, never a free second vote, and never passes afterwards.
      expect(steps.some((s) => s.year === 1954 && s.result.votes.length > 0)).toBe(false)
      expect(steps.some((s) => s.attempt === 1)).toBe(false)
      expect(steps.some((s) => s.passed && s.to.political && !s.from.political)).toBe(false)
    }
    expect(refused).toBeGreaterThan(4)
  }, 60_000)

  it('on the fourth tester’s seed too (2R98-Q6T5)', () => {
    const steps = playEurope(askEverywhere('2R98-Q6T5'), 1990).founding!.steps
    expect(steps.some((s) => s.passed && s.to.political)).toBe(false)
  }, 30_000)
})

describe('the screens’ engine: what a no allows, and odds that match the vote', () => {
  /** History's road from 1950 to a stop, with the player's own cards there. */
  const at = (seed: string, stopId: string, cards: readonly string[], onRefusal: EuropeDecision['onRefusal'] = 'abandon') => {
    let run: EuropeRun = { seed, decisions: [], start: 1950 }
    let view: StopView | null = null
    for (let guard = 0; guard < 30; guard += 1) {
      view = nextStop(run)
      if (view === null || view.stop.id === stopId) break
      run = { ...run, decisions: [...run.decisions, historyDecision(view.stop, view.facts)] }
    }
    return { view: view!, run: { ...run, decisions: [...run.decisions, { stop: stopId, cards: [...cards], onRefusal }] } }
  }

  it('a one-card treaty refused has no second vote to offer; a package refused offers one without the card objected to', () => {
    let single = 0
    let many = 0
    for (let i = 0; i < 20 && (single === 0 || many === 0); i += 1) {
      const lone = voteAt(at(`offer-${i}`, 'edc', ['army']).run, 'edc')!.step
      if (!lone.passed) {
        single += 1
        expect(revoteOffer(lone)).toBeNull()
        expect(remedies(lone)).not.toContain('revote')
        expect(reopeningOf(lone).opens).toBe(1954 + SUPPORT.cooldown)
      }
      const both = voteAt(at(`offer-${i}`, 'schuman', ['coal', 'union']).run, 'schuman')!.step
      if (!both.passed) {
        many += 1
        expect(revoteOffer(both)?.dropped).toBe('union')
        expect(remedies(both)).toContain('revote')
      }
    }
    expect(single).toBeGreaterThan(0)
    expect(many).toBeGreaterThan(0)
  }, 60_000)

  it('the Single Act’s odds count Spain and Portugal, who join in 1986 before the vote', () => {
    const { view, run } = at('open-0', 'single-act', ['market'])
    expect(view.state.members).toContain('es')
    expect(view.state.members).toContain('pt')
    const preview = previewOf(view, ['market'])
    const step = voteAt(run, 'single-act')!.step
    expect(preview.odds.map((o) => o.polity).sort()).toEqual(step.result.votes.map((v) => v.polity).sort())
    for (const o of preview.odds) expect(o.odds).toBeCloseTo(step.result.votes.find((v) => v.polity === o.polity)!.odds, 9)
  }, 30_000)

  it('a card held by a refusal is not put: the preview says why and when it opens', () => {
    for (let i = 0; i < 20; i += 1) {
      const { run } = at(`held-${i}`, 'schuman', ['union'])
      if (voteAt(run, 'schuman')!.step.passed) continue
      const view = nextStop(run)!
      expect(view.stop.id).toBe('edc')
      const preview = previewOf(view, ['army'])
      expect(preview.held).toEqual(['army'])
      expect(preview.passes).toBe(0)
      expect(preview.gate?.opens).toBe(1950 + SUPPORT.cooldown)
      return
    }
    throw new Error('no seed refused political union in 1950')
  }, 30_000)
})
