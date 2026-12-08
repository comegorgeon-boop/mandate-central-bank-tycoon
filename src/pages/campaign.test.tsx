import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { cardAvailable, cardsOn, nextStop, voteAt, type EuropeDecision, type EuropeRun } from '../simulation/index.ts'
import { openingLine } from '../features/meeting/mascotLine.ts'

/**
 * Build Europe (docs/CAMPAGNE-EUROPE.md, part 3): a stop is at most four
 * screens — the moment, the reforms, the ratification, the effect — and on
 * every screen the year, one sentence and one primary button.
 */

afterEach(() => {
  cleanup()
  globalThis.localStorage?.clear()
  vi.useRealTimers()
})

const KEY = 'mandate.campaign.europe.v1'

/** A fixed seed, so the votes are the same on every run of the tests. */
function seeded(seed: string, phase: 'difficulty' | 'arrival' = 'difficulty'): void {
  globalThis.localStorage.setItem(KEY, JSON.stringify({ phase, run: { seed, decisions: [] }, selected: [], recapped: [] }))
}

function open(): void {
  render(
    <MemoryRouter initialEntries={['/campaign']}>
      <App />
    </MemoryRouter>,
  )
}

const phase = (): string | null => document.querySelector('[data-story-phase]')?.getAttribute('data-story-phase') ?? null
const q = (selector: string): HTMLElement | null => document.querySelector(selector)
const all = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)]
const primary = (): HTMLButtonElement => q('[data-primary]') as HTMLButtonElement
const click = (selector: string): void => {
  fireEvent.click(q(selector) as HTMLElement)
}

/** Every screen answers its three questions at the top. */
function expectRules(): void {
  expect(q('[data-story-year]')?.textContent?.length ?? 0).toBeGreaterThan(0)
  expect(all('[data-primary]').length).toBeLessThanOrEqual(1)
}

function toMaastricht(seed = 'tests'): void {
  seeded(seed, 'arrival')
  globalThis.localStorage.setItem('mandate.campaign.difficulty', 'easy')
  open()
  click('[data-start-maastricht]') // arrival → Maastricht
}

describe('the arrival', () => {
  it('a newcomer chooses a difficulty first, easy preselected, then lands on 1950', () => {
    seeded('tests')
    open()
    expect(phase()).toBe('difficulty')
    expect(q('[data-story-difficulty="easy"]')?.getAttribute('aria-pressed')).toBe('true')
    expectRules()
    click('[data-primary]')
    expect(phase()).toBe('arrival')
    expect(q('[data-story-year]')?.textContent).toBe('1950')
    expect(q('[data-mission]')?.textContent).toMatch(/Not necessarily history’s/)
    expect(all('[data-step]')).toHaveLength(3)
    expect(primary().textContent).toBe('Start in 1950')
    expect(q('[data-start-maastricht]')?.textContent).toMatch(/1991/)
    expectRules()
  })

  it('keeps everything else off the arrival: no chair, no sandbox', () => {
    open()
    click('[data-primary]')
    expect(q('[data-play-chapter]')).toBeNull()
    expect(q('[data-open-sandbox]')).toBeNull()
    expect(q('[data-play-prologue]')).toBeNull()
  })

  it('skips the difficulty screen once a difficulty was chosen', () => {
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'hard')
    open()
    expect(phase()).toBe('arrival')
  })
})

