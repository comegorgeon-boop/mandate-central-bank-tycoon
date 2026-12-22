import { useState } from 'react'
import { motion } from 'motion/react'
import type {
  InflationExplanation,
  LiveShock,
  MandateBoard,
  ReadingId,
} from '../../simulation/index.ts'
import { meaningOf } from '../../simulation/index.ts'
import type { SeriesId } from '../../simulation/index.ts'
import { Panel, Row } from './Terminal.tsx'
import { RollingNumber, useReducedMotion } from '../engraving/motion.tsx'
import { FoldedPanel } from './FoldedPanel.tsx'
import { cursorWord } from './cursorWord.ts'

/**
 * The explaining furniture: the order, the cause, the live shocks, the card.
 *
 * ## The brief these four pieces come from
 *
 * > "MOINS DE CHIFFRES, BEAUCOUP PLUS D'EXPLICATIONS SUR CEUX QUI RESTENT."
 *
 * And the four rules that let a lot more explanation exist without the screen
 * turning back into a document:
 *
 *  a. the quick meeting's word budget does **not** rise; the heavy meeting's
 *     may, because that is where explaining belongs
 *  b. an explanation is an **event**, not furniture — it appears when its
 *     number moves, holds, and withdraws
 *  c. **when it can be shown it is not written.** A spread that widens is a
 *     bar that widens; the sentence is the caption on a moving picture
 *  d. all of it lives in the terminal — no help box, no modal, no tour
 */

/**
 * The first sentence of a line that is full of decimal points.
 *
 * `detail.match(/^[^.]*\./)` is the obvious version and it is wrong here in a
 * way that was visible the moment it rendered: every order opens with a
 * figure, so *"1.4 points above the 2.0 % objective."* was truncated to
 * **"1."** — a banner that commanded "Bring inflation back down." and then
 * explained itself with a single digit.
 *
 * A sentence ends at a period followed by a space and a capital, or at the
 * end of the string. A decimal point is followed by a digit and so is never
 * one.
 */
function firstSentence(text: string): string {
  return text.match(/^.*?\.(?=\s+[A-Z]|\s*$)/)?.[0] ?? text
}

/**
 * The order banner: the instruction, and the goal under it, on an ink strip
 * across the top of both surfaces (interface sprint, part 3: "a goal line
 * always visible at the top").
 *
 * On the quick surface the goal replaces the order's explanation: the gap
 * the sentence spelled out is drawn on the gauges and named by their
 * verdicts, two centimetres down, and the full sentence is in the room.
 */
