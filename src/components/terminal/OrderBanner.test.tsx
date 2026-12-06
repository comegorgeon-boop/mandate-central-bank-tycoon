import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { OrderBanner } from './Explain.tsx'

describe('OrderBanner early remedies (BRIEF, PHASE 2bis, point 6)', () => {
  it('gives each watched fast ending a button that takes its remedy', () => {
    const onAct = vi.fn()
    render(
      <OrderBanner
        command="Hold the line."
        detail="Nothing needs fixing."
        severity="calm"
        early={[{ line: 'Risk: systemic banking crisis. Shore up the banks.', onAct }]}
      />,
    )
    expect(screen.getByText(/Risk: systemic banking crisis/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Do it now, rate held' }))
    expect(onAct).toHaveBeenCalledOnce()
  })
})