describe('a stop, screen by screen (part 3)', () => {
  it('the moment: the year, one sentence, history as a landmark, the two gauges', () => {
    toMaastricht()
    expect(phase()).toBe('moment')
    expect(q('[data-stop]')?.getAttribute('data-stop')).toBe('maastricht')
    expect(q('[data-story-year]')?.textContent).toBe('1992')
    expect(q('[data-record]')?.textContent).toMatch(/^History chose/)
    expect(q('[data-gauge="Support of the peoples"]')).not.toBeNull()
    expect(q('[data-gauge="Sovereignty given up"]')).not.toBeNull()
    expect(primary().textContent).toBe('Choose the response')
    expectRules()
  })

  it('the reforms: several cards can be signed, history is marked, support follows, the detail folds', () => {
    toMaastricht()
    click('[data-primary]')
    expect(phase()).toBe('cards')
    expect(primary()).toBeDisabled()
    expect(primary().textContent).toBe('Pick a card, or Propose nothing')
    expect(all('[data-history-mark]').length).toBeGreaterThan(0)
    expect(q('[data-option="union"]')).not.toBeNull()
    expect(q('[data-option="nothing"]')).not.toBeNull()
    expect((q('[data-by-country]') as HTMLDetailsElement).open).toBe(false)
    const before = q('[data-gauge="Support of the peoples"]')?.getAttribute('aria-label')
    click('[data-option="euro"]')
    click('[data-option="cohesion"]')
    expect(all('[aria-pressed="true"]').length).toBe(2)
    expect(q('[data-gauge="Support of the peoples"]')?.getAttribute('aria-label')).not.toBe(before)
    expect(primary().textContent).toBe('Propose the treaty')
    click('[data-option="nothing"]')
    expect(all('[aria-pressed="true"]').length).toBe(1)
    expect(primary().textContent).toBe('Propose nothing')
    expectRules()
  })

  it('easy: the adviser ticks its cards, in one line', () => {
    toMaastricht()
    click('[data-primary]')
    expect(all('[data-advised]').length).toBeGreaterThan(0)
    expect(q('[data-adviser-line]')?.textContent).toMatch(/^The adviser: sign/)
    expect(q('[data-projection]')).toBeNull()
    // The odds stay on the keys, a figure with its word (judges, wave 3).
    expect(q('[data-option="euro"] [data-card-odds]')?.textContent).toMatch(/^Passes: [<>]?\d+\u00a0% · [a-z]/)
  })

  it('medium: what each card will cause and the real odds; hard: the polls and the debate only', () => {
    toMaastricht()
    cleanup()
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'medium')
    seeded('tests', 'arrival')
    open()
    click('[data-start-maastricht]')
    click('[data-primary]')
    expect(all('[data-card-odds]').length).toBe(all('[data-option]').length)
    expect(q('[data-option="nothing"] [data-card-odds]')?.textContent).toBe('No vote')
    click('[data-option="euro"]')
    expect(q('[data-option="euro"] [data-card-odds]')?.textContent).toBe(`${q('[data-odds]')?.textContent?.replace('passes', 'Passes')} · ${q('[data-option="euro"] [data-card-odds]')?.textContent?.split(' · ')[1]}`)
    expect(q('[data-odds]')?.textContent).toMatch(/passes: [<>]?\d+\u00a0%/)
    expect(q('[data-advised]')).toBeNull()
    cleanup()
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'hard')
    seeded('tests', 'arrival')
    open()
    click('[data-start-maastricht]')
    click('[data-primary]')
    click('[data-option="euro"]')
    expect(q('[data-projection]')).toBeNull()
    expect(q('[data-advised]')).toBeNull()
    expect(q('[data-polls]')?.textContent).toMatch(/about [<>]?\d+\u00a0%/)
    // The key reads the same polls as the meter.
    expect(q('[data-option="euro"] [data-card-odds]')?.textContent).toMatch(new RegExp(`^Polls: ${q('[data-polls]')?.textContent?.replace('polls: ', '').replace(/[<>]/g, '\\$&')} · `))
  })

  it('a treaty goes to the vote country by country, then shows its effect, then the years run to the next stop', () => {
    toMaastricht()
    click('[data-primary]')
    click('[data-option="euro"]')
    click('[data-option="opt-outs"]')
    click('[data-primary]')
    expect(phase()).toBe('vote')
    expect(all('[data-vote]').length).toBe(11)
    // Names fit a phone's column: no "The United Ki…".
    expect(q('[data-vote="uk"]')?.textContent).toMatch(/^Britain/)
    expectRules()
    if (q('[data-remedy]') !== null) click('[data-remedy="revote"]')
    click('[data-primary]')
    expect(phase()).toBe('effect')
    expect(q('[data-effect-line]')?.textContent).toMatch(/^Support/)
    // What was won comes first, in the card's own words.
    expect(q('[data-effects]')?.textContent).toMatch(/A single currency, from \d{4}\. \+ No more devaluations|second vote|dropped/)
    expect(primary().textContent).toBe('Let the years pass')
    click('[data-primary]')
    expect(phase()).toBe('run')
    click('[data-skip]')
    expect(phase()).toBe('moment')
    expect(q('[data-story-year]')?.textContent).toBe('1993')
  })

  it('a no offers the ways out: give up, vote again, or an opt-out for a small country', () => {
    const seed = Array.from({ length: 40 }, (_, i) => `no-${i}`).find((s) => {
      const vote = voteAt({ seed: s, decisions: [{ stop: 'maastricht', cards: ['euro'] }] }, 'maastricht')
      return vote !== null && !vote.step.passed && vote.step.result.blockers.every((id) => id === 'dk' || id === 'ie')
    })!
    toMaastricht(seed)
    click('[data-primary]')
    click('[data-option="euro"]')
    click('[data-primary]')
    expect(q('[data-screen="vote"]')?.getAttribute('data-passed')).toBe('false')
    expect(q('[data-story-line]')?.textContent).toMatch(/said no/)
    expect(all('[data-remedy]').map((b) => b.getAttribute('data-remedy'))).toEqual(['abandon', 'revote', 'optOut'])
    expect(primary()).toBeDisabled()
    click('[data-remedy="optOut"]')
    click('[data-primary]')
    expect(q('[data-effects]')?.textContent).toMatch(/stays out of it/)
  })

  it('remembers where the player was', () => {
    toMaastricht()
    click('[data-primary]')
    cleanup()
    open()
    expect(phase()).toBe('cards')
  })

  it('runs the years on their own', () => {
    vi.useFakeTimers()
    toMaastricht()
    click('[data-primary]')
    click('[data-option="nothing"]')
    click('[data-primary]')
    click('[data-primary]') // effect → run
    expect(phase()).toBe('run')
    for (let step = 0; step < 6; step += 1) {
      act(() => {
        vi.advanceTimersByTime(1_100)
      })
    }
    expect(phase()).toBe('moment')
  })
})

