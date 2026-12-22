import { useState, type ReactNode } from 'react'
import { latestPublished, type ObservationSet, type SeriesId } from '../../simulation/index.ts'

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
function reading(observation: ObservationSet, id: SeriesId, last: ObservationSet | null = null): { now: number | null; before: number | null } {
  const indicator = observation.indicators[id]
  if (indicator === undefined) return { now: null, before: null }
  // Against the last meeting's figure when there is one: the cockpit's arrows
  // and "4.0 down from 4.6" compare meeting to meeting, and a tab comparing
  // against the last monthly print said "Prices easing" beside a core figure
  // that had risen since the last meeting (tester round 6).
  // The figures the tiles print (QUESTIONS #77): the latest published, this
  // meeting's and the last's. Growth is quarterly, so at a meeting with no
  // new print the tab said "unpublished" beside a tile reading 1.3 %, and
  // compared a fresh print with the quarter before while the tile's arrow
  // compared it with the last meeting ("quickening" over 2.2 → 1.7).
  const now = latestPublished(observation, id)
  const then = last === null ? null : latestPublished(last, id)
  return { now, before: then ?? indicator.previous }
}

/** Which way a series moved since the last print, in a word. */
function drift(observation: ObservationSet, id: SeriesId, rising: string, falling: string, last: ObservationSet | null = null): string {
  const { now, before } = reading(observation, id, last)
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

export function topicState(topic: TopicId, observation: ObservationSet, last: ObservationSet | null = null): string {
  switch (topic) {
    case 'prices':
      // Inflation without energy, the gauge's figure (QUESTIONS #65): the tab
      // said "easing" on headline while core rose (tester round 6).
      return drift(observation, observation.indicators.core_inflation?.value == null ? 'headline_inflation' : 'core_inflation', 'rising', 'easing', last)
    case 'jobs':
      // Which way the figure went, not a judgement: unemployment falling below
      // its sustainable rate is not "improving", and the tab said so beside an
      // effect tag reading "jobs further" from target (naive tester, round 4).
      // Closer or further is the verdict tag's job, against the target.
      // Short enough for a phone's two columns: "unemployment do…" was cut
      // off (tester round 6).
      return drift(observation, 'unemployment', 'jobless up', 'jobless down', last)
    case 'growth':
      return drift(observation, 'real_growth', 'quickening', 'slowing', last)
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
  last = null,
  extra,
}: {
  readonly observation: ObservationSet
  /** The last meeting's figures, which the cockpit's arrows compare against. */
  readonly last?: ObservationSet | null
  /** Something only one topic draws, such as the prices cause bar. */
  readonly extra?: Partial<Record<TopicId, ReactNode>>
}) {
  const [open, setOpen] = useState<TopicId | null>(null)
  const shown = TOPICS.find((topic) => topic.id === open) ?? null

  return (
    <div data-topic-tabs="">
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
              className={`flex items-baseline justify-between gap-2 border-b border-r border-edge px-3 py-1.5 text-left text-xs hover:bg-inset ${
                selected ? 'bg-inset' : ''
              }`}
            >
              <span className="font-display font-bold text-ink">
                {topic.title} {selected ? '▴' : '▾'}
              </span>
              <span className="truncate font-semibold text-ink-soft">{topicState(topic.id, observation, last)}</span>
            </button>
          )
        })}
      </div>
      {shown !== null && (
        <div role="tabpanel" data-topic-detail={shown.id} className="border-b border-edge px-3 py-2">
          {extra?.[shown.id]}
          <ul className="space-y-0.5">
            {shown.series.map((id) => {
              const indicator = observation.indicators[id]
              if (indicator === undefined) return null
              return (
                <li key={id} className="flex items-baseline justify-between gap-3 text-xs">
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
