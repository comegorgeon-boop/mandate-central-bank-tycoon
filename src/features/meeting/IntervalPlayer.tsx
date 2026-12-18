import { useEffect, useRef, useState } from 'react'
import {
  calendarLabel,
  getSeries,
  type IntervalDispatch,
  type IntervalFrame,
  type ObservationSet,
  type SeriesId,
} from '../../simulation/index.ts'
import { Roll, TrendArrow, fmt } from '../../components/instrument/parts.tsx'
import './between.css'

/**
 * The quarter passing.
 *
 * The player confirms a decision and, instead of cutting to the next meeting,
 * watches the interval elapse: the date advances, the market prices move, and
 * the dispatches arrive at the moment the consequence actually landed.
 *
 * Every number on screen is one the engine computed. The frames come from
 * `advanceTrueStateTraced` — the states the integrator genuinely passed
 * through — and carry only the exactly-observed market prices, because those
 * are the only series a player could really watch move in real time. The
 * inflation print is not here, and its absence is the point: markets move
 * while you watch, statistics arrive late.
 *
 * Wave 3 (December 2026) redrew it as a short instrument moment on the deck,
 * because naive testers said it showed what they did but not what it changed,
 * and skipped it. Three things now, top to bottom: what you did (one line,
 * your figure in magenta), the two market readings as coloured plates with an
 * arrow and what the move means for borrowers, and one key at the foot of the
 * screen, under the thumb. The deck is dark so the orange effect that follows
 * reads as a second, different moment.
 *
 * It runs for a few seconds and then *stops*, holding its last frame until the
 * player opens the meeting. It is skippable at any point by Enter, Space,
 * Escape or a click, and can be switched off entirely; a reader who has asked
 * their system for reduced motion never sees it at all. See
 * `features/settings/settings.ts`.
 */

/**
 * How long the whole interval takes, in milliseconds.
 *
 * Four frames, so a little over a second each. The interval *stops* at the
 * end and waits: watching a quarter go by is only worth doing if you are
 * allowed to finish looking at it.
 */
const DURATION_MS = 5200

/**
 * Series shown as a moving figure, in the order they matter. Two, the ones a
 * rate decision moves on the day. Four read as "four numbers I don't
 * understand" to a naive tester (December 2026).
 */
const WATCHED: readonly SeriesId[] = ['market_expected_rate', 'long_rate']

/** Plain names, for the one screen a newcomer meets between every meeting. */
const PLAIN: Readonly<Partial<Record<SeriesId, string>>> = {
  market_expected_rate: 'Where markets expect your rate in a year',
  long_rate: 'Long-term borrowing rate',
}

/**
 * What each direction means outside the dealing room. Not "because of your
 * decision": markets also move on news, and a hold can see rates rise. The
 * line says what changed for people, which is the thing testers could not find.
 */
const MEANS: Readonly<Partial<Record<SeriesId, Record<-1 | 0 | 1, string>>>> = {
  market_expected_rate: {
    1: 'Markets now expect a higher rate.',
    0: 'Markets expect about the same rate.',
    [-1]: 'Markets now expect a lower rate.',
  },
  long_rate: {
    1: 'Loans and mortgages get dearer.',
    0: 'Loans and mortgages cost about the same.',
    [-1]: 'Loans and mortgages get cheaper.',
  },
}