function playThrough(seed: string, difficulty: 'easy' | 'hard', start: 1950 | 1991 = 1991): string[] {
  globalThis.localStorage.setItem('mandate.campaign.difficulty', difficulty)
  seeded(seed, 'arrival')
  open()
  click(start === 1950 ? '[data-primary]' : '[data-start-maastricht]')
  const seen: string[] = []
  for (let guard = 0; guard < 200 && phase() !== 'final'; guard += 1) {
    const now = phase() ?? ''
    seen.push(now)
    if (now === 'cards') {
      const advised = all('[data-option]:has([data-advised])')
      const picks = advised.length > 0 ? advised : all('[data-option]:has([data-history-mark])').slice(0, 1)
      for (const card of picks.length > 0 ? picks : all('[data-option="nothing"]')) fireEvent.click(card)
      click('[data-primary]')
    } else if (now === 'vote') {
      const remedy = q('[data-remedy="optOut"]') ?? q('[data-remedy="revote"]')
      if (remedy !== null) fireEvent.click(remedy)
      click('[data-primary]')
    } else if (now === 'run') click('[data-skip]')
    else click('[data-primary]')
  }
  return seen
}

describe('the eras and the grand recap', () => {
  it('following easy’s adviser beats history, recaps each era, and only then offers the chair and the sandbox', () => {
    const seen = playThrough('grand', 'easy')
    expect(seen.filter((p) => p === 'recap')).toHaveLength(2)
    expect(phase()).toBe('final')
    expect(q('[data-final-verdict]')?.textContent).toMatch(/^Better than/)
    expect(q('[data-lessons]')).not.toBeNull()
    expect(q('[data-gauge="Balassa’s ladder"]')).not.toBeNull()
    expect(q('[data-open-sandbox]')).not.toBeNull()
    // The primary key replays this mode; the chair is the other mode, secondary (test round 4).
    expect(primary().textContent).toBe('Play again from 1991')
    expect(q('[data-take-chair]')?.textContent).toMatch(/^Take the ECB chair/)
    // The score has a scale.
    expect(q('[data-final-scale]')?.textContent).toMatch(/^0 is history’s road/)
    // A win has its reason under the score (the choice that earned most), not a void where the causes of a loss go.
    expect(q('[data-why]')).toBeNull()
    expect(q('[data-why-better] [data-mover]')?.textContent).toMatch(/^\d{4} · .+[+−]\d+$/)
    expect(q('[data-no-euro]')).toBeNull()
  }, 30_000)

  it('from 1950: the Schuman Declaration first, a recap of the founding decades, then Maastricht', () => {
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'easy')
    seeded('fifty', 'arrival')
    open()
    click('[data-primary]')
    expect(q('[data-stop]')?.getAttribute('data-stop')).toBe('schuman')
    expect(q('[data-story-year]')?.textContent).toBe('1950')
    expectRules()
    const seen = playThrough('fifty', 'easy', 1950)
    expect(seen.filter((p) => p === 'recap')).toHaveLength(3)
    expect(q('[data-story-year]')?.textContent).toBe('1950–2024')
    expect(q('[data-era="1950"]')?.textContent).toMatch(/Market [+−]?\d+\u00a0%/)
    expect(q('[data-era="1950"]')?.textContent).not.toMatch(/\+-|\+−/)
    // The trade theory was the 1990 recap's; the final does not tell it twice (QUESTIONS #55).
    expect(q('[data-lesson="viner"]')).toBeNull()
    // One theory, named once: the founding trinity and Maastricht's triangle are the same idea.
    const ids = all('[data-lesson]').map((li) => li.getAttribute('data-lesson'))
    expect(ids.includes('triangle') && (ids.includes('realignments') || ids.includes('quartet'))).toBe(false)
    // One theory open, the rest folded under a header that says how many.
    expect(q('[data-more-lessons] summary')?.textContent).toMatch(/^More theories you lived(One|Two|Three|Four|Five)$/)
    expect(q('[data-final-score]')?.getAttribute('data-gap')).toMatch(/^-?\d+$/)
    // The final names the choices that moved the score, each against history's at its stop.
    const movers = all('[data-mover]')
    expect(movers.length).toBeGreaterThan(0)
    expect(movers.length).toBeLessThanOrEqual(3)
    for (const li of movers) expect(li.textContent).toMatch(/^\d{4} · .+[+−]\d+$/)
  }, 60_000)

  it('1950: cards that exclude each other wear round marks, and the line says so', () => {
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'medium')
    seeded('fifty', 'arrival')
    open()
    click('[data-primary]') // arrival → the Schuman moment
    click('[data-primary]') // → the cards
    expect(phase()).toBe('cards')
    expect(q('[data-story-line]')?.textContent).toMatch(/only one/)
    expect(q('[data-option="coal"]')?.hasAttribute('data-exclusive')).toBe(true)
    expect(q('[data-option="fta"]')?.hasAttribute('data-exclusive')).toBe(true)
    expect(q('[data-option="union"]')?.hasAttribute('data-exclusive')).toBe(false)
    click('[data-option="coal"]')
    click('[data-option="union"]')
    click('[data-option="fta"]')
    const pressed = all('[data-option][aria-pressed="true"]').map((b) => b.getAttribute('data-option'))
    expect(pressed.sort()).toEqual(['fta', 'union'])
  })

  it('a failed era says why: its chain of causes, each with the theory that predicted it', () => {
    // The bare euro (part 6, road 5): Maastricht's money and nothing else.
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'hard')
    seeded('a', 'arrival')
    open()
    click('[data-start-maastricht]')
    for (let guard = 0; guard < 200 && !(phase() === 'recap' && q('[data-screen="recap"]')?.getAttribute('data-era') === 'euro'); guard += 1) {
      const now = phase()
      if (now === 'cards') {
        const stop = q('[data-choice]')?.getAttribute('data-choice')
        click(stop === 'maastricht' ? '[data-option="euro"]' : '[data-option="nothing"]')
        click('[data-primary]')
      } else if (now === 'vote') {
        const remedy = q('[data-remedy="optOut"]') ?? q('[data-remedy="revote"]')
        if (remedy !== null) fireEvent.click(remedy)
        click('[data-primary]')
      } else if (now === 'run') click('[data-skip]')
      else click('[data-primary]')
    }
    const why = all('[data-why] [data-cause]')
    expect(why.length).toBeGreaterThan(1)
    expect(why.length).toBeLessThanOrEqual(3)
    expect(why.map((li) => li.getAttribute('data-cause'))).toContain('De Grauwe')
    expect(q('[data-theory]')).toBeNull() // the chain names the theories; no second lecture
  }, 60_000)

  it('the bands come with their optional mini-game, at 1972 and 1979', () => {
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'easy')
    globalThis.localStorage.setItem(
      KEY,
      JSON.stringify({ phase: 'moment', run: { seed: 'b', start: 1950, decisions: ['schuman', 'edc', 'rome', 'cap', 'empty-chair', 'werner'].map((stop) => ({ stop, cards: ['nothing'] })) }, selected: [], recapped: [] }),
    )
    open()
    expect(q('[data-stop]')?.getAttribute('data-stop')).toBe('snake')
    expect(q('[data-play-prologue="snake"]')).not.toBeNull()
  })

  it('takes the chair on the Europe built, at the chosen difficulty', () => {
    playThrough('chair', 'hard')
    click('[data-take-chair]')
    expect(document.body.textContent).toContain(openingLine('hard'))
  }, 30_000)
})

