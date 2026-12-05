// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { LAUNCH_ARCHITECTURE, withLever } from './architecture.ts'
import { creditorPosition, putToCouncil } from './council.ts'

const L = LAUNCH_ARCHITECTURE

describe('the Council', () => {
  it('splits along the creditor line, the other way for rules than for insurance', () => {
    expect(creditorPosition('de')).toBeGreaterThan(0)
    expect(creditorPosition('it')).toBeLessThan(0)
    const insurance = putToCouncil(L, withLever(L, 'lastResort', 1), false)
    const rules = putToCouncil(L, withLever(L, 'fiscalRules', 1), false)
    const vote = (r: typeof insurance, id: string) => r.votes.find((v) => v.member === id)?.yes
    expect(vote(insurance, 'it')).toBe(true)
    expect(vote(insurance, 'de')).toBe(false)
    expect(vote(rules, 'it')).toBe(false)
    expect(vote(rules, 'de')).toBe(true)
  })

  it('builds in emergencies: a bargain that fails in calm passes in a crisis', () => {
    const bargain = withLever(withLever(L, 'lastResort', 1), 'fiscalRules', 1)
    expect(putToCouncil(L, bargain, false).passed).toBe(false)
    expect(putToCouncil(L, bargain, true).passed).toBe(true)
  })

  it('a bargain passes where each half alone fails', () => {
    const bargain = withLever(withLever(L, 'lastResort', 1), 'fiscalRules', 1)
    expect(putToCouncil(L, bargain, 0.5).passed).toBe(true)
    expect(putToCouncil(L, withLever(L, 'lastResort', 1), 0.5).passed).toBe(false)
    expect(putToCouncil(L, withLever(L, 'fiscalRules', 1), false).passed).toBe(false)
  })

  it('a crisis that reaches the creditors moves them further', () => {
    const fund = withLever(L, 'commonDebt', 1)
    expect(putToCouncil(L, fund, 1).passed).toBe(false)
    expect(putToCouncil(L, fund, 2).passed).toBe(true)
  })

  it('no change always passes', () => {
    expect(putToCouncil(L, L, false).passed).toBe(true)
  })
})
