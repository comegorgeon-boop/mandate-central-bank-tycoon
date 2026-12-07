import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from '../App'

/**
 * The briefing is a mission card: the inherited economy on three gauges with
 * their targets, the mandate in one line, and one magenta key. The prose is
 * folded.
 */
function startOnBriefing(seed: string): void {
  render(
    <MemoryRouter initialEntries={['/play/setup']}>
      <App />
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByLabelText('Scenario seed', { selector: 'input' }), { target: { value: seed } })
  fireEvent.click(screen.getByRole('button', { name: 'Start the mandate' }))
}

describe('the briefing', () => {
  it('shows the three vitals with their targets, the mandate line and one key', () => {
    startOnBriefing('CARD')
    expect(screen.getByRole('heading', { name: 'Federal Reserve' })).toBeInTheDocument()

    const gauges = [...document.querySelectorAll('[data-gauge]')].map((el) => el.getAttribute('data-gauge'))
    expect(gauges).toEqual(['inflation', 'unemployment', 'growth'])
    for (const plate of document.querySelectorAll('[data-gauge]')) {
      expect(plate.textContent).toMatch(/(target|floor) −?\d+\.\d %/)
    }

    expect(document.querySelector('[data-briefing-mandate]')?.textContent).toMatch(/Do not break the economy/)
    expect(document.querySelectorAll('.in-key--you')).toHaveLength(1)
    expect(document.querySelector('[data-briefing-deck]')?.textContent).toMatch(/\d\.\d\d/)
  })

  it('folds the prose behind a lid that says its state', () => {
    startOnBriefing('CARD')
    const fold = document.querySelector('[data-folded="briefing-brief"]') as HTMLDetailsElement | null
    expect(fold).not.toBeNull()
    expect(fold?.querySelector('summary')?.textContent).toMatch(/points/)
    expect(fold?.textContent).toMatch(/What you are trying to do|published figures/)
  })

  it('leads into meeting one', () => {
    startOnBriefing('CARD')
    fireEvent.click(screen.getByRole('button', { name: 'Enter the first meeting' }))
    expect(document.querySelector('[data-briefing-deck]')).toBeNull()
  })
})
