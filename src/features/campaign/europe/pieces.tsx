import type { ReactNode } from 'react'
import { LADDER, MONETARY_UNION, foundingRung, ladderShown, rungOf, type Architecture, type FoundingStanding } from '../../../simulation/index.ts'
import { Meter, Roll } from '../../../components/instrument/parts.tsx'
import { sovereigntyShare } from './europeView.ts'

/**
 * The pieces every screen of the campaign is built from, drawn with the
 * instrument (docs/DESIGN-SYSTEM.md). The four screen rules
 * (docs/STORYBOARD-EURO.md, kept by docs/CAMPAGNE-EUROPE.md): one thing per
 * screen; at the top the year, one sentence and one primary button; history
 * as a landmark, never an order; the theory after the experience.
 */

/** The year plate: the year huge, the crisis on an ink tag, one sentence. */
export function Top({ year, kicker, line }: { readonly year: string; readonly kicker?: string; readonly line: ReactNode | null }) {
  return (
    <header className="in-plate in-plate--screws eu-top">
      {kicker !== undefined && (
        <div className="eu-top-head">
          <p data-kicker className="eu-kicker">
            {kicker}
          </p>
        </div>
      )}
      <h1 data-story-year className={year.length > 4 ? 'in-num eu-year eu-year--long' : 'in-num eu-year'}>
        <Roll text={year} />
      </h1>
      {line !== null && (
        <p data-story-line className="eu-line">
          {line}
        </p>
      )}
    </header>
  )
}

/** The one magenta key of a screen: your hand, committing. */
export function Primary({
  children,
  onClick,
  disabled = false,
  hooks = {},
}: {
  readonly children: ReactNode
  readonly onClick: () => void
  readonly disabled?: boolean
  /** Extra `data-*` hooks for tests and tools. */
  readonly hooks?: Readonly<Record<`data-${string}`, string>>
}) {
  return (
    <button type="button" data-primary {...hooks} onClick={onClick} disabled={disabled} className="in-key in-key--you eu-primary">
      {children}
    </button>
  )
}

/**
 * A reserve as a segment meter, always with its word. The `data-gauge` hook
 * and its label (name, figure, word) are what tests and tools read.
 */
export function Gauge({
  label,
  share,
  word,
  colour,
  risk = 0,
  figure,
}: {
  readonly label: string
  readonly share: number
  readonly word: string
  readonly colour: string
  readonly risk?: number
  readonly figure?: string
}) {
  // A share above zero lights at least one segment: a dark meter labelled
  // "Little" read as switched off (test round 3).
  const clamped = Math.max(0, Math.min(1, share))
  const shown = clamped > 0 ? Math.max(clamped, 1 / 12) : 0
  return (
    <div data-gauge={label} className="eu-gauge" aria-label={`${label}: ${figure === undefined ? '' : `${figure}, `}${word}`}>
      <Meter name={label} value={shown * 100} risk={risk * 100} segments={12} colour={colour} read={word} />
    </div>
  )
}

function sovereigntyWord(share: number): string {
  if (share <= 0) return 'None yet'
  if (share < 0.08) return 'Little'
  // "Most" over a bar at seven twelfths read wrong (tester round 6): the word follows the bar.
  // The word follows the twelve segments, in thirds (tester round 7: "A lot" over three or four segments of twelve).
  // Read from the segments lit, as the support's word is (tester round 11: the same four segments read "Some", then
  // "A lot" after the euro fell, at 32 % and 34 %; QUESTIONS #76).
  const lit = Math.round(Math.max(share, 1 / 12) * 12)
  if (lit <= 4) return 'Some'
  if (lit <= 8) return 'A lot'
  return 'Most'
}

export function SovereigntyGauge({ architecture, founding = null }: { readonly architecture: Architecture; readonly founding?: FoundingStanding | null }) {
  const share = sovereigntyShare(architecture, founding)
  return <Gauge label="Sovereignty given up" share={share} word={sovereigntyWord(share)} colour="var(--color-led-watch)" figure={`${Math.round(share * 100)}\u00a0%`} />
}

