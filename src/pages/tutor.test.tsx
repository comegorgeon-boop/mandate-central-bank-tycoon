import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from '../App'

/*
 * Easy's tutor on screen (BRIEF, PHASE 2bis, point 3): the order line says
 * the exact move, and "Do it" does it. Played to the end by pressing nothing
 * else, an easy mandate ends with the objective met.
 */
function start(seed: string): void {
  render(
    <MemoryRouter initialEntries={['/play/setup']}>
      <App />
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByLabelText('Scenario seed', { selector: 'input' }), { target: { value: seed } })
  fireEvent.click(screen.getByRole('button', { name: 'Start the mandate' }))
  fireEvent.click(screen.getByRole('button', { name: 'Enter the first meeting' }))
}

function onward(): void {
  const skip = screen.queryByRole('button', { name: 'Skip to the meeting' })
  if (skip !== null) fireEvent.click(skip)
  const next = screen.queryByRole('button', { name: 'Continue to the next meeting' })
  if (next !== null) fireEvent.click(next)
}

describe('the tutor on screen', () => {
  it('says the move in the order line and wins when followed', () => {
    start('TUTOR')
    const order = document.querySelector('[data-order]')
    expect(order?.textContent).toMatch(/Hold the rate|Raise the rate by \d+ bp|Cut the rate by \d+ bp/)
    for (let meeting = 0; meeting < 40; meeting += 1) {
      const follow = document.querySelector('[data-follow-tutor]')
      if (follow === null) break
      fireEvent.click(follow)
      onward()
    }
    expect(screen.getByRole('heading', { name: /Objective met/ })).toBeInTheDocument()
  }, 120_000)

  it('starts the dial on the move the tutor gives, so the big button agrees with the order', () => {
    start('TUTOR')
    const order = document.querySelector('[data-order]')?.textContent ?? ''
    const button = document.querySelector('[data-confirm]')?.textContent ?? ''
    if (/Hold the rate/.test(order)) expect(button).toMatch(/Hold/)
    else expect(button).toMatch(/Take it/)
  })
})
