import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createRunConfig, startRun, SIMULATION_VERSION } from '../../simulation/index.ts'
import { TopicTabs } from './TopicTabs.tsx'

const session = startRun(
  createRunConfig({ institution: 'ecb', difficulty: 'medium', seed: 'topics', simulationVersion: SIMULATION_VERSION }),
)

describe('summaries that unfold (BRIEF, PHASE 2bis, point 4)', () => {
  it('shows four tabs, each with its state in a word, and no detail by default', () => {
    const { container } = render(<TopicTabs observation={session.observation} />)
    const tabs = [...container.querySelectorAll('[data-topic]')]
    expect(tabs.map((tab) => tab.getAttribute('data-topic'))).toEqual(['prices', 'jobs', 'growth', 'markets'])
    for (const tab of tabs) expect(tab.textContent).toMatch(/[▾▴]\s*\S+/)
    expect(container.querySelector('[data-topic-detail]')).toBeNull()
  })

  it('unfolds one topic at a time, and folds it again', () => {
    const { container } = render(<TopicTabs observation={session.observation} />)
    fireEvent.click(container.querySelector('[data-topic="prices"]')!)
    expect(container.querySelector('[data-topic-detail]')?.textContent).toMatch(/Core inflation/)
    fireEvent.click(container.querySelector('[data-topic="markets"]')!)
    expect(container.querySelectorAll('[data-topic-detail]')).toHaveLength(1)
    expect(container.querySelector('[data-topic-detail]')?.getAttribute('data-topic-detail')).toBe('markets')
    fireEvent.click(container.querySelector('[data-topic="markets"]')!)
    expect(container.querySelector('[data-topic-detail]')).toBeNull()
  })
})
