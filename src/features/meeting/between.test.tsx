import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SIMULATION_VERSION, createRunConfig, startRun, type IntervalFrame, type ObservationSet } from '../../simulation/index.ts'
import { IntervalPlayer } from './IntervalPlayer.tsx'
import { PressConference } from './PressConference.tsx'
import { BulletinFlash } from './BulletinFlash.tsx'
import { pledgeQuestion, pressQuestion, stanceOf } from './pressConference.ts'
import { pricedMoveBp } from './surprise.ts'

const frame = (progress: number, expected: number, long: number): IntervalFrame => ({
  progress,
  timeYears: progress / 8,
  markets: { market_expected_rate: expected, long_rate: long },
  dispatches: [],
})

const FRAMES = [frame(0.25, 4.1, 4.0), frame(0.5, 4.2, 4.0), frame(0.75, 4.3, 3.95), frame(1, 4.4, 3.9)]
const BEFORE = {
  indicators: { market_expected_rate: { value: 4.0 }, long_rate: { value: 4.0 } },
} as unknown as ObservationSet

describe('the interval: what you did, what moved, one key', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('says the move in one line and reads each market against the reading before the decision', () => {
    const { container } = render(<IntervalPlayer frames={FRAMES} onDone={() => {}} move={50} before={BEFORE} />)
    expect(container.querySelector('[data-interval-decision]')?.textContent).toBe('+50 bpYou raised the rate.')
    act(() => vi.advanceTimersByTime(6000))
    const expected = container.querySelector('[data-interval-reading="market_expected_rate"]')
    const long = container.querySelector('[data-interval-reading="long_rate"]')
    expect(expected?.textContent).toContain('+0.40')
    expect(expected?.textContent).toContain('Markets now expect a higher rate.')
    expect(long?.textContent).toContain('−0.10')
    expect(long?.textContent).toContain('Loans and mortgages get cheaper.')
  })

  it('keeps one key, which names the meeting it opens once the quarter is over', () => {
    const done = vi.fn()
    render(<IntervalPlayer frames={FRAMES} onDone={done} move={0} />)
    expect(screen.getByRole('button', { name: 'Skip to the meeting' })).toBeTruthy()
    act(() => vi.advanceTimersByTime(6000))
    const open = screen.getByRole('button', { name: 'Open the meeting' })
    expect(screen.getAllByRole('button')).toHaveLength(1)
    fireEvent.click(open)
    expect(done).toHaveBeenCalledTimes(1)
  })

  it('says a hold as a hold', () => {
    const { container } = render(<IntervalPlayer frames={FRAMES} onDone={() => {}} move={0} />)
    expect(container.querySelector('[data-interval-decision]')?.textContent).toBe('HoldYou held the rate.')
  })
})

describe('the press conference: each answer shows its price', () => {
  const session = startRun(createRunConfig({ institution: 'fed', difficulty: 'medium', seed: 'PRESS', simulationVersion: SIMULATION_VERSION }))
  const priced = pricedMoveBp(session) ?? 0
  const step = (bp: number) => Math.round(bp / 25) * 25

  it('reads words against the move as the engine charges them', () => {
    expect(stanceOf('dovish', 50)).toBe('fights')
    expect(stanceOf('hawkish', -50)).toBe('fights')
    expect(stanceOf('hawkish', 50)).toBe('backs')
    expect(stanceOf('hawkish', 0)).toBe('none') // a hold contradicts no words (#68)
    expect(stanceOf('neutral', 50)).toBe('none')
  })

  it('prints the stake on every key, and keeps the hooks the tools click', () => {
    const move = Math.max(25, step(priced + 75))
    const question = pressQuestion(session, move)
    expect(question).not.toBeNull()
    const onAnswer = vi.fn()
    const { container } = render(<PressConference question={question!} onAnswer={onAnswer} />)
    expect(container.querySelector('[data-press] [data-press-question]')).not.toBeNull()
    expect(container.querySelector('[data-press-answer="more"]')?.textContent).toContain('Expectations move further.')
    expect(container.querySelector('[data-press-answer="enough"]')?.textContent).toContain('Costs credibility.')
    expect(container.querySelector('[data-press-answer="meeting"]')?.textContent).toContain('Promises nothing.')
    fireEvent.click(container.querySelector('[data-press-answer="meeting"]')!)
    expect(onAnswer.mock.calls[0]?.[0].id).toBe('meeting')
  })

  it('prints a dated pledge as what it pays and what it charges', () => {
    const question = pledgeQuestion(session)
    expect(question).not.toBeNull()
    const soon = question!.answers.find((a) => a.id === 'soon')!
    expect(soon.stake.stance).toBe('pledge')
    expect(soon.stake.line).toMatch(/^Kept \+[\d.]+, missed −[\d.]+ credibility\.$/)
    expect(soon.say).toMatch(/^Within \d+ meetings\.$/)
  })
})

describe('the bulletin', () => {
  it('names the severity in a word and calls an unmoved reading unchanged', () => {
    const { container } = render(
      <BulletinFlash
        bulletin={{
          kind: 'major_event',
          severity: 'urgent',
          label: 'Newswire',
          headline: 'A bank fails',
          meaning: 'Funding markets froze.',
          readings: [
            { label: 'Growth', before: '2.0%', after: '2.0%', worse: false },
            { label: 'Unemployment', before: '5.0%', after: '5.6%', worse: true },
          ],
        }}
        onDismiss={() => {}}
      />,
    )
    expect(container.querySelector('[data-bulletin="major_event"]')?.textContent).toContain('Urgent')
    const readings = [...container.querySelectorAll('.bt-bulletin-reading')].map((r) => r.textContent)
    expect(readings[0]).toContain('unchanged')
    expect(readings[1]).toContain('worse')
    expect(container.querySelector('[data-bulletin-dismiss]')).not.toBeNull()
  })
})