/**
 * A tester's road from 1950 (test round 4): a federal Europe early, every
 * no answered with a second vote. It leaves 2020 with nothing to sign, and
 * second votes at 1986 and 2010 on most seeds. The seed is searched, not
 * pinned, so an engine change moves the road rather than breaking the test.
 */
const TESTER: Readonly<Record<string, readonly string[]>> = {
  schuman: ['fta', 'union'],
  rome: ['with-britain'],
  cap: ['aids'],
  werner: ['currency-now'],
  snake: ['funds'],
  'monetary-system': ['greece-later'],
  'single-act': ['market', 'capital'],
  maastricht: ['budget', 'resort'],
  pact: ['mobility'],
  entry: ['core'],
  east: ['deepen'],
  constitution: ['constitution'],
  crash: ['banking', 'stimulus'],
  debt: ['eurobonds', 'ecb', 'reinsurance'],
  whatever: ['deposits', 'eurobonds', 'reinsurance'],
  'greece-again': ['grexit'],
}

/** The tester's run, stopped before `until` (or played to the end). */
function testerRun(seed: string, until: string | null = null): { run: EuropeRun; onlyNothing: boolean; refused: string[] } {
  let run: EuropeRun = { seed, decisions: [], start: 1950 }
  const refused: string[] = []
  for (let guard = 0; guard < 40; guard += 1) {
    const view = nextStop(run)
    if (view === null) break
    const available = cardsOn(view).filter((c) => cardAvailable(c, view.standing, view.founding))
    if (view.stop.id === until) return { run, onlyNothing: available.length === 1 && available[0]?.kind === 'nothing', refused }
    const picks = available.filter((c) => (TESTER[view.stop.id] ?? []).includes(c.id)).map((c) => c.id)
    const decision: EuropeDecision = { stop: view.stop.id, cards: picks.length > 0 ? picks : ['nothing'] }
    run = { ...run, decisions: [...run.decisions, decision] }
    const vote = voteAt(run, view.stop.id)
    if (vote !== null && !vote.step.passed) {
      refused.push(view.stop.id)
      run = { ...run, decisions: run.decisions.map((d, i) => (i === run.decisions.length - 1 ? { ...d, onRefusal: 'revote' as const } : d)) }
    }
  }
  return { run, onlyNothing: false, refused }
}

