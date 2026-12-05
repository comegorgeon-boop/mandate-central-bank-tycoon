import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'

afterEach(() => {
  cleanup()
  globalThis.localStorage?.clear()
})

function open(path: string): void {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

const outcome = (): string => document.querySelector('[data-sandbox-outcome]')?.textContent ?? ''

describe('the sandbox (BRIEF phase 3)', () => {
  it('is reached from the campaign, under Other modes once the story has been played', () => {
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'easy')
    globalThis.localStorage.setItem('mandate.campaign.europe.v1', JSON.stringify({ phase: 'final', run: { seed: 's', decisions: [] }, selected: [], recapped: [] }))
    open('/campaign')
    fireEvent.click(document.querySelector('[data-open-sandbox]') as HTMLElement)
    expect(document.querySelector('[data-sandbox-lever="lastResort"]')).not.toBeNull()
  })

  it('frees every lever — several steps at once, no Council — and reruns history on it', () => {
    open('/campaign/sandbox')
    const before = outcome()
    expect(before).toMatch(/union breaks/) // Maastricht bare, as the naive road
    for (let i = 0; i < 2; i += 1) fireEvent.click(screen.getByRole('button', { name: 'More Lender of last resort' }))
    for (let i = 0; i < 3; i += 1) fireEvent.click(screen.getByRole('button', { name: 'More Banking union' }))
    expect(screen.getByRole('button', { name: 'More Banking union' })).toBeDisabled()
    expect(outcome()).not.toEqual(before)
    expect(outcome()).toMatch(/What was actually built/)
  })

  it('still charges sovereignty', () => {
    open('/campaign/sandbox')
    const start = Number(document.querySelector('[data-sandbox-sovereignty]')?.textContent)
    fireEvent.click(screen.getByRole('button', { name: 'More Federal budget' }))
    expect(Number(document.querySelector('[data-sandbox-sovereignty]')?.textContent)).toBeGreaterThan(start)
  })

  it('takes the chair on the architecture built', () => {
    open('/campaign/sandbox')
    fireEvent.click(document.querySelector('[data-sandbox-chair="sovereign"]') as HTMLElement)
    expect(screen.getByRole('button', { name: 'Enter the first meeting' })).toBeInTheDocument()
    // The briefing says what is happening and on what (phase 4 walk).
    expect(document.querySelector('[data-briefing-scenario]')?.textContent?.length ?? 0).toBeGreaterThan(80)
    expect(document.querySelector('[data-briefing-architecture]')?.textContent).toMatch(/you built/)
    expect(document.body.textContent).not.toMatch(/fictional and generated/)
  })
})

describe('the future chapter in the sandbox', () => {
  it('runs 2025–2040 on the architecture, and draws another future on demand', () => {
    open('/campaign/sandbox')
    const events = () => document.querySelector('[data-future-events]')?.textContent ?? ''
    const first = events()
    expect(first).toMatch(/20[2-4]\d/)
    expect(document.querySelector('[data-future-ending]')?.textContent).toMatch(/Cost of the future/)
    fireEvent.click(document.querySelector('[data-future-again]') as HTMLElement)
    expect(events()).not.toEqual(first)
  })
})

describe('two speeds and the 2024 report, in the sandbox', () => {
  it('splits core and periphery on the architecture built', () => {
    open('/campaign/sandbox')
    expect(document.querySelector('[data-core]')?.textContent).toMatch(/France/)
    expect(document.querySelector('[data-periphery]')?.textContent).toMatch(/Spain/)
  })

  it('sets the report’s road beside the future, with its sovereignty price', () => {
    open('/campaign/sandbox')
    expect(document.querySelector('[data-future-plan]')?.textContent).toMatch(/2024 report.*more sovereignty/)
  })
})

describe('the future on a union already gone', () => {
  it('says the union broke before 2025, not in the future', () => {
    open('/campaign/sandbox') // Maastricht bare breaks in the 2010s
    expect(document.querySelector('[data-future-ending]')?.textContent).toMatch(/no union left: it broke in 20[12]\d/)
  })
})
