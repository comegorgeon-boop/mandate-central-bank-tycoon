import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createRunConfig, startRun, SIMULATION_VERSION } from '../../simulation/index.ts'
import { TradeOff, projectsInFigures } from './TradeOff.tsx'

const session = (difficulty: 'easy' | 'medium' | 'hard') =>
  startRun(createRunConfig({ institution: 'fed', difficulty, seed: 'trade', simulationVersion: SIMULATION_VERSION }))

describe('the trade-off under the dial (BRIEF, PHASE 2bis, points 5 and 6)', () => {
  it('prints figures only on the omniscient rungs', () => {
    expect(projectsInFigures(session('easy'))).toBe(true)
    expect(projectsInFigures(session('medium'))).toBe(true)
    expect(projectsInFigures(session('hard'))).toBe(false)
  })

  it('bends at once: a rise buys inflation and costs jobs', () => {
    const { container } = render(<TradeOff session={session('medium')} move={150} />)
    const rows = [...container.querySelectorAll('li')].map((li) => li.textContent ?? '')
    expect(rows[0]).toMatch(/^Inflation.*−\d/)
    expect(rows[1]).toMatch(/^Unemployment.*\+\d/)
  })
})
