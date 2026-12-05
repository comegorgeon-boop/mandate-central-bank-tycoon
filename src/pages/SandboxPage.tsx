import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  CHAPTERS,
  coreAndPeriphery,
  HISTORICAL_CHOICES,
  HISTORY_MEMBERS,
  LAUNCH_ARCHITECTURE,
  LEVERS,
  LEVER_MAX,
  rungOf,
  runHistory,
  sovereigntyCost,
  verdict,
  withLever,
  type Architecture,
  type Chapter,
  type HistoryChoices,
  type HistoryOutcome,
} from '../simulation/index.ts'
import { useRun } from '../features/game/runContext.ts'
import { randomSeed } from '../features/game/seed.ts'
import { LEVER_COPY, LEVER_TRADE } from '../features/campaign/copy.ts'
import { loadCampaignDifficulty } from '../features/campaign/storage.ts'
import { FuturePanel } from '../features/campaign/FuturePanel.tsx'

/**
 * The sandbox (BRIEF phase 3): "je construis librement l'architecture que je
 * veux, et je rejoue une vraie crise avec ma zone euro".
 *
 * No Council, no one step per table, no dates: every lever is free, standing
 * from 1999, and the whole of history runs on it at once — set against what
 * was actually built. Then the chair, on the same architecture. What the
 * sandbox cannot remove is the price: sovereignty is counted, and the verdict
 * charges it, so maxing every lever is not the answer (`architecture.test.ts`
 * requires each lever to lose somewhere).
 */

function name(id: string): string {
  return HISTORY_MEMBERS.find((member) => member.id === id)?.name ?? id
}

function Reading({ label, outcome, choices }: { readonly label: string; readonly outcome: HistoryOutcome; readonly choices: HistoryChoices }) {
  return (
    <div>
      <dt className="text-2xs uppercase tracking-[0.12em] text-onwood-faint">{label}</dt>
      <dd className="text-sm text-onwood">
        Unemployment peaks at{' '}
        <strong className="tabular-nums">{outcome.peakUnemployment.value.toFixed(1)} %</strong> ({outcome.peakUnemployment.year})
        {outcome.broken
          ? ' — and the union breaks.'
          : outcome.exits.length > 0
            ? ` — ${outcome.exits.length} member${outcome.exits.length === 1 ? '' : 's'} leave.`
            : ', nobody leaves.'}{' '}
        <span className="text-onwood-soft">
          Cost of the history: <span className="tabular-nums">{verdict(outcome, choices).toFixed(1)}</span>
        </span>
      </dd>
    </div>
  )
}

/**
 * Two speeds (Bayoumi and Eichengreen): whose cycle moves with Germany's on
 * this architecture, and who changed side against what was actually built.
 */
function TwoSpeeds({ outcome, record }: { readonly outcome: HistoryOutcome; readonly record: HistoryOutcome }) {
  const yours = coreAndPeriphery(outcome)
  const real = new Map(coreAndPeriphery(record).map((row) => [row.member, row.core]))
  const core = yours.filter((row) => row.core)
  const periphery = yours.filter((row) => !row.core)
  const moved = yours.filter((row) => real.get(row.member) !== row.core)
  return (
    <section data-two-speeds className="mt-6">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-onwood-soft">Two speeds</h2>
      <p className="mt-1 text-sm text-onwood">
        In step with Germany’s cycle: <span data-core>{core.map((row) => row.name).join(', ') || 'nobody'}</span>. On a
        cycle of their own: <span data-periphery>{periphery.map((row) => row.name).join(', ') || 'nobody'}</span>.
      </p>
      <p className="mt-1 text-xs text-onwood-soft">
        {moved.length === 0
          ? 'The same split as on what was actually built.'
          : moved.map((row) => `${row.name} ${row.core ? 'joins the core' : 'falls out of step'}`).join('; ') +
            ' against what was actually built.'}{' '}
        One rate fits the first group; the second needs something else.
      </p>
    </section>
  )
}

