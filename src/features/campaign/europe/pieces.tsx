import type { ReactNode } from 'react'
import { LADDER, foundingRung, ladderPosition, rungOf, type Architecture, type FoundingStanding } from '../../../simulation/index.ts'
import { sovereigntyShare } from './europeView.ts'

/**
 * The pieces every screen of the campaign is built from. The four screen
 * rules (docs/STORYBOARD-EURO.md, kept by docs/CAMPAGNE-EUROPE.md): one thing
 * per screen; at the top the year, one sentence and one primary button;
 * history as a landmark, never an order; the theory after the experience.
 */

export function Top({ year, kicker, line }: { readonly year: string; readonly kicker?: string; readonly line: ReactNode | null }) {
  return (
    <header className="mb-6">
      {kicker !== undefined && (
        <p data-kicker className="text-xs font-semibold uppercase tracking-[0.14em] text-onwood-soft">
          {kicker}
        </p>
      )}
      <h1 data-story-year className="font-display text-5xl font-bold leading-none text-onwood">
        {year}
      </h1>
      {line !== null && (
        <p data-story-line className="mt-3 text-lg text-onwood">
          {line}
        </p>
      )}
    </header>
  )
}

export function Primary({
  children,
  onClick,
  disabled = false,
}: {
  readonly children: ReactNode
  readonly onClick: () => void
  readonly disabled?: boolean
}) {
  return (
    <button
      type="button"
      data-primary
      onClick={onClick}
      disabled={disabled}
      className="mt-6 w-full rounded-lg bg-accent px-4 py-3 text-lg font-semibold text-on-accent disabled:cursor-not-allowed disabled:bg-inset disabled:text-onwood-soft"
    >
      {children}
    </button>
  )
}

export function Gauge({ label, share, word }: { readonly label: string; readonly share: number; readonly word: string }) {
  return (
    <figure data-gauge={label} className="mt-4" aria-label={`${label}: ${word}`}>
      <figcaption className="flex justify-between text-xs text-onwood-soft">
        <span>{label}</span>
        <span className="font-semibold text-onwood">{word}</span>
      </figcaption>
      <div className="mt-1 h-2 rounded-full bg-inset">
        <div
          className="h-2 rounded-full bg-accent transition-[width] duration-500"
          style={{ width: `${Math.max(2, Math.min(100, share * 100))}%` }}
        />
      </div>
    </figure>
  )
}

function sovereigntyWord(share: number): string {
  if (share < 0.08) return 'Little'
  if (share < 0.2) return 'Some'
  if (share < 0.35) return 'A lot'
  return 'Most'
}

export function SovereigntyGauge({ architecture, founding = null }: { readonly architecture: Architecture; readonly founding?: FoundingStanding | null }) {
  const share = sovereigntyShare(architecture, founding)
  return <Gauge label="Sovereignty given up" share={share} word={sovereigntyWord(share)} />
}

const FOUNDING_RUNG_WORD: Readonly<Record<string, string>> = { '-1': 'National markets', '-0.5': 'Coal and steel' }

export function BalassaGauge({ architecture, founding = null }: { readonly architecture: Architecture; readonly founding?: FoundingStanding | null }) {
  // Before 1991 the ladder is read from the founding union; after, from the euro's levers.
  const position = founding === null ? ladderPosition(architecture) : foundingRung(founding)
  const word = founding === null ? rungOf(architecture) : (FOUNDING_RUNG_WORD[String(position)] ?? LADDER[Math.min(LADDER.length - 1, Math.floor(position))] ?? LADDER[0])
  return <Gauge label="Balassa’s ladder" share={(position + 1.5) / (LADDER.length + 0.5)} word={word} />
}

export function supportWord(value: number): string {
  if (value >= 65) return 'Strong'
  if (value >= 55) return 'Holding'
  if (value >= 45) return 'Shaky'
  return 'Collapsing'
}

/** The one new figure of Build Europe (part 4): the peoples' support. */
export function SupportGauge({ value }: { readonly value: number }) {
  return <Gauge label="Support of the peoples" share={value / 100} word={supportWord(value)} />
}
