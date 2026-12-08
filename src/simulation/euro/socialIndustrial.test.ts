// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { HISTORICAL_FOUNDING as H, memberAt, runFounding, type FoundingChoices } from './founding.ts'
import { HISTORY_1990, applyMove, foundingCost } from './foundingRoad.ts'
import {
  STOPS,
  adviserDecision,
  cardAvailable,
  cardsOf,
  historyDecision,
  historyRun,
  nextStop,
  playBy,
  playEurope,
  previewOf,
  scoreOfRun,
  toggleCard,
  voteAt,
  type EuropeRun,
} from './europe.ts'
import { SOCIAL, SOCIAL_SPENDING, initialPolity, socialCost, socialFloor, type PolityId } from './support.ts'

/**
 * The social and industrial options (CAMPAGNE-EUROPE part 9, step 3;
 * QUESTIONS #56): a social chapter at Amsterdam (1997), with Maastricht's
 * London variant, and European champions in place of competition policy at
 * the Single Act (1986).
 */

const stop = (id: string) => STOPS.find((s) => s.id === id)!
const run1997 = (seed: string, cards: readonly string[]): EuropeRun => {
  const h = historyRun(seed)
  return { ...h, decisions: h.decisions.map((d) => (d.stop === 'pact' ? { ...d, cards } : d)) }
}

describe('a social chapter: minimum harmonisation, priced country by country', () => {
  const twelve = initialPolity(1992)

  it('sets its floor at the participants’ social spending, weighted by population', () => {
    const floor = socialFloor(twelve, { out: [] })
    expect(floor).toBeGreaterThan(Math.min(...twelve.members.map((id) => SOCIAL_SPENDING[id])))
    expect(floor).toBeLessThan(Math.max(...twelve.members.map((id) => SOCIAL_SPENDING[id])))
    // Without Britain, a low spender, the floor rises.
    expect(socialFloor(twelve, { out: ['uk'] })).toBeGreaterThan(floor)
  })

  it('those above the floor gain (no one can undercut them); those below pay, sovereigntists more', () => {
    const all = { out: [] }
    for (const id of ['fr', 'nl', 'be', 'dk'] as PolityId[]) expect(socialCost(twelve, id, all)).toBeLessThan(0)
    for (const id of ['uk', 'pt', 'gr', 'ie'] as PolityId[]) expect(socialCost(twelve, id, all)).toBeGreaterThan(0)
    // Britain and Greece spend the same: Britain, attached to its sovereignty, feels the floor more.
    expect(SOCIAL_SPENDING.uk).toBe(SOCIAL_SPENDING.gr)
    expect(socialCost(twelve, 'uk', all)).toBeGreaterThan(socialCost(twelve, 'gr', all))
    // A gain is the plain gap: no sovereignty is given up above the floor.
    expect(socialCost(twelve, 'fr', all)).toBeCloseTo(SOCIAL.feel * (SOCIAL_SPENDING.fr - socialFloor(twelve, all)) * -1, 9)
  })

  it('a country that stays out pays nothing and is not bound', () => {
    expect(socialCost(twelve, 'uk', { out: ['uk'] })).toBe(0)
    const r = playEurope(run1997('soc-0', ['pact', 'social-protocol']))
    expect(r.final.social).toBeDefined()
    expect(r.final.social).not.toContain('uk')
    expect(r.final.social).toContain('fr')
  })

  it('history writes it into the treaty in 1997, Britain in; it passes', () => {
    const decision = historyDecision(stop('pact'))
    expect(decision.cards).toContain('social')
    expect(decision.cards).not.toContain('social-protocol')
    const r = playEurope(historyRun('soc-1'))
    expect(r.final.social).toContain('uk')
  })

  it('moves support, not the economy: the euro years are the same with it or without it', () => {
    // To the next stop's vote: from 2005 on, the support it moved can tip a later vote (the Council's
    // bar, a defeat's price: QUESTIONS #59), and that is the support at work, not the economy.
    const withIt = playEurope(run1997('soc-2', ['pact', 'social']), 2004)
    const without = playEurope(run1997('soc-2', ['pact']), 2004)
    expect(withIt.choices).toEqual(without.choices)
    expect(withIt.support.find((s) => s.year === 1998)!.support).not.toEqual(without.support.find((s) => s.year === 1998)!.support)
  })

  it('is previewed country by country, and offered once', () => {
    const view = nextStop({ seed: 'soc-3', decisions: historyRun('soc-3').decisions.filter((d) => ['maastricht', 'ems'].includes(d.stop)) })!
    expect(view.stop.id).toBe('pact')
    const preview = previewOf(view, ['social'])
    expect(preview.odds.length).toBe(view.state.members.length)
    expect(preview.odds.find((o) => o.polity === 'uk')!.cost).toBeGreaterThan(0)
    expect(preview.odds.find((o) => o.polity === 'fr')!.cost).toBeLessThan(0)
    const card = cardsOf(stop('pact')).find((c) => c.id === 'social')!
    expect(cardAvailable(card, view.standing, null, view.state)).toBe(true)
    expect(cardAvailable(card, view.standing, null, { ...view.state, social: ['fr'] })).toBe(false)
  })

  it('the chapter and its London variant exclude each other', () => {
    const s = toggleCard(stop('pact'), ['pact', 'social'], 'social-protocol')
    expect(s.sort()).toEqual(['pact', 'social-protocol'])
  })
})

