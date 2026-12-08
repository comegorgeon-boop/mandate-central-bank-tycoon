import { describe, expect, it } from 'vitest'
import { economicChain, refusalLink } from './causes.ts'
import { playBy, playEurope, standingOf, type EuropeDecision, type StopView } from './europe.ts'

// With history's opt-outs: Britain's government would refuse a currency it must share (QUESTIONS #59).
const bareEuro = (v: StopView): EuropeDecision => ({ stop: v.stop.id, cards: v.stop.id === 'maastricht' ? ['euro', 'opt-outs'] : ['nothing'], onRefusal: 'optOut' })

describe('why a Europe failed (CAMPAGNE-EUROPE part 5)', () => {
  it('a bare euro: the shock, the panic, the exit — three links at most, each with its theory', () => {
    const road = playEurope(playBy('a', bareEuro))
    const chain = economicChain(road.outcome, 1999, 2019, standingOf(road))
    expect(chain.length).toBeGreaterThan(1)
    expect(chain.length).toBeLessThanOrEqual(3)
    expect(chain.map((l) => l.theory)).toContain('De Grauwe')
    for (const link of chain) {
      expect(link.theory.length).toBeGreaterThan(0)
      expect(link.text).toMatch(/\.$/)
    }
  })

  it('names a link only when its mechanism fired: no lender-of-last-resort link once one exists', () => {
    const road = playEurope(playBy('a', bareEuro))
    const built = { ...standingOf(road), lastResort: 2 }
    expect(economicChain(road.outcome, 1999, 2019, built).map((l) => l.theory)).not.toContain('De Grauwe')
  })

  it('a refused federation in the 1950s says what was missing', () => {
    expect(refusalLink('France', 12, 60, 0.1, 1954).text).toMatch(/built little together/)
    expect(refusalLink('France', 12, 60, 0.1, 1954).theory).toMatch(/Monnet/)
    expect(refusalLink('Denmark', 3, 40, 1, 1992).theory).toMatch(/Hooghe and Marks/)
    expect(refusalLink('Denmark', 3, 55, 1, 1992).theory).toBe('')
  })
})
