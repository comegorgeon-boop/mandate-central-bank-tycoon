/**
 * Build Europe after tester round 11 (QUESTIONS #76): history's card on this run's votes, the central bank's own
 * decisions, who may stay out, the parliaments after a chosen referendum's no, medium's stake.
 */
import { describe, expect, it } from 'vitest'
import { STOPS, historyDecision, nextStop, playEurope, revoteOffer, remedies, toggleCard, voteAt, type EuropeDecision, type EuropeRun } from './europe.ts'
import { choiceLine, keyLine, namesVerdict } from './consequences.ts'
import { canOptOut, canStayOut, initialPolity } from './support.ts'

const upTo = (seed: string, choose: (stop: string) => EuropeDecision | null, last: string, start: 1950 | 1991 = 1950): EuropeRun => {
  let run: EuropeRun = { seed, decisions: [], start }
  for (;;) {
    const view = nextStop(run)
    if (view === null) break
    run = { ...run, decisions: [...run.decisions, choose(view.stop.id) ?? historyDecision(view.stop, view.facts)] }
    if (view.stop.id === last) break
  }
  return run
}

describe('tester round 11 (QUESTIONS #76)', () => {
  it('a ratified army on a seed where history’s own army passes is “History’s card”, not “As history ended”', () => {
    const run = upTo('r11-11', (id) => (id === 'edc' ? { stop: 'edc', cards: ['army'], onRefusal: 'abandon' } : null), 'edc')
    const line = choiceLine(run, run.decisions.length - 1)!
    expect(line.reading.fates.passHere.map((c) => c.id)).toEqual(['army'])
    expect(line.lead).toBe('1954 · History’s card')
    expect(line.text).toMatch(/passes, though in history it fell/)
    const nato = upTo('r11-11', (id) => (id === 'edc' ? { stop: 'edc', cards: ['nato'], onRefusal: 'abandon' } : null), 'edc')
    expect(choiceLine(nato, nato.decisions.length - 1)!.text).toMatch(/^On this run’s votes history’s own/)
  }, 60_000)

  it('the army and NATO are one or the other', () => {
    const edc = STOPS.find((s) => s.id === 'edc')!
    expect(toggleCard(edc, ['army'], 'nato')).toEqual(['nato'])
  })

  it('the ECB decides its own cards with no vote, where one money stands', () => {
    const run = upTo('cb-1', (id) => (id === 'whatever' ? { stop: 'whatever', cards: ['backstop'] } : null), 'whatever', 1991)
    if (!run.decisions.some((d) => d.stop === 'whatever')) return
    const vote = voteAt(run, 'whatever')
    expect(vote?.step.passed).toBe(true)
    expect(vote?.step.result.votes.length).toBe(0)
    expect(vote?.step.decreed).toEqual(['backstop'])
  }, 60_000)

  it('Britain and Denmark may stay out of a reform after Maastricht; France and Germany may not', () => {
    const state = initialPolity(1992)
    expect(canOptOut(state, 'uk')).toBe(false)
    expect(canStayOut(state, 'uk')).toBe(true)
    expect(canStayOut(state, 'dk')).toBe(true)
    expect(canStayOut(state, 'fr')).toBe(false)
    expect(canStayOut(state, 'de')).toBe(false)
  })

  it('a euro refused only by chosen referendums can go through the parliaments the year after', () => {
    let found = 0
    for (let i = 0; i < 40 && found < 2; i += 1) {
      const run: EuropeRun = { seed: `fr-${i}`, decisions: [{ stop: 'maastricht', cards: ['euro', 'opt-outs'] }] }
      const vote = voteAt(run, 'maastricht')
      if (vote === null || vote.step.passed) continue
      const byChoice = vote.step.result.blockers.every((id) => id === 'fr' || id === 'dk' || id === 'nl')
      const peoples = vote.step.result.votes.filter((v) => vote.step.result.blockers.includes(v.polity)).every((v) => v.government && v.method === 'referendum')
      if (!byChoice || !peoples) continue
      found += 1
      expect(revoteOffer(vote.step)).toEqual({ dropped: null, parliamentary: true })
      expect(remedies(vote.step)).toContain('revote')
    }
    expect(found).toBeGreaterThan(0)
  }, 120_000)

  it('medium names the stake as a gamble, both sides, never a verdict', () => {
    const line = keyLine({ same: false, score: 20, risk: null, upside: null } as unknown as Parameters<typeof keyLine>[0], 'medium')
    expect(line).toBe('At stake: a lot either way, against history’s choice')
    expect(namesVerdict(line)).toBe(false)
  })

  it('history’s road from 1950 builds the euro on most seeds now that France’s no can go through the parliaments', () => {
    let euro = 0
    for (let i = 0; i < 10; i += 1) {
      const run = upTo(`h-${i}`, () => null, 'draghi')
      if (playEurope(run).outcome.years.some((y) => y.currency === 'euro')) euro += 1
    }
    expect(euro).toBeGreaterThanOrEqual(6)
  }, 120_000)
})
