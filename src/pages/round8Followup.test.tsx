import { cleanup, fireEvent, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'
import { historyRun } from '../simulation/index.ts'

/**
 * Build Europe after tester round 8, the follow-up (QUESTIONS #69, follow-up): the home page carries a Europe
 * on as it carries a mandate on, and political union at "<5 %" says why it is on the table.
 */

afterEach(() => {
  cleanup()
  globalThis.localStorage?.clear()
})

const KEY = 'mandate.campaign.europe.v1'
const q = (selector: string): HTMLElement | null => document.querySelector(selector)

function open(path: string): void {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

/** History's road from Maastricht, stopped before the `n`-th decision, on the cards screen. */
function storeAt(n: number, phase: string, seed = 'tests'): void {
  const run = historyRun(seed, 1991)
  globalThis.localStorage.setItem(KEY, JSON.stringify({ phase, run: { ...run, decisions: run.decisions.slice(0, n) }, selected: [], recapped: [] }))
}

describe('the home page carries a Europe on (tester round 8)', () => {
  it('a Europe under way reads "Carry on", with its seed and last stop, where the Build Europe door was', () => {
    storeAt(3, 'cards', 'abcd')
    open('/')
    const door = q('[data-europe-resume]')
    expect(door).not.toBeNull()
    expect(door?.getAttribute('href')).toBe('/campaign')
    expect(door?.textContent).toMatch(/^Carry on/)
    expect(door?.textContent).toMatch(/Build Europe, easy · seed abcd · now at \d{4}, /) // at the cards, the stop it is at (tester round 9)
    // One door to /campaign, not two.
    expect(document.querySelectorAll('[data-campaign-link]')).toHaveLength(1)
  })

  it('no game, a game not started, or a game finished: the plain Build Europe door', () => {
    open('/')
    expect(q('[data-europe-resume]')).toBeNull()
    expect(q('[data-campaign-link]')?.textContent).toMatch(/^Build Europe/)
    cleanup()
    storeAt(0, 'arrival')
    open('/')
    expect(q('[data-europe-resume]')).toBeNull()
    cleanup()
    storeAt(5, 'final')
    open('/')
    expect(q('[data-europe-resume]')).toBeNull()
  })
})

describe('political union stays open without a dead card on every table (tester rounds 8 and 10)', () => {
  it('at "<5 %" it is one line under the keys that puts it on the table, never "almost no chance"', () => {
    let seen = 0
    for (let n = 1; n <= 8; n += 1) {
      cleanup()
      globalThis.localStorage.clear()
      globalThis.localStorage.setItem('mandate.campaign.difficulty', 'medium')
      storeAt(n, 'cards')
      open('/campaign')
      const line = q('[data-union-long-shot]')
      if (line === null) continue
      seen += 1
      expect(q('[data-option="union"]')).toBeNull()
      expect(line.textContent).toMatch(/passes: <5\u00a0?%|passes: <5 %/)
      expect(line.textContent).toMatch(/every people must say yes/)
      expect(line.textContent).not.toMatch(/almost no chance/)
      fireEvent.click(q('[data-union-long-shot] button') as HTMLElement)
      expect(q('[data-option="union"]')?.getAttribute('aria-pressed')).toBe('true')
    }
    expect(seen).toBeGreaterThan(0)
  }, 60_000)
})