export default function SandboxPage() {
  const navigate = useNavigate()
  const { begin } = useRun()
  const [architecture, setArchitecture] = useState<Architecture>(LAUNCH_ARCHITECTURE)
  const choices: HistoryChoices = useMemo(
    () => ({ refused: [], timeline: [{ from: 1999, architecture }] }),
    [architecture],
  )
  const outcome = useMemo(() => runHistory(choices), [choices])
  const record = useMemo(() => runHistory(HISTORICAL_CHOICES), [])

  const chair = (chapter: Chapter): void => {
    if (chapter.scenario === null) return
    begin({
      institution: 'ecb',
      difficulty: loadCampaignDifficulty(),
      seed: randomSeed(),
      scenario: chapter.scenario,
      architecture,
    })
    navigate('/play/briefing')
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-12 text-onwood">
      <p className="text-2xs uppercase tracking-[0.14em] text-onwood-faint">The sandbox</p>
      <h1 className="font-display text-3xl font-bold text-onwood">Your euro, from day one</h1>
      <p className="mt-2 text-base text-onwood-soft">
        No Council, no dates: build whatever you like, standing from 1999, and run all of history on it. Sovereignty is
        still counted, and charged.
      </p>

      <ul className="mt-6 space-y-2">
        {LEVERS.map((lever) => {
          const level = architecture[lever]
          return (
            <li key={lever} data-sandbox-lever={lever} className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-onwood">
                  {LEVER_COPY[lever].name}: <span className="font-semibold">{LEVER_COPY[lever].levels[level]}</span>
                </p>
                <p className="text-xs text-onwood-soft">{LEVER_TRADE[lever]}</p>
              </div>
              <button
                type="button"
                aria-label={`Less ${LEVER_COPY[lever].name}`}
                disabled={level === 0}
                onClick={() => setArchitecture((current) => withLever(current, lever, -1))}
                className="h-8 w-8 rounded-md border border-edge-room text-onwood disabled:cursor-not-allowed disabled:border-transparent disabled:text-onwood-faint"
              >
                −
              </button>
              <button
                type="button"
                aria-label={`More ${LEVER_COPY[lever].name}`}
                disabled={level === LEVER_MAX[lever]}
                onClick={() => setArchitecture((current) => withLever(current, lever, 1))}
                className="h-8 w-8 rounded-md border border-edge-room text-onwood disabled:cursor-not-allowed disabled:border-transparent disabled:text-onwood-faint"
              >
                +
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-sm text-onwood">
        Sovereignty given up: <strong data-sandbox-sovereignty>{sovereigntyCost(architecture) / 10}</strong> ·{' '}
        {rungOf(architecture)}
      </p>

      <dl data-sandbox-outcome className="mt-6 space-y-3 rounded-lg bg-inset p-4">
        <Reading label="1999–2024 on your architecture" outcome={outcome} choices={choices} />
        <Reading label="What was actually built" outcome={record} choices={HISTORICAL_CHOICES} />
        <p className="text-xs text-onwood-soft">
          The worst-hit member on yours: {name(outcome.peakUnemployment.member)}. Lower cost is better; it counts output
          lost, unemployment, exits, a breakup, and the sovereignty you spent.
        </p>
      </dl>

      <TwoSpeeds outcome={outcome} record={record} />

      <FuturePanel choices={choices} label="Your sandbox architecture, against a future drawn at random." />

      <section className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-onwood-soft">Replay a real crisis on it</h2>
        <ul className="mt-2 flex flex-wrap gap-4">
          {CHAPTERS.filter((chapter) => chapter.scenario !== null).map((chapter) => (
            <li key={chapter.id}>
              <button
                type="button"
                data-sandbox-chair={chapter.id}
                onClick={() => chair(chapter)}
                className="text-sm font-semibold text-accent-onwood underline underline-offset-2"
              >
                {chapter.title}, {chapter.years}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <nav className="mt-10 text-sm text-onwood-soft">
        <Link to="/campaign" className="underline underline-offset-2">
          Back to the campaign
        </Link>
      </nav>
    </main>
  )
}