function stateAt(phase: string, run: EuropeRun, recapped: readonly string[] = []): void {
  globalThis.localStorage.setItem(KEY, JSON.stringify({ phase, run, selected: [], recapped }))
}

describe('round 4: what a naive tester tripped on', () => {
  it('a stop with nothing left to sign says so, and its one key proposes nothing', () => {
    // 2024, not 2020: the pandemic now always has its own answer left, permanent reinsurance (QUESTIONS #58).
    const seed = Array.from({ length: 60 }, (_, i) => `r4-${i}`).find((s) => testerRun(s, 'draghi').onlyNothing)
    expect(seed).toBeDefined()
    expect(testerRun(seed!, 'pandemic').onlyNothing).toBe(false)
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'medium')
    stateAt('cards', testerRun(seed!, 'draghi').run, ['founding', 'maastricht', 'euro', 'future'])
    open()
    expect(q('[data-only-nothing]')).not.toBeNull()
    expect(q('[data-story-line]')?.textContent).toMatch(/Nothing is left to sign/)
    expect(primary()).not.toBeDisabled()
    expect(primary().textContent).toBe('Propose nothing')
    click('[data-primary]')
    expect(phase()).toBe('effect')
  }, 30_000)

  it('never prints 0 % or 100 % for a vote, and says once that a vote is a draw', () => {
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'medium')
    seeded('fifty', 'arrival')
    open()
    click('[data-primary]')
    click('[data-primary]')
    expect(all('[data-draw-note]')).toHaveLength(1)
    for (const id of all('[data-option]').map((b) => b.getAttribute('data-option'))) {
      click(`[data-option="${id}"]`)
      const text = `${q('[data-odds]')?.textContent ?? ''} ${all('[data-card-odds]').map((p) => p.textContent).join(' ')}`
      expect(text).not.toMatch(/(^|[^<>\d])(0|100)\u00a0?%/)
      click(`[data-option="${id}"]`)
    }
  })

  it('cards that exclude each other sit under a "Pick one" header', () => {
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'medium')
    seeded('fifty', 'arrival')
    open()
    click('[data-primary]')
    click('[data-primary]')
    const one = q('[data-pick="one"]')
    expect(one?.textContent).toMatch(/^Pick one/)
    expect(one?.querySelector('[data-option="coal"]')).not.toBeNull()
    expect(q('[data-pick="any"] [data-option="union"]')).not.toBeNull()
  })

  it('shows the second vote’s result, in the years that reach it', () => {
    const seed = Array.from({ length: 60 }, (_, i) => `r4-${i}`).find((s) => testerRun(s).refused.includes('debt'))
    expect(seed).toBeDefined()
    const { run } = testerRun(seed!)
    const upTo = run.decisions.findIndex((d) => d.stop === 'debt')
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'medium')
    stateAt('run', { ...run, decisions: run.decisions.slice(0, upTo + 1) }, ['founding', 'maastricht'])
    open()
    expect(q('[data-revote]')).toBeNull()
    click('[data-next-year]') // 2010 → 2011, the second vote
    expect(q('[data-revote]')?.textContent).toMatch(/2011, the second vote/)
  }, 60_000)

  it('the years hold each sentence long enough to read', () => {
    vi.useFakeTimers()
    const { run } = testerRun('r4-6')
    const upTo = run.decisions.findIndex((d) => d.stop === 'snake')
    stateAt('run', { ...run, decisions: run.decisions.slice(0, upTo + 1) })
    open()
    act(() => {
      vi.advanceTimersByTime(5_000)
    })
    // 1972 → 1979 used to be over in under five seconds.
    expect(phase()).toBe('run')
  }, 30_000)

  it('the final replays from where the run began', () => {
    const { run } = testerRun('r4-6')
    stateAt('final', run, ['founding', 'maastricht', 'euro'])
    open()
    expect(primary().textContent).toBe('Play again from 1950')
    expect(q('[data-final-scale]')).not.toBeNull()
    click('[data-primary]')
    expect(phase()).toBe('moment')
    expect(q('[data-stop]')?.getAttribute('data-stop')).toBe('schuman')
  }, 30_000)
})