export function OrderBanner({
  command,
  detail,
  severity,
  compact = false,
  goal = null,
  warnings = [],
  early = [],
  onFollow,
  followAlso = [],
  followFirst = null,
  followLabel = null,
  why = null,
}: {
  /** Why the order reads against the forecast: kept on the compact banner (QUESTIONS #72). */
  readonly why?: string | null
  /** The follow key's own words where it previews rather than commits (QUESTIONS #70). */
  readonly followLabel?: string | null
  readonly command: string
  readonly detail: string
  readonly severity: 'calm' | 'watch' | 'urgent'
  /** The goal line: what winning is, in figures. */
  readonly goal?: string | null
  /**
   * Severe end-condition warnings, absorbed from the standing line: an alarm
   * belongs inside the one thing the screen promises is worth reading.
   */
  readonly warnings?: readonly string[]
  /** On the quick surface: the goal instead of the explanation. */
  readonly compact?: boolean
  /**
   * A fast ending still only being watched, with the one tap that answers it.
   * `armed` and `label` let a surface arm the remedy onto the package it is
   * about to commit instead of committing the meeting on the spot (round-2
   * tester: "DO IT NOW" ended the meeting and the next screen said only
   * "You held the rate").
   */
  readonly early?: readonly {
    readonly line: string
    readonly onAct: () => void
    readonly armed?: boolean
    readonly label?: string
  }[]
  /** Easy's tutor: one tap does exactly what the order says. */
  readonly onFollow?: () => void
  /**
   * The crisis tools "Do it" carries besides the rate, named on the key: the
   * round-6 novice pressed "Do it" and was then thanked for "your discount
   * window", a tool they never saw themselves choose.
   */
  readonly followAlso?: readonly string[]
  /** Said on the key when it will not commit yet: an open fork comes first. */
  readonly followFirst?: string | null
}) {
  return (
    <section aria-label="What this meeting is for" data-order="" data-severity={severity} className="in-order">
      <p className="in-order-command">{command}</p>
      {(!compact || goal === null) && <p className="in-order-detail">{compact ? firstSentence(detail) : detail}</p>}
      {compact && goal !== null && why !== null && (
        <p className="in-order-detail" data-order-why="">
          {why}
        </p>
      )}
      {goal !== null && (
        <p className="in-order-goal" data-goal="">
          <span className="in-order-goal-tag">Goal</span> {goal}
        </p>
      )}
      {onFollow !== undefined && (
        <button type="button" data-follow-tutor="" onClick={onFollow} className="in-key in-key--you mt-1.5 self-start text-sm">
          {followLabel !== null ? followLabel : followFirst !== null ? `Do it: ${followFirst}` : followAlso.length === 0 ? 'Do it' : `Do it + ${followAlso.join(' + ')}`}
        </button>
      )}
      {early.length > 0 && (
        <ul className="in-order-list">
          {early.map((entry) => (
            <li key={entry.line} className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{entry.line}</span>
              <button
                type="button"
                data-early-remedy=""
                aria-pressed={entry.armed ?? undefined}
                onClick={entry.onAct}
                className={entry.armed === true ? 'in-key in-key--you min-h-0 px-2 py-0.5 text-xs' : 'in-key in-key--paper min-h-0 px-2 py-0.5 text-xs'}
              >
                {entry.label ?? 'Do it now, rate held'}
              </button>
            </li>
          ))}
        </ul>
      )}
      {warnings.length > 0 && (
        <ul className="in-order-list in-order-list--alarm">
          {warnings.map((warning) => (
            <li key={warning} role="alert">
              {warning}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/**
 * The cause of inflation, as a segmented bar.
 *
 * > "LA CAUSE EST UNE IMAGE. […] Je VOIS que l'énergie en fait les trois
 * > quarts, je ne le lis pas."
 *
 * Which is rule (c) in its purest form. The same fact as a sentence —
 * "energy accounts for roughly three quarters of the current miss" — is a
 * clause the player has to parse, hold and compare against last meeting's
 * clause. As a bar it is one glance, and the comparison across meetings is
 * free because the segments are in the same order every time.
 *
 * Segments are keyed and ordered by `id`, not by size, so a leg that grows
 * does not jump across the bar. A bar whose segments reorder cannot be read
 * across meetings at all, which would defeat the whole point of drawing it.
 */
const CAUSE_ORDER = ['energy', 'demand', 'wages', 'expectations', 'currency'] as const

const CAUSE_FILL: Record<string, string> = {
  energy: 'var(--color-amber-400)',
  demand: 'var(--color-down-400)',
  wages: 'var(--color-amber-600)',
  expectations: 'var(--color-term-text-2)',
  currency: 'var(--color-term-text-3)',
}

/**
 * The dominant cause, for the lid of a folded legend.
 *
 * One word or two, which is the rule: *"« CE QUI POUSSE L'INFLATION — surtout
 * l'énergie »"*. Named rather than quantified, because the question the lid
 * answers is "is this worth opening", and a share belongs inside.
 */
export function dominantCause(explanation: InflationExplanation): string {
  const ordered = [...explanation.causes].sort((a, b) => b.share - a.share)
  const first = ordered[0]
  if (first === undefined) return 'nothing dominant'
  const second = ordered[1]
  if (second !== undefined && first.share - second.share < 0.12) {
    return `${first.label} and ${second.label}`.toLowerCase()
  }
  return first.share >= 0.5
    ? `mostly ${first.label.toLowerCase()}`
    : `${first.label.toLowerCase()} leads`
}

export function CauseBar({
  explanation,
  compact = false,
  legend = 'inline',
}: {
  readonly explanation: InflationExplanation
  /** On a quick meeting the bar appears without its per-cause point figures. */
  readonly compact?: boolean
  /**
   * `folded` puts the numbered legend behind a gesture. The quick surface uses
   * it; the room does not, because explaining is what the room is for.
   */
  readonly legend?: 'inline' | 'folded'
}) {
  const reduced = useReducedMotion()
  const ordered = CAUSE_ORDER.map((id) =>
    explanation.causes.find((cause) => cause.id === id),
  ).filter((cause): cause is NonNullable<typeof cause> => cause !== undefined)

  return (
    <div data-cause-bar="">
      {/*
        Taller than a progress bar, because the segments carry their names.

        > "LA BARRE « WHAT IS CAUSING IT » N'EST PAS ÉTIQUETÉE. Je vois des
        > segments, je ne sais pas lesquels. Chaque segment porte son nom en
        > deux mots, sinon l'image ne dit rien — et c'était tout l'intérêt."

        Exactly right, and it was the whole point of drawing it. An unlabelled
        stack of coloured blocks is not a decomposition, it is a progress bar
        with ideas — and a progress bar of nothing in particular is worse than
        the sentence it replaced, because at least the sentence said "energy".
      */}
      <div
        className="flex h-5 w-full overflow-hidden border border-edge"
        role="img"
        aria-label={ordered
          .map((c) => `${c.label} ${(c.share * 100).toFixed(0)} per cent`)
          .join(', ')}
      >
        {ordered.map((cause) => (
          <motion.span
            key={cause.id}
            initial={reduced ? false : { width: 0 }}
            animate={{ width: `${cause.share * 100}%` }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            style={{ background: CAUSE_FILL[cause.id], color: 'var(--color-term-void)' }}
            className="flex items-center justify-center overflow-hidden whitespace-nowrap px-1 font-mono text-[9px] font-semibold uppercase tracking-[0.06em]"
            title={`${cause.label}: ${cause.points >= 0 ? '+' : '−'}${Math.abs(cause.points).toFixed(2)} points`}
          >
            {/* The name goes *in* the segment when it fits. Below about a
                sixth of the bar it cannot, and the legend underneath carries
                it instead — so every segment is named either way, which is
                the rule, rather than only the ones that happen to be wide. */}
            {cause.share >= 0.17 ? cause.label : ''}
          </motion.span>
        ))}
      </div>

      {/*
        **The legend folds on the quick surface, and that is the correction.**

        It was on both surfaces, on the reasoning that a list of labels is not
        prose and therefore costs the word budget nothing. True, and it was the
        wrong budget: *"cinq pourcentages alignés sous la barre — énergie 62 %,
        demande 10 %, salaires 4 %, anticipations 22 %, la monnaie 3 % — c'est
        exactement la sensation de noyade."* Drowning is not a property of
        sentences, which is why `tools/figures.mjs` now exists beside
        `tools/words.mjs`: five shares are five figures and almost no words.

        So the bar keeps the names of the segments wide enough to carry them —
        two, usually — and the numbered detail opens on a gesture. The summary
        on the lid is the dominant cause, which is the thing the legend was
        being read for.
      */}
      {legend === 'folded' ? (
        <FoldedPanel
          id="cause-legend"
          title="What is pushing it"
          state={dominantCause(explanation)}
        >
        <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
          {ordered
            .filter((cause) => cause.share > 0.02)
            .map((cause) => (
              <li
                key={cause.id}
                className="flex items-center gap-1 font-mono text-2xs text-ink-soft"
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 shrink-0"
                  style={{ background: CAUSE_FILL[cause.id] }}
                />
                {cause.label}{' '}
                <span className="tabular-nums text-ink-faint">
                  {(cause.share * 100).toFixed(0)}%
                </span>
                {!compact && (
                  <span className="tabular-nums text-ink-faint">
                    ({cause.points >= 0 ? '+' : '−'}
                    {Math.abs(cause.points).toFixed(2)})
                  </span>
                )}
              </li>
            ))}
        </ul>
        </FoldedPanel>
      ) : (
      <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
        {ordered
          .filter((cause) => cause.share > 0.02)
          .map((cause) => (
            <li
              key={cause.id}
              className="flex items-center gap-1 font-mono text-2xs text-ink-soft"
            >
              <span
                aria-hidden="true"
                className="inline-block h-2 w-2 shrink-0"
                style={{ background: CAUSE_FILL[cause.id] }}
              />
              {cause.label}{' '}
              <span className="tabular-nums text-ink-faint">
                {(cause.share * 100).toFixed(0)}%
              </span>
              {!compact && (
                <span className="tabular-nums text-ink-faint">
                  ({cause.points >= 0 ? '+' : '−'}
                  {Math.abs(cause.points).toFixed(2)})
                </span>
              )}
            </li>
          ))}
      </ul>
      )}
    </div>
  )
}

/**
 * The live shocks panel: what is hitting, for how much longer, and what to do.
 *
 * The time left is a **draining bar and not a number**, which the brief asks
 * for and which is right for a reason worth stating: "4 meetings left" is a
 * fact to remember, a bar that is a third full is a thing you can see without
 * reading. It is rule (c) again, applied to duration.
 */
export function ShockPanel({
  shocks,
  compact = false,
  weight = 2,
  bare = false,
}: {
  /**
   * Render the rows without the panel's own title strip.
   *
   * For when this sits inside a `FoldedPanel`, whose lid already says `LIVE
   * SHOCKS — 1 running`. Without it the header appeared twice, one line apart,
   * saying the same thing — which a capture showed immediately and no test
   * would ever have asked about.
   */
  readonly bare?: boolean
  readonly shocks: readonly LiveShock[]
  /** Where this sits in the eye's path. See `Panel`. */
  readonly weight?: 1 | 2 | 3
  /**
   * On the quick surface, the data without the paragraph.
   *
   * The shock still shows what it is, what it is doing to both figures and
   * how long it has left — none of which is prose, all of which is the
   * picture. What is held back is the *treatment*, which is thirty-five words
   * and was a third of the quick meeting's entire budget on its own.
   *
   * This is not a demotion of the most important thing on the screen. It is
   * rule (c): when it can be shown it is not written. The draining bar and
   * the two signed figures are the shock; the paragraph is the lesson, and
   * the lesson belongs where there is room to read it.
   */
  readonly compact?: boolean
}) {
  const reduced = useReducedMotion()

  const body = (
    <>
      {shocks.length === 0 ? (
        <p className="px-2 py-2 font-mono text-2xs text-ink-faint">
          {compact ? 'Nothing still arriving.' : 'Nothing is still arriving. Everything in the figures is the economy itself.'}
        </p>
      ) : (
        <ul>
          {shocks.map((shock) => (
            <li key={shock.eventId} className="border-b border-edge px-2 py-1.5 last:border-b-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 font-mono text-xs font-semibold text-ink">
                  {shock.title}
                </span>
                <span className="shrink-0 font-mono text-2xs uppercase tracking-[0.14em] text-accent-strong">
                  {shock.character}
                </span>
              </div>

              <div className="mt-1 flex items-center gap-3 font-mono text-2xs tabular-nums">
                {/* In words, not the raw sum (QUESTIONS #66): what is still
                    queued is in the shock's own units, and for a shock that
                    is unwinding it is negative, so "Energy price spike ·
                    prices −0.35" read as a spike that lowers prices (tester
                    round 7). The direction is what the player can use. */}
                {/* Nothing on prices still to come, nothing said (QUESTIONS
                    #77): a zero read "still pushing prices up" under a deficit
                    reduction package and a property crash (round 11). */}
                {(shock.fading || Math.abs(shock.onInflation) >= 0.05) && (
                <span className={shock.fading ? 'text-ink-soft' : shock.onInflation >= 0 ? 'text-bad' : 'text-good'}>
                  {shock.fading
                    ? // Said from where it hit (QUESTIONS #70): "unwinding" on
                      // the meeting a shock arrived read as the shock already
                      // over. What is still to come is the fade.
                      shock.onInflation < 0
                      ? 'pushed prices up; that push fades'
                      : 'pulled prices down; that pull fades'
                    : shock.onInflation >= 0
                      ? 'still pushing prices up'
                      : 'still pulling prices down'}
                </span>
                )}
                {Math.abs(shock.onJobs) >= 0.05 && (
                  <span className={shock.jobsFading ? 'text-ink-soft' : shock.onJobs >= 0 ? 'text-bad' : 'text-good'}>
                    {shock.jobsFading ? (shock.onJobs < 0 ? 'jobs come back' : 'the jobs it added fade') : shock.onJobs >= 0 ? 'costs jobs' : 'adds jobs'}
                  </span>
                )}
                {/* The draining bar. Not a number: a bar a third full is a
                    thing you see, where "4 meetings left" is a thing you have
                    to read and remember. */}
                <span
                  className="ml-auto flex h-1.5 w-20 shrink-0 border border-edge"
                  role="img"
                  aria-label={`about ${shock.meetingsLeft} meetings left`}
                  title={`about ${shock.meetingsLeft} meetings left`}
                >
                  <motion.span
                    initial={reduced ? false : { width: '100%' }}
                    animate={{ width: `${shock.remaining * 100}%` }}
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                    style={{ background: 'var(--color-amber-500)' }}
                  />
                </span>
              </div>

              {!compact && (
                <p className="mt-1 font-mono text-2xs leading-relaxed text-ink-soft">
                  {shock.treatment}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  )

  return bare ? (
    body
  ) : (
    <Panel
      title="Live shocks"
      span={2}
      weight={weight}
      right={shocks.length === 0 ? 'clear' : `${shocks.length} running`}
    >
      {body}
    </Panel>
  )
}

/**
 * An indicator row that opens its own card.
 *
 * > "Et un appui sur n'importe quel indicateur donne une fiche courte : ce que
 * > c'est, ce que ça change pour moi, ce que ça donne dans la vraie économie.
 * > C'est ça le glossaire, pas une page que personne n'ouvre."
 *
 * The card is *inside the row*, not a modal and not a separate page, which is
 * rule (d). A glossary nobody opens is a glossary somewhere else.
 */
export function ExplainedRow({
  seriesId,
  label,
  children,
}: {
  readonly seriesId: SeriesId
  readonly label: string
  readonly children: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const meaning = meaningOf(seriesId)

  if (meaning === null) {
    return <Row label={label}>{children}</Row>
  }

  return (
    <>
      <Row
        label={label}
        onClick={() => setOpen((value) => !value)}
        title={meaning.is}
      >
        {children}
        <span aria-hidden="true" className="ml-1 text-ink-faint">
          {open ? '−' : '+'}
        </span>
      </Row>
      {open && (
        <div className="border-b border-edge bg-sunk px-2 py-1.5">
          <p className="font-mono text-2xs leading-relaxed text-ink-soft">
            {meaning.is}
          </p>
          <p className="mt-1 font-mono text-2xs leading-relaxed text-ink">
            {meaning.means}
          </p>
          <p className="mt-1 border-l-2 border-edge-accent pl-2 font-mono text-2xs leading-relaxed text-accent-strong">
            {meaning.do}
          </p>
        </div>
      )}
    </>
  )
}

/** A headline figure with its arrow and its cause, which is rank one. */
export function HeadlineFigure({
  label,
  value,
  decimals = 1,
  suffix = '%',
  because,
  invert = true,
  direction,
}: {
  readonly label: string
  readonly value: number
  readonly decimals?: number
  readonly suffix?: string
  /** The cause, in a few words. Never shown without it. */
  readonly because: string | null
  readonly invert?: boolean
  readonly direction: 'up' | 'down' | 'flat'
}) {
  const good = invert ? direction === 'down' : direction === 'up'
  const arrow = direction === 'up' ? '▲' : direction === 'down' ? '▼' : '→'

  return (
    <div className="min-w-0 px-2 py-2">
      <p className="font-mono text-2xs uppercase tracking-[0.16em] text-ink-faint">
        {label}
      </p>
      <p className="flex items-baseline gap-2">
        <span className="font-mono text-3xl font-semibold tabular-nums text-ink">
          <RollingNumber value={value} decimals={decimals} suffix={suffix} />
        </span>
        <span
          className={`font-mono text-lg ${
            direction === 'flat'
              ? 'text-ink-faint'
              : good
                ? 'text-good'
                : 'text-bad'
          }`}
          aria-label={direction === 'flat' ? 'unchanged' : direction === 'up' ? 'rising' : 'falling'}
        >
          {arrow}
        </span>
      </p>
      {/* Never alone. The figure and why it is there arrive together or the
          player is back to reading a readout. */}
      {because !== null && (
        <p className="mt-0.5 font-mono text-2xs leading-snug text-ink-soft">
          {because}
        </p>
      )}
    </div>
  )
}

/**
 * The three gauges: where I am, how far, and which way I am going.
 *
 * > "LA DISTANCE EST VISIBLE EN PERMANENCE. Pour chaque cible : où j'en suis,
 * > à quelle distance, et dans quel sens je vais. Pas un tableau — trois
 * > jauges qu'on lit d'un coup d'œil."
 *
 * A gauge rather than a row of figures, because the question is *how far*,
 * and distance is a length. The bar fills from the objective outward, so an
 * empty gauge is a discharged mandate and a full one is a disaster — which
 * means the board can be read without reading any of the numbers on it.
 *
 * The two institutions get different boards, because they have different
 * mandates: the ECB's readings are ranked (PRIMARY / without prejudice) and
 * the Fed's are not. That is Article 127(1) against the Federal Reserve Act,
 * and it is a difference the player is supposed to feel rather than be told
 * about once.
 */
export function MandateGauges({
  board,
  previous,
}: {
  readonly board: MandateBoard
  /** The same readings one meeting ago, for the direction arrows. */
  readonly previous: Readonly<Partial<Record<ReadingId, number>>>
}) {
  const reduced = useReducedMotion()

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3">
      {board.readings.map((reading) => {
        const before = previous[reading.id]
        const moved =
          before === undefined || Math.abs(reading.value - before) < 0.05
            ? 'flat'
            : reading.value > before
              ? 'up'
              : 'down'

        // Closing is good, whichever direction closing happens to be in. For
        // the guard it is simply up.
        const closing =
          reading.kind === 'guard'
            ? moved === 'up'
            : moved === 'flat'
              ? false
              : Math.abs(reading.value - (before ?? reading.value)) > 0 &&
                Math.abs(reading.distance) <
                  Math.abs((before ?? reading.value) - reading.objective)

        const breached = reading.kind === 'guard' && reading.value <= reading.objective
        // Inside the landing zone — the zone the score counts as met, carried
        // on the reading, not a second copy of the tolerance here.
        const met =
          reading.value >= reading.zone.low &&
          (reading.zone.high === null || reading.value <= reading.zone.high)
        const span = reading.track.max - reading.track.min
        const at = (value: number): number =>
          Math.min(100, Math.max(0, ((value - reading.track.min) / span) * 100))
        const zoneLeft = at(reading.zone.low)
        const zoneRight = reading.zone.high === null ? 100 : at(reading.zone.high)

        return (
          <div
            key={reading.id}
            className="min-w-0 border-b border-edge px-2 py-2 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0"
            data-gauge={reading.id}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate font-mono text-2xs uppercase tracking-[0.16em] text-ink-faint">
                {reading.label}
              </span>
              {/* A rank compares objectives; with one on the board (the
                  opening's first meetings) there is nothing to compare. */}
              {board.readings.length > 1 && (
              <span
                className={`shrink-0 font-mono text-[9px] uppercase tracking-[0.14em] ${
                  reading.rank === 'primary'
                    ? 'text-accent-strong'
                    : reading.rank === 'guard'
                      ? 'text-ink-faint'
                      : 'text-ink-faint'
                }`}
              >
                {reading.rank === 'primary'
                  ? 'primary'
                  : reading.rank === 'subordinate'
                    ? 'after prices'
                    : reading.rank === 'guard'
                      ? 'do not break'
                      : 'equal'}
              </span>
              )}
            </div>

            <p className="flex items-baseline gap-2">
              <span className="font-mono text-3xl font-semibold tabular-nums text-ink">
                <RollingNumber
                  value={reading.value}
                  decimals={reading.decimals}
                  suffix={reading.unit}
                />
              </span>
              <span
                className={`font-mono text-lg ${
                  moved === 'flat'
                    ? 'text-ink-faint'
                    : closing
                      ? 'text-good'
                      : 'text-bad'
                }`}
                aria-label={moved === 'flat' ? 'unchanged' : moved === 'up' ? 'rising' : 'falling'}
              >
                {moved === 'up' ? '▲' : moved === 'down' ? '▼' : '→'}
              </span>
            </p>

            {/*
              The gauge is a **destination**, not a distance bar (BRIEF 2c).

              A track, the landing zone shaded on it, and the reading as a
              cursor that is either inside the zone or not. The old bar filled
              from the objective outward — empty meant done — which is a
              measure of how far away you are and says nothing about where
              you are going. A player can see the zone before reading a digit,
              and see the cursor walk into it.
            */}
            <div
              className="relative mt-1.5 h-3 w-full border border-edge bg-sunk"
              data-zone={met ? 'in' : 'out'}
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0 border-x-2 border-good bg-good-surface"
                style={{ left: `${zoneLeft}%`, width: `${Math.max(1, zoneRight - zoneLeft)}%` }}
              />
              <motion.span
                aria-hidden="true"
                className={`absolute -inset-y-0.5 w-1 -translate-x-1/2 ${
                  met ? 'bg-good' : breached ? 'bg-bad' : 'bg-accent'
                }`}
                initial={reduced ? false : { left: `${at(previous[reading.id] ?? reading.value)}%` }}
                animate={{ left: `${at(reading.value)}%` }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>

            <p className="mt-1 font-mono text-2xs text-ink-soft">
              {/* One word: where the cursor is. The distance in figures is
                  the order line's, two inches up — saying it again here was
                  six words and three figures on the surface with a cap on
                  both. */}
              {cursorWord({ kind: reading.kind, value: reading.value, distance: reading.distance, met, breached })}
            </p>
          </div>
        )
      })}
    </div>
  )
}
