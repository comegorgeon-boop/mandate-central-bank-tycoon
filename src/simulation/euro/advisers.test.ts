// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { LAUNCH_ARCHITECTURE, withLever } from './architecture.ts'
import { treatyDebate, type DebateContext } from './advisers.ts'

const context: DebateContext = {
  year: 2010,
  crisis: true,
  spread: { member: 'Spain', value: 480 },
  unemployment: { member: 'Spain', value: 21 },
}

describe('the advisers at the treaty table', () => {
  it('puts the two schools that disagree most face to face', () => {
    const lines = treatyDebate(LAUNCH_ARCHITECTURE, withLever(LAUNCH_ARCHITECTURE, 'lastResort', 1), context)
    expect(lines.length).toBeGreaterThanOrEqual(2)
    expect(lines.length).toBeLessThanOrEqual(3)
    expect(lines.some((l) => l.side === 'for')).toBe(true)
    expect(lines.some((l) => l.side === 'against')).toBe(true)
    expect(lines.map((l) => l.adviser)).toContain('ordoliberal')
  })

  it('quotes the player’s own state', () => {
    const lines = treatyDebate(LAUNCH_ARCHITECTURE, withLever(LAUNCH_ARCHITECTURE, 'lastResort', 1), context)
    expect(lines.map((l) => l.line).join(' ')).toMatch(/480 bp/)
  })

  it('argues over what to propose when nothing is on the table', () => {
    const lines = treatyDebate(LAUNCH_ARCHITECTURE, LAUNCH_ARCHITECTURE, context)
    expect(lines.length).toBeGreaterThanOrEqual(2)
    expect(new Set(lines.map((l) => l.line)).size).toBe(lines.length)
  })

  it('gives every school a line on every lever it cares about, both ways', () => {
    for (const lever of ['federalBudget', 'fiscalRules', 'lastResort', 'commonDebt'] as const) {
      const up = treatyDebate(LAUNCH_ARCHITECTURE, withLever(LAUNCH_ARCHITECTURE, lever, 1), context)
      const built = withLever(LAUNCH_ARCHITECTURE, lever, 1)
      const down = treatyDebate(built, LAUNCH_ARCHITECTURE, context)
      expect(up.length, lever).toBeGreaterThanOrEqual(2)
      expect(down.length, lever).toBeGreaterThanOrEqual(2)
    }
  })

  it('never puts words in a real person’s mouth', () => {
    const lines = treatyDebate(LAUNCH_ARCHITECTURE, withLever(LAUNCH_ARCHITECTURE, 'federalBudget', 1), context)
    for (const line of lines) {
      expect(line.line).not.toMatch(/["“”]/)
      expect(line.label).not.toMatch(/says|said/)
    }
  })
})

describe('the sovereigntist (BRIEF phase 3, the calls to leave)', () => {
  const context: DebateContext = { year: 2010, crisis: true, spread: { member: 'Greece', value: 900 }, unemployment: { member: 'Spain', value: 20 } }
  it('speaks against rules from above, where the ordoliberal speaks for them', () => {
    const lines = treatyDebate(LAUNCH_ARCHITECTURE, withLever(LAUNCH_ARCHITECTURE, 'fiscalRules', 1), context)
    expect(lines.find((line) => line.adviser === 'sovereigntist')?.side).toBe('against')
    expect(lines.find((line) => line.adviser === 'ordoliberal')?.side).toBe('for')
  })
})