const FOUNDING_RUNG_WORD: Readonly<Record<string, string>> = { '-1': 'National markets', '-0.5': 'Coal and steel' }

export function BalassaGauge({ architecture, founding = null }: { readonly architecture: Architecture; readonly founding?: FoundingStanding | null }) {
  // Before 1991 the ladder is read from the founding union; after, from the euro's levers.
  // Balassa's ladder is economic (round 4): a government above the nations is said beside the rung, never instead of
  // it, before 1991 and after alike (tester round 7: "Coal and steel" after the political community passed, then
  // "Political union" over a Europe entering 1999 without one money).
  const political = founding === null ? architecture.politicalUnion >= 1 : founding.political
  const position = founding === null ? (architecture.nationalCurrency >= 1 ? Math.min(MONETARY_UNION - 0.01, ladderShown(architecture)) : ladderShown(architecture)) : foundingRung(founding)
  const rung = founding === null ? (LADDER[Math.min(LADDER.length - 1, Math.floor(position + 1e-9))] ?? rungOf(architecture)) : (FOUNDING_RUNG_WORD[String(position)] ?? LADDER[Math.min(LADDER.length - 1, Math.floor(position))] ?? LADDER[0])
  const word = political && rung !== 'Political union' ? `${rung} + a government` : rung
  return <Gauge label="How far integration goes" share={(position + 1.5) / (LADDER.length + 0.5)} word={word} colour="var(--color-growth)" />
}

/**
 * The support's word follows the twelve segments the gauge lights, from the figure as printed (tester round 8:
 * "65 · Holding" beside a 64.6, and "Shaky" over seven green segments of twelve): eight or more Strong, seven
 * Holding, six Shaky, fewer Collapsing.
 */
export function supportWord(value: number): string {
  const lit = Math.round((Math.max(0, Math.min(100, Math.round(value))) / 100) * 12)
  if (lit >= 8) return 'Strong'
  if (lit >= 7) return 'Holding'
  if (lit >= 6) return 'Shaky'
  return 'Collapsing'
}

/** The lamp beside the support: the word's. */
export function supportState(value: number): 'good' | 'watch' | 'bad' {
  const word = supportWord(value)
  return word === 'Strong' || word === 'Holding' ? 'good' : word === 'Shaky' ? 'watch' : 'bad'
}

/** The one new figure of Build Europe (part 4): the peoples' support. `before` blinks what the move would spend. */
export function SupportGauge({ value, before }: { readonly value: number; readonly before?: number }) {
  const risk = before === undefined ? 0 : Math.max(0, before - value) / 100
  return (
    <Gauge
      label="Support of the peoples"
      share={(before !== undefined && before > value ? before : value) / 100}
      risk={risk}
      word={supportWord(value)}
      colour="var(--color-led-good)"
      figure={String(Math.round(value))}
    />
  )
}

/** A horizontal bar drawn by transform: the fill is scaled, never resized. `mark` is the dashed tick of the other road. */
export function Bar({
  value,
  max,
  mark,
  tone,
  text,
  thin = false,
}: {
  readonly thin?: boolean
  readonly value: number
  readonly max: number
  readonly mark?: number
  readonly tone: 'jobs' | 'borrow' | 'infl' | 'support'
  readonly text: string
}) {
  const at = (x: number) => Math.max(0, Math.min(1, x / max))
  const fill = { jobs: 'eu-bar-fill eu-bar-fill--jobs', borrow: 'eu-bar-fill eu-bar-fill--borrow', infl: 'eu-bar-fill eu-bar-fill--infl', support: 'eu-bar-fill eu-bar-fill--support' }[tone]
  return (
    <span className={thin ? 'eu-bar eu-bar--thin' : 'eu-bar'}>
      <span className="eu-bar-track" aria-hidden="true">
        <span className={fill} style={{ transform: `scaleX(${at(value)})` }} />
        {mark !== undefined && <span className="eu-bar-mark" style={{ transform: `translateX(${at(mark) * 100}%)` }} />}
      </span>
      <span className="eu-bar-val in-num">
        <Roll text={text} />
      </span>
    </span>
  )
}
