import { describe, expect, it } from 'vitest'
import { LAUNCH_ARCHITECTURE as L } from './architecture.ts'
import { rodrik, rodrikLine } from './rodrik.ts'

describe("Rodrik's political trilemma at the treaty table", () => {
  it('never holds all three corners', () => {
    for (const architecture of [L, { ...L, fiscalRules: 0, lastResort: 0 }, { ...L, federalBudget: 2 }, { ...L, federalBudget: 1, commonDebt: 1 }]) {
      const r = rodrik(architecture)
      expect([r.integration, r.sovereignty, r.democracy].filter(Boolean).length).toBe(2)
    }
  })

  it('a common purse moves democracy up; without one, something else binds the budgets', () => {
    expect(rodrik({ ...L, federalBudget: 2 }).corner).toBe('federal')
    expect(rodrik({ ...L, fiscalRules: 1, federalBudget: 0 }).bind).toBe('rules')
    expect(rodrik({ ...L, fiscalRules: 0, lastResort: 0, federalBudget: 0 }).bind).toBe('markets')
    expect(rodrikLine(rodrik({ ...L, fiscalRules: 0, lastResort: 0, federalBudget: 0 }))).toMatch(/bond markets/)
  })
})
