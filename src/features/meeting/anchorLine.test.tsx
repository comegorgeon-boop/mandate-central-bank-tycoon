import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION, createRunConfig, startRun, type Difficulty } from '../../simulation/index.ts'
import { AnchorLine } from './QuickMeeting.tsx'
import { AnchorDebriefPanel } from '../result/AnchorDebriefPanel.tsx'

const session = (scenario: 'transitory_ecb_2021' | null, difficulty: Difficulty = 'medium') =>
  startRun(
    createRunConfig({ institution: 'ecb', difficulty, seed: 'ANCHOR-1', simulationVersion: SIMULATION_VERSION, ...(scenario === null ? {} : { scenario }) }),
  )

describe('the anchor on the quick surface (QUESTIONS #39, point 2)', () => {
  it('shows one figure and one word wherever the anchor is hidden, and nothing on easy', () => {
    const { container, unmount } = render(<AnchorLine session={session('transitory_ecb_2021')} />)
    expect(container.querySelector('[data-anchor-line]')?.textContent).toMatch(/^Belief in the target \d+ % (holding|slipping|recovering): people who expect inflation back on target$/)
    unmount()
    // Fictional medium hides its anchor too (QUESTIONS #52): reading it is the decision.
    const fictional = render(<AnchorLine session={session(null)} />)
    expect(fictional.container.querySelector('[data-anchor-line]')).not.toBeNull()
    fictional.unmount()
    expect(render(<AnchorLine session={session(null, 'easy')} />).container.textContent).toBe('')
  })

  it('says it is a survey on hard', () => {
    const { container } = render(<AnchorLine session={session('transitory_ecb_2021', 'hard')} />)
    expect(container.textContent).toMatch(/^Belief in the target, surveyed/)
  })

  it('reveals the anchor after the run, with both camps', () => {
    const { container } = render(<AnchorDebriefPanel session={session('transitory_ecb_2021')} />)
    expect(container.querySelector('[data-anchor-debrief]')).not.toBeNull()
    expect(container.querySelectorAll('[data-camp]')).toHaveLength(2)
  })
})
