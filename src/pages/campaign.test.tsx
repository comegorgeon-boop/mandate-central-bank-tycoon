import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'
import { TREATY_TABLES } from '../simulation/index.ts'
import { openingLine } from '../features/meeting/mascotLine.ts'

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
    press('More Labour mobility')
    expect(screen.getByRole('button', { name: 'More Labour mobility' })).toBeDisabled()
    expect(document.querySelector('[data-ladder]')).not.toBeNull()
    // Rodrik's caption waits for the first signature ("again" points back
    // at a prologue a newcomer has not played); then Maastricht keeps the
    // nations' budgets, under rules.
    expect(document.querySelector('[data-rodrik]')).toBeNull()
    sign()
    expect(document.querySelector('[data-rodrik]')?.getAttribute('data-rodrik')).toBe('straitjacket')
  })

  it('brings each institution with the crisis that asked for it (BRIEF, PHASE 2bis, point 8)', () => {
    open()
    expect(screen.queryByRole('button', { name: 'More Banking union' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'More Lender of last resort' })).toBeNull()
    sign() // 1999
    press('Admit')
    sign() // 2001
    sign() // 2004
    expect(table()).toBe('2008')
    expect(screen.getByRole('button', { name: 'More Banking union' })).toBeEnabled()
    expect(document.querySelector('[data-born-of="bankingUnion"]')?.textContent).toMatch(/crash/)
    expect(screen.queryByRole('button', { name: 'More Lender of last resort' })).toBeNull()
  })

  it('once a table is signed, folds the difficulty to one word and puts the prologue under the tables', () => {
    open()
    expect(document.querySelector('[data-campaign-difficulty-folded]')).toBeNull()
    sign() // 1999
    expect(document.querySelector('[data-campaign-difficulty-folded] summary')?.textContent).toMatch(/Difficulty: (Easy|Medium|Hard)/)
    const table = document.querySelector('[data-table]') as Node
    const prologue = document.querySelector('[data-prologue]') as Node
    expect(table.compareDocumentPosition(prologue) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows the criteria and what they miss at an admission table', () => {
    open()
    sign() // 1999
    expect(table()).toBe('2001')
    expect(document.querySelector('[data-criterion="deficit"]')?.getAttribute('data-met')).toBe('yes')
    expect(document.querySelector('[data-criterion="debt"]')?.getAttribute('data-met')).toBe('no')
    expect(document.querySelector('[data-admission-real]')?.textContent).toMatch(/Trade with the area/)
  })

  it('runs the years after a signature and compares the era with the record', () => {
    open()
    sign()
    expect(document.querySelector('[data-era-recap]')).not.toBeNull()
    // Two years (1999–2000) draw no chart: a flat line in an empty box.
    expect(document.querySelector('[data-era-chart]')).toBeNull()
    expect(table()).toBe('2001')
    press('Admit')
    sign()
    expect(document.querySelector('[data-era-chart]')).not.toBeNull()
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
    press('More Structural funds')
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

describe('the campaign on the difficulty scale (BRIEF, PHASE 2bis, point 8)', () => {
  const choose = (name: 'Easy' | 'Medium' | 'Hard'): void => {
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}`) }))
  }

  it('a newcomer starts on easy, as in the rate game', () => {
    open()
    expect(screen.getByRole('button', { name: /^Easy/ }).getAttribute('aria-pressed')).toBe('true')
  })

  it('easy: an adviser names the package, and Do it signs it', () => {
    open()
    choose('Easy')
    expect(document.querySelector('[data-table-adviser]')).not.toBeNull()
    expect(document.querySelector('[data-era-preview]')).toBeNull()
    // The order of this screen comes before the levers (first-five walk).
    const adviser = document.querySelector('[data-table-adviser]') as Node
    const lever = document.querySelector('[data-lever]') as Node
    expect(adviser.compareDocumentPosition(lever) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    fireEvent.click(document.querySelector('[data-follow-adviser]') as HTMLElement)
    expect(table()).toBe('2001')
    // The adviser answers the admission too.
    expect(document.querySelector('[data-table-adviser]')?.textContent).toMatch(/Admit|Refuse/)
  })

  it('medium: the table shows what the package does to its era, against signing nothing', () => {
    open()
    choose('Medium')
    expect(document.querySelector('[data-era-preview]')?.textContent).toMatch(/^Signing nothing: 1999–2000/)
    press('More Labour mobility')
    expect(document.querySelector('[data-era-preview]')?.textContent).toMatch(/1999–2000, as proposed: .*Signing nothing/)
    expect(document.querySelector('[data-era-preview-rest]')?.textContent).toMatch(/^To 20\d\d, if nothing more is signed/)
    expect(document.querySelector('[data-table-adviser]')).toBeNull()
  })

  it('fold behind one line on easy, where the adviser has named the package; stay open above it', () => {
    open()
    choose('Easy')
    expect(document.querySelector('[data-debate-folded]')?.textContent).toMatch(/The debate · \d voices/)
    choose('Medium')
    expect(document.querySelector('[data-debate-folded]')).toBeNull()
    expect(document.querySelector('[data-debate]')).not.toBeNull()
  })

  it('hard: only the debate', () => {
    open()
    choose('Hard')
    expect(document.querySelector('[data-era-preview]')).toBeNull()
    expect(document.querySelector('[data-table-adviser]')).toBeNull()
    expect(document.querySelectorAll('[data-adviser]').length).toBeGreaterThanOrEqual(2)
  })

  it('remembers the choice and takes the chair at it', () => {
    open()
    choose('Hard')
    cleanup()
    open()
    expect(screen.getByRole('button', { name: /^Hard/ })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(document.querySelector('[data-play-chapter="sovereign"]') as HTMLElement)
    expect(document.body.textContent).toContain(openingLine('hard'))
    expect(document.body.textContent).not.toContain(openingLine('medium'))
  })
})

describe('the end of the campaign: where your euro stands', () => {
  const finalVerdict = () => document.querySelector('[data-final-verdict]')?.textContent ?? ''

  it("following easy's adviser lands on the good side of history, on the scale of roads", () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: /^Easy/ }))
    for (let i = 0; i < TREATY_TABLES.length + 2 && document.querySelector('[data-final-recap]') === null; i += 1) {
      if (document.querySelector('[data-admission]') !== null) press('Admit')
      fireEvent.click(document.querySelector('[data-follow-adviser]') as HTMLElement)
    }
    expect(finalVerdict()).toMatch(/^Better than/)
    expect(document.querySelector('[data-road-scale]')).not.toBeNull()
    expect(document.querySelector('[data-road-you]')).not.toBeNull()
  })

  it('signing nothing hurts, and the verdict says so', () => {
    open()
    for (let i = 0; i < TREATY_TABLES.length + 2 && document.querySelector('[data-final-recap]') === null; i += 1) {
      if (document.querySelector('[data-admission]') !== null) press('Admit')
      sign()
    }
    expect(finalVerdict()).toMatch(/bare Maastricht|Worse than/)
  })
})
