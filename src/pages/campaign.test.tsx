import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'

/**
 * The euro-area campaign through the real app (BRIEF phase 3): the treaty
 * table prices every proposal in sovereignty, the Council votes by economic
 * position, and the chapter is played on what was adopted.
 */

afterEach(() => {
  cleanup()
  globalThis.localStorage?.clear()
})

function openTable(): void {
  render(
    <MemoryRouter initialEntries={['/campaign']}>
      <App />
    </MemoryRouter>,
  )
  fireEvent.click(document.querySelector('[data-convene="sovereign"]') as HTMLElement)
}

const press = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }))
}

describe('the campaign', () => {
  it('lists the chapters, with the ones not yet playable said so', () => {
    openTable()
    expect(document.querySelectorAll('[data-chapter]').length).toBeGreaterThan(4)
    expect(screen.getAllByText('Being built.').length).toBeGreaterThan(0)
    expect(document.querySelector('[data-ladder]')).not.toBeNull()
  })

  it('blocks a lone insurance and adopts a bargain', () => {
    openTable()
    press('More Lender of last resort')
    press('Put it to the Council')
    expect(screen.getByRole('status').textContent).toMatch(/^Blocked/)

    press('More Fiscal rules')
    press('Put it to the Council')
    expect(screen.getByRole('status').textContent).toBe('Adopted.')
    const stored = JSON.parse(globalThis.localStorage.getItem('mandate.campaign.v1') ?? '{}')
    expect(stored.architecture).toBe('002100010')
  })

  it('plays the chapter on the adopted architecture', () => {
    openTable()
    press('More Banking union')
    press('Put it to the Council')
    fireEvent.click(document.querySelector('[data-play-chapter]') as HTMLElement)
    expect(screen.getByRole('button', { name: 'Enter the first meeting' })).toBeInTheDocument()
    const save = JSON.parse(globalThis.localStorage.getItem('mandate.campaign.v1') ?? '{}')
    expect(save.architecture).toBe('011000010')
  })
})
