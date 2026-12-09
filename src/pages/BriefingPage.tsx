import { Navigate, useNavigate } from 'react-router-dom'
import {
  SCENARIOS,
  getDifficulty,
  getInstitution,
  getInstrument,
  orientation,
  publishedView,
  rateInstrumentLabel,
  readMandate,
  rungOf,
  tutorialProgress,
  type MandateReading,
  type ReadingId,
} from '../simulation/index.ts'
import { useRun } from '../features/game/runContext.ts'
import { WhatYouAreFor } from '../features/meeting/WhatYouAreFor.tsx'
import { openingLine } from '../features/meeting/mascotLine.ts'
import { EnergyLine } from '../features/meeting/QuickMeeting.tsx'
import { verdictOf } from '../features/meeting/cockpit/readings.ts'
import { FoldedPanel } from '../components/terminal/FoldedPanel.tsx'
import { Gauge, Verdict, fmt } from '../components/instrument/parts.tsx'
import './briefing.css'

/**
 * The briefing: a mission card before the first meeting.
 *
 * **What it shows, and nothing else** (SPRINT-INTERFACE part 3, wave 3):
 * the economy you inherit as the same three vital plates the cockpit opens
 * on, each with its target window on the gauge; the mandate in one line, on
 * the ink strip the meeting's order uses; and one magenta key. Everything
 * that used to be prose here — the five points, the tutorial's ending, the
 * scenario's story, the measurement caveat, the desk's word — is folded, and
 * each lid says its state in a word.
 *
 * The plates read like the cockpit's, so the first meeting opens on a picture the
 * player has already seen: same colours, same verdicts, same gauges, and the
 * same published figures (`publishedView`), never the true economy.
 */

const PLATE: Record<ReadingId, string> = {
  inflation: 'in-plate in-plate--screws in-plate--infl bf-vital',
  unemployment: 'in-plate in-plate--screws in-plate--jobs bf-vital',
  growth: 'in-plate in-plate--screws in-plate--growth bf-vital bf-vital--guard',
}

const COUNT_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']

