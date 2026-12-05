import { describe, expect, it } from 'vitest'
import { admissionCard } from './admission.ts'
import { runHistory } from './history.ts'
import { HISTORICAL_CHOICES, admissionGain } from './strategies.ts'

describe('the admission card (BRIEF phase 3: the criteria, and what they miss)', () => {
  it('Greece in 2001: the deficit passes as reported, while the true one does not; the debt misses', () => {
    const card = admissionCard('gr', 2001, HISTORICAL_CHOICES)
    const met = Object.fromEntries(card.criteria.map((c) => [c.id, c.met]))
    expect(met.deficit).toBe(true)
    expect(met.debt).toBe(false)
    const truth = runHistory(HISTORICAL_CHOICES).years.find((y) => y.year === 2000)?.members.find((m) => m.id === 'gr')
    expect(truth?.deficit).toBeGreaterThan(3)
  })

  it('reads real convergence and openness beside the criteria', () => {
    const greece = admissionCard('gr', 2001, HISTORICAL_CHOICES)
    const baltics = admissionCard('east', 2014, HISTORICAL_CHOICES)
    expect(greece.unemploymentGap).toBeGreaterThan(0)
    expect(baltics.catchUp).toBeGreaterThan(1)
    expect(baltics.openness).toBeGreaterThan(greece.openness)
  })

  it('an open economy brings more by joining (McKinnon)', () => {
    expect(admissionGain(0.75)).toBeGreaterThan(admissionGain(0.2))
    expect(admissionGain(0.2)).toBeCloseTo(2.5)
  })
})
