import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'
import { TREATY_TABLES } from '../simulation/index.ts'

/**
 * Build the euro through the real app (BRIEF phase 3): treaty tables at the
 * real dates, one step per lever per table, the Council votes, the years run
 * on what was signed, and each era is set against what happened.
 */

afterEach(() => {
  cleanup()
  globalThis.localStorage?.clear()
})

function open(): void {
  render(
    <MemoryRouter initialEntries={['/campaign']}>
      <App />
    </MemoryRouter>,
  )
}

const press = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }))
}
const sign = (): void => {
  fireEvent.click(document.querySelector('[data-sign]') as HTMLElement)
}
const table = (): string | null => document.querySelector('[data-table]')?.getAttribute('data-table') ?? null

describe('build the euro', () => {
  it('opens at Maastricht, one step per lever', () => {
    open()
    expect(table()).toBe('1999')
    press('More Banking union')
    expect(screen.getByRole('button', { name: 'More Banking union' })).toBeDisabled()
    expect(document.querySelector('[data-ladder]')).not.toBeNull()
  })

  it('runs the years after a signature and compares the era with the record', () => {
    open()
    sign()
    expect(document.querySelector('[data-era-recap]')).not.toBeNull()
    expect(document.querySelector('[data-era-chart]')).not.toBeNull()
    expect(table()).toBe('2001')
  })

  it('makes the admission a decision: no signature until it is taken', () => {
    open()
    sign()
    expect(document.querySelector('[data-sign]')).toBeDisabled()
    press('Refuse')
    sign()
    expect(table()).toBe('2004')
  })

  it('lets a union that never returns to the table break', () => {
    open()
    for (let i = 0; i < TREATY_TABLES.length && document.querySelector('[data-sign]') !== null; i += 1) {
      if (document.querySelector('[data-admission]') !== null) press('Admit')
      sign()
    }
    expect(document.querySelector('[data-broken]')).not.toBeNull()
    expect(screen.getByText('The euro did not survive your architecture.')).toBeInTheDocument()
  })

  it('blocks a lone insurance in calm', () => {
    open()
    press('More Lender of last resort')
    expect(screen.getByRole('status').textContent).toMatch(/^Blocked/)
    expect(document.querySelector('[data-sign]')).toBeDisabled()
  })

  it('remembers the construction across visits', () => {
    open()
    sign()
    cleanup()
    open()
    expect(table()).toBe('2001')
  })

  it('takes the chair on the architecture built', () => {
    open()
    fireEvent.click(document.querySelector('[data-play-chapter="sovereign"]') as HTMLElement)
    expect(screen.getByRole('button', { name: 'Enter the first meeting' })).toBeInTheDocument()
  })
})

describe('the advisers at the table', () => {
  it('debate before anything is proposed, and change when the proposal does', () => {
    open()
    const before = [...document.querySelectorAll('[data-adviser]')].map((n) => n.textContent)
    expect(before.length).toBeGreaterThanOrEqual(2)
    press('More Fiscal rules')
    const after = [...document.querySelectorAll('[data-adviser]')].map((n) => n.textContent)
    expect(after).not.toEqual(before)
    expect(document.querySelector('[data-adviser="ordoliberal"]')).not.toBeNull()
  })

  it('name the theories the era lived', () => {
    open()
    sign()
    expect(document.querySelector('[data-lesson="walters"]')).not.toBeNull()
  })
})