function Reading({
  seriesId,
  frames,
  upto,
  before,
  move = null,
}: {
  readonly seriesId: SeriesId
  readonly frames: readonly IntervalFrame[]
  readonly upto: number
  readonly before: ObservationSet | null
  /** The rate move decided, so a reading against it is said as such. */
  readonly move?: number | null
}) {
  const series = getSeries(seriesId)
  const decimals = series?.decimals ?? 2
  // From the reading before the decision, so the day's own jump counts: a
  // market price is published without lag or noise, so the meeting's reading
  // is the same series the frames carry. The first frame when there is none.
  const first = before?.indicators[seriesId]?.value ?? frames[0]?.markets[seriesId] ?? null
  const latest = frames[upto]?.markets[seriesId] ?? null
  const change = first !== null && latest !== null ? latest - first : null
  const heading: -1 | 0 | 1 =
    change === null || Math.abs(change) < 10 ** -decimals / 2 ? 0 : change > 0 ? 1 : -1
  const percent = series?.unit?.startsWith('%') ?? false

  return (
    <div
      data-interval-reading={seriesId}
      className={seriesId === 'long_rate' ? 'bt-reading bt-reading--long in-plate' : 'bt-reading bt-reading--expect in-plate'}
    >
      <span className="bt-reading-name in-label">{PLAIN[seriesId] ?? series?.label ?? seriesId}</span>
      <span className="bt-reading-fig">
        <span className="bt-reading-big in-num">
          <Roll text={latest === null ? '—' : fmt(latest, { decimals })} />
        </span>
        {percent && latest !== null && <span className="bt-reading-unit">%</span>}
      </span>
      {change !== null && (
        <span className="bt-reading-move">
          <TrendArrow heading={heading} />
          <span className="bt-reading-change in-num">
            <Roll text={fmt(change, { decimals, sign: true })} />
          </span>
          {/* Since the last meeting's reading, the day's jump included
              (QUESTIONS #70): the effect screen's "on the day" and "without
              your move" are other quantities, and say so. */}
          {percent && <span className="bt-reading-unit">pt since the last meeting</span>}
        </span>
      )}
      {/* The words wait for a tenth of a point (QUESTIONS #66): "−0.01 pt ·
          Loans and mortgages get cheaper" the day after a +100 bp rise read
          as the game contradicting itself (tester round 7). */}
      <p className="bt-reading-word">{readingWord(seriesId, change !== null && Math.abs(change) < 0.1 ? 0 : heading, move)}</p>
    </div>
  )
}

/**
 * What a reading's move means, said against the decision where they part
 * (QUESTIONS #68): "You cut the rate." over "Markets now expect a higher
 * rate." read as the game contradicting itself (tester round 8). The market
 * can still go the other way — on the news, on its benchmark — and then the
 * line says so instead of hiding it.
 */
export function readingWord(seriesId: SeriesId, heading: -1 | 0 | 1, move: number | null): string {
  const plain = MEANS[seriesId]?.[heading] ?? ''
  if (move === null || move === 0 || heading === 0 || Math.sign(move) === heading) return plain
  const yours = move > 0 ? 'your rise' : 'your cut'
  if (seriesId === 'market_expected_rate') return `Markets expect a ${heading > 0 ? 'higher' : 'lower'} rate a year out, despite ${yours}.`
  return plain
}

/**
 * The decision, in one line: the figure is the player's own, so it is
 * magenta. With the tools it moved (QUESTIONS #68): "You held the rate." after
 * arming bond buying denied the decision the player took (tester round 8).
 */
function Decision({ move, tools }: { readonly move: number; readonly tools: readonly string[] }) {
  const rate = move === 0 ? 'You held the rate' : `You ${move > 0 ? 'raised' : 'cut'} the rate`
  return (
    <p data-interval-decision="" className="bt-you">
      <span className="bt-you-fig in-num">{move === 0 ? (tools.length > 0 ? 'Tools' : 'Hold') : `${fmt(move, { decimals: 0, sign: true })} bp`}</span>
      <span>{tools.length === 0 ? `${rate}.` : `${rate}; ${tools.join(', ')}.`}</span>
    </p>
  )
}

