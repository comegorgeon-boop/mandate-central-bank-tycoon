import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'
import { OPENING } from '../simulation/index.ts'

/**
 * **The game is really smaller at the start.** (BRIEF phase 2a)
 *
 * Meeting one has one figure, one lever and one objective — measured before
 * the opening at 620 words and 72 figures on a phone. Then the rest arrives
 * one element at a time, each with its sentence. These assert what a newcomer
 * actually gets drawn, through the real app, not the schedule.
 */

afterEach(() => {
  cleanup()
  globalThis.localStorage?.clear()
})

function start(): void {
  render(
    <MemoryRouter initialEntries={['/play/setup']}>
      <App />
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByLabelText('Scenario seed', { selector: 'input' }), {
    target: { value: 'OPENING' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Start the mandate' }))
  fireEvent.click(screen.getByRole('button', { name: 'Enter the first meeting' }))
}

function hold(): void {
  const skip = screen.queryByRole('button', { name: 'Skip to the meeting' })
  if (skip !== null) fireEvent.click(skip)
  fireEvent.click(document.querySelector('[data-confirm]') as HTMLElement)
  const skipAgain = screen.queryByRole('button', { name: 'Skip to the meeting' })
  if (skipAgain !== null) fireEvent.click(skipAgain)
}

const gauges = (): string[] =>
  [...document.querySelectorAll('[data-gauge]')].map((node) => node.getAttribute('data-gauge') ?? '')

describe('the opening', () => {
  it('opens with one figure, one dial and one sentence', () => {
    start()
    expect(gauges()).toEqual(['inflation'])
    expect(document.querySelector('[data-confirm]')).not.toBeNull()
    expect(document.querySelector('[data-open-room]')).toBeNull()
    expect(screen.queryByRole('tab')).toBeNull()
    expect(screen.getByText(OPENING[0].arrival)).toBeInTheDocument()
    expect(screen.queryByText('If you take it')).toBeNull()
  })

  it('brings employment at the second meeting, and says why', () => {
    start()
    hold()
    expect(gauges()).toContain('unemployment')
    const step = OPENING.find((entry) => entry.element === 'employment')
    expect(screen.getByText(step?.arrival ?? '—')).toBeInTheDocument()
  })

  it('gives the full desk at once to a player who asks for it', () => {
    render(
      <MemoryRouter initialEntries={['/play/setup']}>
        <App />
      </MemoryRouter>,
    )
    fireEvent.click(document.querySelector('[data-full-desk]') as HTMLElement)
    fireEvent.click(screen.getByRole('button', { name: 'Start the mandate' }))
    fireEvent.click(screen.getByRole('button', { name: 'Enter the first meeting' }))
    // The room is either open or one click away — not held back.
    const roomReachable =
      screen.queryAllByRole('tab').length > 0 || document.querySelector('[data-open-room]') !== null
    expect(roomReachable).toBe(true)
  })
})
