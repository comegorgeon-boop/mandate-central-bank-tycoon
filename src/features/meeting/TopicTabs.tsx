import { useState, type ReactNode } from 'react'
import type { ObservationSet, SeriesId } from '../../simulation/index.ts'

/**
 * The big topics, each folded to a word, each unfolding its detail (BRIEF,
 * PHASE 2bis, point 4).
 *
 * > « MOINS DE BRUIT : DES RÉSUMÉS QUI SE DÉROULENT. […] chaque grand sujet
 * > (prix, chômage, croissance, marchés, le reste) est un bloc résumé avec ses
 * > chiffres clés et un petit onglet qui déroule le détail. Par défaut, la page
 * > montre les résumés et rien d'autre. »
 *
 * The key figures are the gauges just above (prices, jobs, growth); this is
 * the row of small tabs under them, plus markets, which has no gauge. A tab
 * carries its state in one word — a closed tab is otherwise a mystery box —
 * and opening one shows that topic's published series, never the true
 * economy. One open at a time, and none by default: the default page is the
 * summaries.
 */

export type TopicId = 'prices' | 'jobs' | 'growth' | 'markets'

interface Topic {
  readonly id: TopicId
  readonly title: string
  readonly series: readonly SeriesId[]
}

const TOPICS: readonly Topic[] = [
  {
    id: 'prices',
    title: 'Prices',
    series: ['headline_inflation', 'core_inflation', 'inflation_expectations_1y', 'inflation_expectations', 'import_prices'],
  },
  { id: 'jobs', title: 'Jobs', series: ['unemployment', 'employment_growth', 'wage_growth'] },
  { id: 'growth', title: 'Growth', series: ['real_growth', 'output_gap_estimate', 'consumer_confidence'] },
  {
    id: 'markets',
    title: 'Markets',
    series: ['market_expected_rate', 'long_rate', 'credit_spread', 'market_volatility', 'fragmentation_spread', 'exchange_rate'],
  },
]

/** Latest and previous published values of a series, if it was published. */
function reading(observation: ObservationSet, id: SeriesId): { now: number | null; before: number | null } {
  const indicator = observation.indicators[id]
  if (indicator === undefined) return { now: null, before: null }
  return { now: indicator.value, before: indicator.previous }
}

/** Which way a series moved since the last print, in a word. */
function drift(observation: ObservationSet, id: SeriesId, rising: string, falling: string): string {
  const { now, before } = reading(observation, id)
  if (now === null) return 'unpublished'
  if (before === null) return 'first print'
  if (now - before > 0.05) return rising
  if (before - now > 0.05) return falling
  return 'steady'
}

/** Markets, in a word, from published volatility (an index, about 15 at rest). */
function mood(observation: ObservationSet): string {
  const { now } = reading(observation, 'market_volatility')
  if (now === null) return 'unpublished'
  if (now >= 35) return 'stressed'
  if (now >= 22) return 'nervous'
  return 'calm'
}

export function topicState(topic: TopicId, observation: ObservationSet): string {
  switch (topic) {
    case 'prices':
      return drift(observation, 'headline_inflation', 'rising', 'easing')
    case 'jobs':
      return drift(observation, 'unemployment', 'worsening', 'improving')
    case 'growth':
      return drift(observation, 'real_growth', 'quickening', 'slowing')
    case 'markets':
      return mood(observation)
  }
}

function formatted(value: number, unit: string): string {
  if (unit === 'bp') return `${Math.round(value)} bp`
  if (unit.startsWith('%') || unit === 'pp') return `${value.toFixed(1)} ${unit === 'pp' ? 'pp' : '%'}`
  return value.toFixed(unit === 'index' ? 0 : 1)
}

export function TopicTabs({
  observation,
  extra,
}: {
  readonly observation: ObservationSet
  /** Something only one topic draws, such as the prices cause bar. */
  readonly extra?: Partial<Record<TopicId, ReactNode>>
}) {
  const [open, setOpen] = useState<TopicId | null>(null)
  const shown = TOPICS.find((topic) => topic.id === open) ?? null

  return (
    <div data-topic-tabs="" className="border-t border-edge">
      <div role="tablist" aria-label="Detail by topic" className="grid grid-cols-2 sm:grid-cols-4">
        {TOPICS.map((topic) => {
          const selected = topic.id === open
          return (
            <button
              key={topic.id}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-expanded={selected}
              data-topic={topic.id}
              onClick={() => setOpen(selected ? null : topic.id)}
              className={`flex items-baseline justify-between gap-2 border-b border-r border-edge px-2 py-1.5 text-left font-mono text-2xs hover:bg-inset ${
                selected ? 'bg-inset' : ''
              }`}
            >
              <span className="uppercase tracking-[0.16em] text-ink-faint">
                {topic.title} {selected ? '▴' : '▾'}
              </span>
              <span className="truncate tracking-[0.04em] text-ink-soft">{topicState(topic.id, observation)}</span>
            </button>
          )
        })}
      </div>
      {shown !== null && (
        <div role="tabpanel" data-topic-detail={shown.id} className="border-b border-edge px-2 py-1.5">
          {extra?.[shown.id]}
          <ul className="space-y-0.5">
            {shown.series.map((id) => {
              const indicator = observation.indicators[id]
              if (indicator === undefined) return null
              return (
                <li key={id} className="flex items-baseline justify-between gap-3 font-mono text-2xs">
                  <span className="text-ink-soft">{indicator.label}</span>
                  <span className="tabular-nums text-ink">
                    {indicator.value === null ? 'not yet published' : formatted(indicator.value, indicator.unit)}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