export function IntervalPlayer({
  frames,
  onDone,
  move = null,
  before = null,
  tools = [],
  dateLabel = null,
}: {
  /** The tools the decision moved, in words ("bond buying", "close discount window"). */
  readonly tools?: readonly string[]
  /**
   * The date the interval runs to, in a historical mandate (QUESTIONS #68):
   * the header said "March 4, 2010" while the interval said "January, year 1".
   */
  readonly dateLabel?: string | null
  readonly frames: readonly IntervalFrame[]
  readonly onDone: () => void
  /** The rate move just decided, in basis points; null when unknown. */
  readonly move?: number | null
  /** The published set at the meeting the decision was taken, if any. */
  readonly before?: ObservationSet | null
}) {
  const [index, setIndex] = useState(0)
  // The interval holds on its last frame until the player says otherwise.
  const [finished, setFinished] = useState(false)
  // Held in a ref so the effect below does not restart on every tick.
  const doneRef = useRef(onDone)
  doneRef.current = onDone
  const skipRef = useRef<HTMLButtonElement>(null)

  // The interval takes over the screen, so it takes the caret with it: a
  // keyboard user lands on the one control here.
  useEffect(() => {
    skipRef.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    if (frames.length === 0) {
      doneRef.current()
      return
    }

    const perFrame = DURATION_MS / frames.length
    const timer = globalThis.setInterval(() => {
      setIndex((current) => {
        if (current + 1 >= frames.length) {
          globalThis.clearInterval(timer)
          // Stop here. Whether the meeting opens is the player's call.
          setFinished(true)
          return current
        }
        return current + 1
      })
    }, perFrame)

    return () => globalThis.clearInterval(timer)
  }, [frames])

  // A *deliberate* key skips — not any key. Tab is a key, and "any key" once
  // dismissed the interval the instant a keyboard user tried to navigate it.
  useEffect(() => {
    const skip = (event: KeyboardEvent): void => {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'Escape') {
        // Space scrolls the page by default, which would fight the skip.
        event.preventDefault()
        doneRef.current()
      }
    }
    globalThis.addEventListener('keydown', skip)
    return () => globalThis.removeEventListener('keydown', skip)
  }, [])

  if (frames.length === 0) return null

  const arrived: { readonly dispatch: IntervalDispatch; readonly when: string }[] = []
  for (const frame of frames.slice(0, index + 1)) {
    for (const dispatch of frame.dispatches) arrived.push({ dispatch, when: dateLabel ?? calendarLabel(frame.timeYears) })
  }
  const frame = frames[index]
  const progress = frame.progress

  return (
    <section
      aria-labelledby="interval-heading"
      data-interval=""
      data-interval-finished={finished ? '' : undefined}
      className="bt bt-interval"
      // Clicking anywhere skips *while it is still running*, which is what an
      // impatient player tries first. Once it has stopped, a stray click must
      // not take it away.
      onClick={finished ? undefined : () => doneRef.current()}
    >
      <header className="bt-head">
        <span className="bt-kicker in-label">Between meetings</span>
        <h2 id="interval-heading" className="bt-date in-num">
          <Roll text={dateLabel === null ? calendarLabel(frame.timeYears) : `To ${dateLabel}`} />
        </h2>
        {/* The clock. It glides where the figures step: prices update on the
            sub-steps the engine computed, and interpolating those would be
            inventing readings. Transform only; the duration reads
            `--motion-duration`, so less motion means a strip that arrives. */}
        <div
          className="bt-clock"
          role="progressbar"
          aria-label="Interval elapsed"
          aria-valuenow={Math.round(progress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="bt-clock-fill"
            style={{
              transform: `scaleX(${progress})`,
              transitionDuration: `calc(${DURATION_MS / frames.length}ms * var(--motion-duration, 1))`,
            }}
          />
        </div>
      </header>

      {move !== null && <Decision move={move} tools={tools} />}

      <div className="bt-readings">
        {WATCHED.map((seriesId) => (
          <Reading key={seriesId} seriesId={seriesId} frames={frames} upto={index} before={before} move={move} />
        ))}
      </div>

      <div aria-live="polite" className="bt-wire">
        {arrived.length === 0 ? (
          <p className="bt-quiet in-caption">Wire quiet this quarter.</p>
        ) : (
          arrived.map(({ dispatch, when }, position) => (
            <p key={`${dispatch.eventId}-${position}`} className="bt-wire-item">
              <span className="bt-wire-when">{when}</span>
              {/* A delayed consequence is named as one, dated to the event
                  itself, so one event never reads as two (round-4 tester:
                  the same collapse "in February and again in May"). */}
              <span>
                {dispatch.aftermath
                  ? // No fictional "(February, year 1)" in a dated mandate (QUESTIONS #70).
                    `Still landing: ${dispatch.title}${dispatch.firedAtYears === null ? '' : dateLabel !== null ? ' (an earlier event)' : ` (${calendarLabel(dispatch.firedAtYears)})`}`
                  : dispatch.title}
              </span>
            </p>
          ))
        )}
      </div>

      <div className="bt-go">
        <p className="bt-later in-caption">Inflation and jobs are still being measured: they arrive at the meeting.</p>
        <button
          ref={skipRef}
          type="button"
          data-interval-go=""
          onClick={() => doneRef.current()}
          className={finished ? 'bt-key in-key in-key--paper' : 'bt-key in-key'}
        >
          {finished ? 'Open the meeting' : 'Skip to the meeting'}
        </button>
      </div>
    </section>
  )
}
