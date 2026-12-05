import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { FOUNDING, NO_PICKS, STOPS, advice, currentChoice, scoreOf, withPick, HISTORY_SCORE, type StoryPicks } from '../features/campaign/story/script.ts'
import { openingLine } from '../features/meeting/mascotLine.ts'

/**
 * The euro campaign as the storyboard draws it (docs/STORYBOARD-EURO.md): one
 * screen per moment, and on every screen the year, one sentence and one
 * primary button.
 */

afterEach(() => {
  cleanup()
  globalThis.localStorage?.clear()
  vi.useRealTimers()
})

function open(): void {
  render(
    <MemoryRouter initialEntries={['/campaign']}>
      <App />
    </MemoryRouter>,
  )
}

const phase = (): string | null => document.querySelector('[data-story-phase]')?.getAttribute('data-story-phase') ?? null
const q = (selector: string): HTMLElement | null => document.querySelector(selector)
const primary = (): HTMLButtonElement => q('[data-primary]') as HTMLButtonElement
const click = (selector: string): void => {
  fireEvent.click(q(selector) as HTMLElement)
}
const pick = (id: string): void => click(`[data-option="${id}"]`)

/** Every screen of the storyboard answers its three questions at the top. */
function expectRules(): void {
  expect(q('[data-story-year]')?.textContent?.length ?? 0).toBeGreaterThan(0)
  expect(document.querySelectorAll('[data-primary]').length).toBeLessThanOrEqual(1)
}

function toTable(): void {
  open()
  click('[data-primary]') // difficulty → arrival
  click('[data-primary]') // arrival → Maastricht
}

describe('the arrival (screens 0 and 1)', () => {
  it('a newcomer chooses a difficulty first, easy preselected, then lands on 1991', () => {
    open()
    expect(phase()).toBe('difficulty')
    expect(q('[data-story-difficulty="easy"]')?.getAttribute('aria-pressed')).toBe('true')
    expectRules()
    click('[data-primary]')
    expect(phase()).toBe('arrival')
    expect(q('[data-story-year]')?.textContent).toBe('1991 — Maastricht')
    expect(q('[data-mission]')?.textContent).toMatch(/Not necessarily history’s/)
    expect(document.querySelectorAll('[data-step]')).toHaveLength(3)
    expect(primary().textContent).toBe('Take your seat at the table')
    expectRules()
  })

  it('keeps everything else off the arrival: no chair, no sandbox, no ladder, no "sign nothing"', () => {
    open()
    click('[data-primary]')
    expect(q('[data-play-chapter]')).toBeNull()
    expect(q('[data-open-sandbox]')).toBeNull()
    expect(q('[data-ladder]')).toBeNull()
    expect(document.body.textContent).not.toMatch(/Sign nothing/i)
    // The prologue is one discreet link.
    expect(q('[data-play-prologue="ems"]')?.textContent).toMatch(/1992/)
  })

  it('skips the difficulty screen once a difficulty was chosen', () => {
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'hard')
    open()
    expect(phase()).toBe('arrival')
  })
})

describe('the table of Maastricht (screens 2 to 5)', () => {
  it('asks one choice per screen, in order, with the sovereignty gauge and the mark of history', () => {
    toTable()
    for (const [index, choice] of FOUNDING.entries()) {
      expect(q('[data-screen="choice"]')?.getAttribute('data-choice')).toBe(choice.id)
      expect(q('[data-kicker]')?.textContent).toBe(`Maastricht · choice ${index + 1} of ${FOUNDING.length}`)
      expect(q('[data-gauge="Sovereignty given up"]')).not.toBeNull()
      expect(document.querySelectorAll('[data-history-mark]')).toHaveLength(1)
      expect(primary()).toBeDisabled()
      expectRules()
      pick(choice.options[0]!.id)
      expect(primary().textContent).toBe('Sign this choice')
      click('[data-primary]')
    }
    expect(phase()).toBe('treaty')
  })

  it('easy: the adviser names one option, in one line', () => {
    toTable()
    expect(document.querySelectorAll('[data-advised]')).toHaveLength(1)
    expect(q('[data-adviser-line]')).not.toBeNull()
    expect(q('[data-projection]')).toBeNull()
  })

  it('medium: each option says what it will cause; hard: only what it brings and costs', () => {
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'medium')
    open()
    click('[data-primary]')
    expect(document.querySelectorAll('[data-projection]').length).toBe(FOUNDING[0]!.options.length)
    expect(q('[data-advised]')).toBeNull()
    cleanup()
    globalThis.localStorage.clear()
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'hard')
    open()
    click('[data-primary]')
    expect(q('[data-projection]')).toBeNull()
    expect(q('[data-advised]')).toBeNull()
  })
})