describe('European champions in place of a competition policy (Airbus’s road)', () => {
  it('exclude a competition policy: the card and the policy', () => {
    expect(toggleCard(stop('single-act'), ['market', 'competition'], 'champions').sort()).toEqual(['champions', 'market'])
    expect(applyMove(HISTORY_1990, { champions: true }).policy.competition).toBe(false)
    expect(applyMove({ ...HISTORY_1990, policy: { ...HISTORY_1990.policy, competition: false, champions: true } }, { competition: true }).policy.champions).toBe(false)
  })

  it('cost the single market Cecchini’s competition share, and add no strategic-trade gain (Baldwin–Krugman; Neven–Seabright)', () => {
    const championed: FoundingChoices = { ...H, timeline: H.timeline.map((s) => ({ ...s, policy: { ...s.policy, champions: s.policy.competition === true } })) }
    const unpoliced: FoundingChoices = { ...H, timeline: H.timeline.map((s) => ({ ...s, policy: { ...s.policy, competition: false } })) }
    const gain = (o: ReturnType<typeof runFounding>) => memberAt(o, 'fr', 1998)!.tradeGain
    expect(gain(runFounding(championed))).toBeLessThan(gain(runFounding(H)))
    expect(gain(runFounding(championed))).toBeCloseTo(gain(runFounding(unpoliced)), 9)
  })

  it('ask no sovereignty and promise no gain: nobody pays for them at the vote', () => {
    const state = { ...initialPolity(1986), members: ['de', 'fr', 'it', 'nl', 'be', 'uk', 'dk', 'ie', 'gr'] as PolityId[] }
    const from = { ...HISTORY_1990, policy: { ...HISTORY_1990.policy, trade: 3 as const, competition: false, capitalFree: false } }
    for (const id of state.members) expect(foundingCost(state, id, from, { champions: true })).toBe(0)
  })

  it('are not history’s choice, and cost a road from 1950 points against it', () => {
    expect(historyDecision(stop('single-act')).cards).toContain('competition')
    expect(historyDecision(stop('single-act')).cards).not.toContain('champions')
    // On seeds where history wins the single market (where it is lost, neither card has anything to
    // police, and the second vote a no allows drops another card: QUESTIONS #59). Without the
    // competition gain, Britain's government finds nothing in the package for its economy and may
    // refuse it: either way champions cost points.
    let worse = 0
    let won = 0
    for (const seed of Array.from({ length: 8 }, (_, i) => `p${i}`)) {
      const h = historyRun(seed, 1950)
      const swapped: EuropeRun = { ...h, decisions: h.decisions.map((d) => (d.stop === 'single-act' ? { ...d, cards: d.cards.map((c) => (c === 'competition' ? 'champions' : c)) } : d)) }
      if (voteAt(h, 'single-act')?.step.passed !== true) continue
      won += 1
      const delta = scoreOfRun(swapped) - scoreOfRun(h)
      expect(delta).toBeGreaterThanOrEqual(0)
      if (delta > 0) worse += 1
    }
    expect(won).toBeGreaterThan(0)
    expect(worse).toBeGreaterThan(0)
  }, 120_000)
})

describe('easy’s adviser still beats history with the new cards on the table', () => {
  it('from 1950, seed by seed', () => {
    for (const seed of ['adv-0', 'adv-1', 'adv-2', 'adv-3']) {
      expect(scoreOfRun(playBy(seed, adviserDecision, 1950))).toBeLessThan(scoreOfRun(historyRun(seed, 1950)))
    }
  }, 60_000)
})
