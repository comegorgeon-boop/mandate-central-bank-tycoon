import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { OrderBanner } from './Explain.tsx'

/**
 * Tester round 10: "Raise the rate by 25 bp" over a forecast reading "further"
 * on both lines, and "No reason was given anywhere". The reason was in the
 * detail, which the compact banner drops for the goal line.
 */
describe('the compact order banner keeps the tutor\'s reason', () => {
  it('shows "why" beside the goal when the detail is folded away', () => {
    render(
      <OrderBanner
        command="Raise the rate by 25 bp."
        detail="Goal in 3 meetings, not 6 if you hold. Two years out holding lands nearer target."
        why="Goal in 3 meetings, not 6 if you hold."
        severity="watch"
        compact
        goal="inflation without energy under 3.0 %"
      />,
    )
    expect(screen.getByText('Goal in 3 meetings, not 6 if you hold.')).toBeTruthy()
    expect(screen.queryByText(/holding lands nearer target/)).toBeNull()
  })

  it('says nothing more when there is no reason to give', () => {
    const { container } = render(
      <OrderBanner command="Hold the rate." detail="Do it and you reach the goal." severity="watch" compact goal="inflation without energy under 3.0 %" />,
    )
    expect(container.querySelector('[data-order-why]')).toBeNull()
  })
})