/** The fourth naive tester's saved road (QUESTIONS #58), to the stop named. */
const ROUND4: readonly EuropeDecision[] = [
  { stop: 'schuman', cards: ['coal'] },
  { stop: 'edc', cards: ['army'], onRefusal: 'revote' },
  { stop: 'rome', cards: ['common-market', 'with-britain'] },
  { stop: 'cap', cards: ['aids'] },
  { stop: 'werner', cards: ['currency-bank'] },
  { stop: 'snake', cards: ['nothing'] },
  { stop: 'monetary-system', cards: ['nothing'] },
  { stop: 'single-act', cards: ['capital', 'champions'] },
  { stop: 'maastricht', cards: ['cohesion'] },
  { stop: 'pact', cards: ['mobility', 'social'] },
  { stop: 'east', cards: ['widen', 'funds'] },
]
const round4 = (through: string): EuropeRun => ({ seed: '2R98-Q6T5', start: 1950, decisions: ROUND4.slice(0, ROUND4.findIndex((d) => d.stop === through) + 1) })

describe('round 4 again: Build Europe after the fourth naive tester', () => {
  it('a reload remembers that the 1950–1990 recap was seen', () => {
    stateAt('run', round4('pact'), ['founding', 'maastricht'])
    open()
    click('[data-skip]')
    // Before, "founding" was dropped on load and the recap came back at nearly every "Next stop".
    expect(phase()).toBe('moment')
  }, 30_000)

  it('the years after 1992 on a one-money road say what it lived, not the EMS crisis', () => {
    stateAt('run', round4('maastricht'), ['founding'])
    open()
    let seen = ''
    for (let guard = 0; guard < 10 && phase() === 'run'; guard += 1) {
      seen += ` ${q('[data-story-line]')?.textContent ?? ''}`
      if (q('[data-next-year]') === null) break
      click('[data-next-year]')
    }
    expect(seen).not.toMatch(/pound|lira|forced out of the band/)
    expect(seen).toMatch(/No band to attack/)
  }, 30_000)

  it('a card that goes to no vote is acknowledged on the next screen', () => {
    stateAt('effect', round4('east'), ['founding', 'maastricht'])
    open()
    expect(q('[data-gain="widen"]')?.textContent).toMatch(/Admit them in 2004: decided/)
    expect(document.body.textContent).not.toMatch(/Nothing new/)
  }, 30_000)

  it('the support after a choice gives its net change since the last screen, and both parts', () => {
    stateAt('effect', round4('rome'), [])
    open()
    // 1954's screen showed about 75; the second vote of 1955 and the years took it to 68, Rome added 2.
    expect(q('[data-effect-line]')?.textContent).toMatch(/^Support falls by \d+ since 1954\.$/)
    expect(q('[data-support-parts]')?.textContent).toMatch(/−\d+ over the years/)
    expect(q('[data-support-parts]')?.textContent).toMatch(/\+2 by your choice/)
  }, 30_000)

  it('the army history lost is not marked as what history chose, and 1954 offers no Irish precedent', () => {
    globalThis.localStorage.setItem('mandate.campaign.difficulty', 'medium')
    stateAt('cards', round4('schuman'), [])
    open()
    expect(q('[data-option="army"] [data-history-mark]')?.textContent).toBe('History tried it; it failed')
    click('[data-option="army"]')
    click('[data-primary]')
    if (phase() === 'vote' && all('[data-remedy]').length > 0) expect(document.body.textContent).not.toMatch(/Ireland/)
  }, 30_000)
})