export default function BriefingPage() {
  const navigate = useNavigate()
  const { active, finished } = useRun()

  if (finished !== null) return <Navigate to={`/play/result/${finished.runId}`} replace />
  if (active === null) return <Navigate to="/play/setup" replace />

  const { session } = active
  // Resumed mid-mandate: the briefing is for the opening, so go back to the meeting in hand.
  if (session.state.meetingIndex > 0) {
    return <Navigate to={`/play/meeting/${session.state.meetingIndex + 1}`} replace />
  }
  const { config } = session.state
  // Null at every difficulty but easy. See `scoring/tutorialGoal.ts`.
  const tutorial = tutorialProgress(session.state)
  const institution = getInstitution(config.institution)
  const scenario = config.scenario === null ? undefined : SCENARIOS.find((entry) => entry.id === config.scenario)

  // What was published, never the true economy — see `explain/published.ts`.
  const seen = publishedView(session.state, session.observation)
  const board = readMandate(seen, config)
  const rateLabel = rateInstrumentLabel(config) ?? getInstrument('policy_rate')?.label[config.institution] ?? 'Policy rate'
  const rate = session.state.stance.targetRate
  const points = orientation(config).length

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-5xl flex-col gap-2.5 bg-page px-2 pt-2 text-ink md:gap-3.5 md:px-6 md:pt-8">
      {/* ── The card's head: who you are, and on which record. ── */}
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-0.5 px-1">
        <div className="min-w-0">
          <p className="in-label text-ink-soft">Before the first meeting</p>
          <h1 className="in-num text-[1.75rem] text-ink md:text-[2.75rem]">{institution.name}</h1>
        </div>
        {scenario !== undefined && (
          <p className="in-label pb-0.5 text-ink md:pb-1.5 md:text-base">
            {scenario.title}
            <span className="font-sans font-semibold text-ink-soft"> · {scenario.subtitle}</span>
          </p>
        )}
      </header>

      {/* ── The mandate, in one line, on the order strip's ink. ── */}
      <section aria-label="Your mandate" data-briefing-mandate="" className="in-order rounded-md">
        <p className="in-order-goal">
          <span className="in-order-goal-tag">Mandate</span>
        </p>
        <p className="in-order-command">{board.statement}</p>
      </section>

      {/* ── The economy you inherit: the cockpit's plates. ── */}
      <section aria-labelledby="economy-heading" className="grid gap-1.5">
        <h2 id="economy-heading" className="in-label px-1 text-ink">
          The economy you inherit
        </h2>
        <div className="bf-vitals">
          {board.readings.map((reading) => (
            <InheritedPlate key={reading.id} reading={reading} />
          ))}
        </div>
        <EnergyLine seen={seen} />
      </section>

      {/* ── Everything else, one gesture away. ── */}
      <div className="overflow-hidden rounded-md border-2 border-edge-strong">
        {scenario !== undefined && (
          <FoldedPanel id="briefing-record" title="What is happening" state="on the record">
            <div data-briefing-scenario="" className="space-y-2">
              <p className="sr-only">
                {scenario.title}: {scenario.subtitle}
              </p>
              <p className="text-sm leading-relaxed text-ink">{scenario.briefing}</p>
              {config.architecture !== undefined && (
                <p data-briefing-architecture="" className="text-sm font-semibold text-ink">
                  On the euro you built at the treaty tables: {rungOf(config.architecture).toLowerCase()}.
                </p>
              )}
            </div>
          </FoldedPanel>
        )}
        {/* Open by default for a player who chose the full desk, who is
            being handed all of it at once (BRIEF phase 2a/2b). */}
        <FoldedPanel
          id="briefing-brief"
          title="The whole brief"
          state={`${COUNT_WORDS[points] ?? 'several'} points`}
          defaultOpen={config.opening === false}
        >
          <div className="space-y-4 pt-1">
            {scenario === undefined && (
              <p className="text-sm text-ink">
                Every tool is on the desk from the first meeting. The order at the top of each meeting says where to start.
              </p>
            )}
            <WhatYouAreFor config={config} compact />
            {tutorial !== null && (
              <div data-briefing-ends="" className="rounded-md border-2 border-edge-strong bg-raised p-3">
                <h3 className="in-label text-ink">What ends it</h3>
                <ul className="mt-1 space-y-0.5 text-sm text-ink">
                  <li>
                    Inflation without energy below <span className="font-semibold tabular-nums">{tutorial.inflationBelow.toFixed(1)} %</span>
                  </li>
                  <li>
                    Unemployment below <span className="font-semibold tabular-nums">{tutorial.unemploymentBelow.toFixed(1)} %</span>
                  </li>
                  <li>Both at once, for {tutorial.meetingsNeeded} consecutive meetings</li>
                </ul>
                <p className="mt-1.5 text-xs text-ink-soft">
                  Unemployment already sits under its bar; the tightening that brings inflation down is what will push it
                  up. Holding both is the job. If it is still not done by meeting {tutorial.maxMeetings}, the mandate ends
                  anyway.
                </p>
              </div>
            )}
            {/* Only where the figures really are late (round 6: two testers read
                "the true ones, published at once" in the orientation above). */}
            {getDifficulty(config.difficulty).observationNoiseScale > 0 && (
              <p className="text-xs text-ink-soft">
                These are published figures, not the true state of the economy. Statistics arrive late and are revised;
                market prices are exact but tell you only what others believe.
              </p>
            )}
            <blockquote className="border-l-4 border-edge-strong pl-3 text-sm leading-relaxed text-ink">
              {openingLine(config.difficulty)}
            </blockquote>
            <p className="text-xs text-ink-soft">
              {scenario !== undefined
                ? 'The opening figures are from the record; what follows them is a model, run locally from the seed.'
                : 'The economy, its data and its news are fictional and generated locally from the seed.'}{' '}
              Seed <span className="font-semibold">{config.seed}</span>.
            </p>
          </div>
        </FoldedPanel>
      </div>

      {/* On a phone the deck sinks to the bottom, under the thumb. */}
      <div aria-hidden="true" className="flex-1 md:hidden" />

      {/* ── The deck: where the rate stands, and the one key. ── */}
      <div className="sticky bottom-0 z-10 -mx-2 bg-page px-2 pb-2 pt-1 md:static md:mx-0 md:px-0 md:pb-8">
        <div data-briefing-deck="" className="in-plate in-plate--deck flex items-center justify-between gap-3 p-2.5 md:p-3.5">
          <div className="min-w-0 pl-1">
            <p className="in-label text-on-deck-soft">{rateLabel}</p>
            <p className="whitespace-nowrap text-on-deck">
              <span className="in-num text-[1.75rem] md:text-[2.25rem]">{fmt(rate, { decimals: 2 })}</span>
              <span className="in-label text-on-deck"> %</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/play/meeting/1')}
            className="in-key in-key--you min-h-[56px] px-5 md:min-h-[64px] md:px-8"
          >
            Enter the first meeting
          </button>
        </div>
      </div>
    </main>
  )
}

/**
 * One vital, as the cockpit draws it, with its target spelled under the gauge
 * — the one thing a player who has never seen the window needs told once.
 */
function InheritedPlate({ reading }: { readonly reading: MandateReading }) {
  const { state, word } = verdictOf(reading)
  const target = reading.kind === 'guard' ? `floor ${fmt(reading.objective)} %` : `target ${fmt(reading.objective)} %`
  return (
    <section
      className={PLATE[reading.id]}
      aria-label={`${reading.label}: ${fmt(reading.value)} %, ${word}, ${target}`}
      data-gauge={reading.id}
      data-zone={state === 'good' ? 'in' : 'out'}
    >
      <h3 className="bf-vital-name">{reading.label}</h3>
      <div className="bf-vital-fig">
        <span className="in-num bf-vital-big">{fmt(reading.value)}</span>
        <span className="bf-vital-unit">%</span>
      </div>
      <Verdict state={state} word={word} />
      <Gauge value={reading.value} min={reading.track.min} max={reading.track.max} low={reading.zone.low} high={reading.zone.high} />
      <p className="bf-vital-target">{target}</p>
    </section>
  )
}