function signTreaty(): void {
  toTable()
  for (const choice of FOUNDING) {
    pick(choice.options.find((option) => option.history === true)!.id)
    click('[data-primary]')
  }
}

describe('the treaty, the years, the stops (screens 6 to 9)', () => {
  it('shows the treaty in two columns, two opposed advisers, and launches 1999', () => {
    signTreaty()
    expect(document.querySelectorAll('[data-treaty-row]')).toHaveLength(FOUNDING.length)
    expect(document.querySelectorAll('[data-adviser]').length).toBeLessThanOrEqual(2)
    expect(primary().textContent).toBe('Launch the euro — 1999')
    expectRules()
  })

  it('runs the years on their own and stops at the next decision: Greece', () => {
    vi.useFakeTimers()
    signTreaty()
    click('[data-primary]')
    expect(phase()).toBe('run')
    expect(q('[data-run-year]')?.getAttribute('data-run-year')).toBe('1999')
    for (let step = 0; step < 10; step += 1) {
      act(() => {
        vi.advanceTimersByTime(1_100)
      })
    }
    expect(phase()).toBe('choice')
    expect(q('[data-screen="choice"]')?.getAttribute('data-choice')).toBe('greece')
    expect(q('[data-story-year]')?.textContent).toBe('2001')
  })

  it('after Greece, the years run to the crisis, recap with the record, then show the shock before the choice', () => {
    signTreaty()
    click('[data-primary]') // launch
    click('[data-skip]')
    pick('admit')
    click('[data-primary]')
    click('[data-skip]')
    expect(phase()).toBe('recap')
    expect(q('[data-striking]')?.textContent).toMatch(/^With your euro, .* In history/)
    expect(q('[data-theory]')).not.toBeNull()
    expect(primary().textContent).toBe('Continue — 2010')
    expectRules()
    click('[data-primary]')
    expect(phase()).toBe('shock')
    expect(document.querySelectorAll('[data-shock-member]').length).toBeGreaterThan(0)
    click('[data-primary]')
    expect(q('[data-screen="choice"]')?.getAttribute('data-choice')).toBe('debt-crisis')
    expect(q('[data-story-line]')?.textContent).toMatch(/one institution/)
  })

  it('remembers where the player was', () => {
    signTreaty()
    cleanup()
    open()
    expect(phase()).toBe('treaty')
  })
})

function playThrough(choose: (picks: StoryPicks) => string): void {
  globalThis.localStorage.setItem('mandate.campaign.difficulty', 'easy')
  open()
  click('[data-primary]')
  let picks = NO_PICKS
  for (let guard = 0; guard < 60 && phase() !== 'final'; guard += 1) {
    if (phase() === 'choice') {
      const id = choose(picks)
      picks = withPick(picks, id)
      pick(id)
      click('[data-primary]')
    } else if (phase() === 'run') click('[data-skip]')
    else click('[data-primary]')
  }
}

describe('the grand recap', () => {
  it('following easy’s adviser beats history, and only then offers the chair and the sandbox', () => {
    playThrough((picks) => advice(picks)!.id)
    expect(phase()).toBe('final')
    expect(q('[data-final-verdict]')?.textContent).toMatch(/^Better than/)
    expect(q('[data-lessons]')).not.toBeNull()
    expect(q('[data-gauge="Balassa’s ladder"]')).not.toBeNull()
    expect(q('[data-open-sandbox]')).not.toBeNull()
    expect(primary().textContent).toMatch(/^Take the ECB chair/)
  })

  it('takes the chair on the architecture built, at the chosen difficulty', () => {
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'hard')
    playThrough((picks) => currentChoice(picks)!.options[0]!.id)
    click('[data-primary]')
    expect(document.body.textContent).toContain(openingLine('hard'))
  })

  it('history’s own choices land close to history', () => {
    let picks = NO_PICKS
    while (currentChoice(picks) !== null) {
      picks = withPick(picks, currentChoice(picks)!.options.find((option) => option.history === true)!.id)
    }
    expect(picks.stops).toHaveLength(STOPS.length)
    expect(Math.abs(scoreOf(picks) - HISTORY_SCORE)).toBeLessThan(5)
  })
})
