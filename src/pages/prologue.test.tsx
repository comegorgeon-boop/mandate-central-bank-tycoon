import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'
import { BAND_CHAPTERS } from '../simulation/index.ts'

/**
 * The prologue through the real app (BRIEF phase 3): a currency in its band,
 * the trilemma lived and then named, on the campaign's difficulty scale.
 */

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

const action = (name: 'hold' | 'realign' | 'leave'): void => {
  fireEvent.click(document.querySelector(`[data-band-action="${name}"]`) as HTMLElement)
}
const setPremium = (value: number): void => {
  fireEvent.change(screen.getByRole('slider'), { target: { value: String(value) } })
}

describe('the prologue', () => {
  it('opens the 1970s on the Werner plan', () => {
    open('/campaign/prologue/snake')
    expect(document.querySelector('[data-band-before]')?.textContent).toMatch(/Werner plan, 1970/)
  })

  it('is reached from the campaign', () => {
    // From the 1993 stop that follows the year the chapter is set in, as one discreet link (tester round 6:
    // it was offered in 1979, for a game set in 1992).
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'easy')
    const history: Record<string, string[]> = { schuman: ['coal'], rome: ['common-market'], snake: ['band'], 'monetary-system': ['anchored'], 'single-act': ['market', 'capital'], maastricht: ['euro', 'opt-outs'] }
    const before = ['schuman', 'edc', 'rome', 'cap', 'empty-chair', 'werner', 'snake', 'monetary-system', 'single-act', 'maastricht'].map((stop) => ({ stop, cards: history[stop] ?? ['nothing'], onRefusal: 'optOut' }))
    globalThis.localStorage.setItem('mandate.campaign.europe.v1', JSON.stringify({ phase: 'moment', run: { seed: 'p', start: 1950, decisions: before }, selected: [], recapped: [] }))
    open('/campaign')
    fireEvent.click(document.querySelector('[data-play-prologue="ems"]') as HTMLElement)
    expect(document.querySelector('[data-band-period="1992 Q1"]')).not.toBeNull()
  })

  it('1992: an undefended band breaks, and the recap names what broke it', () => {
    open('/campaign/prologue/ems')
    setPremium(0)
    for (let i = 0; i < BAND_CHAPTERS.ems.periods.length; i += 1) {
      const button = document.querySelector('[data-band-action="hold"]')
      if (button === null) break
      fireEvent.click(button)
    }
    expect(document.querySelector('[data-band-recap]')?.textContent).toMatch(/market won/)
    expect(document.querySelector('[data-band-lesson]')?.textContent).toMatch(/Mundell’s trilemma/)
  })

  it('shows which corners of the triangle are held, and leaving trades one for another', () => {
    open('/campaign/prologue/ems')
    expect(document.querySelector('[data-corner="fixedRate"]')?.getAttribute('data-held')).toBe('yes')
    expect(document.querySelector('[data-corner="ownPolicy"]')?.getAttribute('data-held')).toBe('no')
    action('leave')
    expect(document.querySelector('[data-corner="fixedRate"]')?.getAttribute('data-held')).toBe('no')
    expect(document.querySelector('[data-corner="ownPolicy"]')?.getAttribute('data-held')).toBe('yes')
  })

  it('medium previews the next period; easy has an adviser whose road is never forced out', () => {
    globalThis.localStorage?.setItem('mandate.campaign.difficulty', 'medium')
    open('/campaign/prologue/snake')
    expect(document.querySelector('[data-band-preview]')).not.toBeNull()
    cleanup()
    globalThis.localStorage?.setItem('mandate.campaign.difficulty', 'easy')
    open('/campaign/prologue/snake')
    expect(document.querySelector('[data-band-preview]')).toBeNull()
    for (let i = 0; i < BAND_CHAPTERS.snake.periods.length; i += 1) {
      fireEvent.click(document.querySelector('[data-band-follow]') as HTMLElement)
    }
    expect(document.querySelector('[data-band-recap]')?.textContent).not.toMatch(/market won/)
  })
})

describe('the prologue on the instrument (test round 4)', () => {
  it('always offers the way back, and the verdict says what the cost means', () => {
    open('/campaign/prologue/snake')
    expect(document.querySelector('[data-band-back]')?.getAttribute('href')).toBe('/campaign')
    for (let i = 0; i < BAND_CHAPTERS.snake.periods.length; i += 1) {
      const button = document.querySelector('[data-band-action="hold"]')
      if (button === null) break
      fireEvent.click(button)
    }
    expect(document.querySelector('[data-band-cost]')?.textContent).toMatch(/Lower is better/)
    expect(document.querySelector('[data-band-cost]')?.textContent).toMatch(/adviser’s road/)
    expect(document.querySelector('[data-band-back]')).not.toBeNull()
  })
})
