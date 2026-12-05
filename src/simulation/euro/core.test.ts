import { describe, expect, it } from 'vitest'
import { coreAndPeriphery } from './core.ts'
import { runHistory } from './history.ts'
import { HISTORICAL_CHOICES, REFERENCE_STRATEGIES } from './strategies.ts'

describe('core and periphery (Bayoumi–Eichengreen), on the player’s history', () => {
  const read = (choices: typeof HISTORICAL_CHOICES) => coreAndPeriphery(runHistory(choices))
  const of = (rows: ReturnType<typeof read>, id: string) => rows.find((r) => r.member === id)

  it('on what was built, France is core and Spain and Greece are not', () => {
    const rows = read(HISTORICAL_CHOICES)
    expect(of(rows, 'fr')?.core).toBe(true)
    expect(of(rows, 'es')?.core).toBe(false)
    expect(of(rows, 'gr')?.core).toBe(false)
  })

  it('the architecture moves it: cushioning the periphery pulls its cycle toward the core', () => {
    const history = of(read(HISTORICAL_CHOICES), 'es')?.correlation ?? 0
    const expert = of(read(REFERENCE_STRATEGIES.expert), 'es')?.correlation ?? 0
    expect(expert).toBeGreaterThan(history + 0.2)
  })
})
