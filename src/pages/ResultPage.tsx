import { useMemo } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import {
  BANKED,
  HANDOVER_MEETINGS,
  MEETINGS_PER_YEAR,
  projectSeries,
  pledgeOf,
  SCENARIOS,
  getInstitution,
  getDifficulty,
  inflationTargetFor,
  isMajorEvent,
  isScheduledMajor,
  type RunSession,
  type SimulationState,
  scenarioOf,
} from '../simulation/index.ts'
import { LineChart, type ChartSeries } from '../components/LineChart.tsx'
import { Odometer, Verdict, type State } from '../components/instrument/parts.tsx'
import { GapLane } from '../features/result/GapLane.tsx'
import {
  biggestLoss,
  endingLine,
  gapTones,
  shocksLid,
} from '../features/result/firstScreen.ts'
import { useRun } from '../features/game/runContext.ts'
import type { FinishedRun } from '../features/game/runContext.ts'
import { CampaignResult } from '../features/campaign/CampaignResult.tsx'
import { AnchorDebriefPanel } from '../features/result/AnchorDebriefPanel.tsx'
import { buildMandateReport } from '../features/result/report.ts'
import { closingLine } from '../features/meeting/mascotLine.ts'
import { DoctrineMandatesPanel } from '../features/result/DoctrineMandatesPanel.tsx'
import { TheStandardPanel } from '../features/result/TheStandardPanel.tsx'
import { AchievementsPanel } from '../features/result/AchievementsPanel.tsx'
import { AgainstYourselfPanel } from '../features/result/AgainstYourselfPanel.tsx'
import { buildTheStandard, type TheStandard } from '../features/result/theStandard.ts'
import { buildAgainstNothing, MOMENT_HORIZON, shockHow, type AgainstNothing, type Moment } from '../features/result/againstNothing.ts'
import { bankedTotal } from '../simulation/index.ts'
import { scenarioVerdict } from '../features/result/scenarioVerdict.ts'
import '../features/result/result.css'

/**
 * The end of a mandate (interface sprint, wave 3).
 *
 * The first screen is the feeling: a plate lit in the verdict's lamp colour
 * with the banked score on it, huge; beside it what the player did to the
 * economy against doing nothing, on the same seed and the same shocks; then
 * the two or three moments that decided it, and the key to play again under
 * the thumb. Everything else — the written account, the components, the
 * charts, history, the committee — folds away, each lid stating its result.
 *
 * The run is over, so this screen is allowed to show the realised path of the
 * true economy rather than the published statistics the player was working
 * from. That difference is itself part of the lesson.
 */

/**
 * What this mandate is, in the words the player chose it by.
 *
 * The same grouping the records page and the scoring use — a scenario is its
 * own bucket, a fictional mandate is its institution and difficulty — written
 * out so a sentence can contain it.
 */
function bucketLabel(session: RunSession): string {
  const { scenario, institution, difficulty } = session.state.config
  if (scenario !== null) {
    // Quoted: a title is a name, not a noun ("Your first One rate, several economies").
    return `“${SCENARIOS.find((entry) => entry.id === scenario)?.title ?? scenario}”`
  }
  return `${getInstitution(institution).shortName} at ${difficulty}`
}

/** At most `count` evenly spaced points, first and last always kept. */
function sample(values: readonly number[], count: number): number[] {
  if (values.length <= count) return [...values]
  return Array.from({ length: count }, (_, i) => values[Math.round((i * (values.length - 1)) / (count - 1))])
}

/**
 * The comparisons that replay a mandate, wrapped. Each replays a whole
 * alternative economy, and a throw from one once blanked this entire screen
 * for every euro-area scenario. A comparison that cannot build itself is a
 * missing panel, never a missing screen.
 */
function safely<T>(what: string, build: () => T | null): T | null {
  try {
    return build()
  } catch (error) {
    console.error(`${what} could not be built for this mandate`, error)
    return null
  }
}

export default function ResultPage() {
  const { runId } = useParams()
  const { finished, active } = useRun()

  // "Replay the same economy" begins the new run before the route changes, so
  // this page renders once with no finished run and the new one active: send
  // it to that run's briefing, not to the setup (tester round 6: the replay
  // landed on the setup with a fresh seed).
  if (finished === null) return <Navigate to={active === null ? '/play/setup' : '/play/briefing'} replace />
  if (runId !== finished.runId) {
    return <Navigate to={`/play/result/${finished.runId}`} replace />
  }
  return <ResultScreen finished={finished} />
}

function ResultScreen({ finished }: { readonly finished: FinishedRun }) {
  const navigate = useNavigate()
  const { begin } = useRun()
  const { session, score, scoreboard, previousBest } = finished

  const against = useMemo(() => safely('You against doing nothing', () => buildAgainstNothing(session)), [session])
  const standard = useMemo(() => safely('The standard', () => buildTheStandard(session, score)), [session, score])

  const { config } = session.state
  const institution = getInstitution(config.institution)
  const outcome = session.outcome
  const history = session.state.history
  const meetingsServed = session.state.meetingIndex
  const report = buildMandateReport(session.state, outcome, score, pledgeOf(session.decisions))
  const banked = bankedTotal(session.state)
  const verdict = scenarioVerdict(session.state, outcome)
  const met = outcome.triggered === 'objective_met'
  const state: State = met
    ? 'good'
    : outcome.status === 'failed'
      ? 'bad'
      : outcome.triggered === 'objective_missed'
        ? 'watch'
        : 'good'
  const headline = met ? 'Objective met' : (outcome.label ?? 'Mandate ended')
  const word = met ? 'won' : state === 'bad' ? 'lost' : state === 'watch' ? 'missed' : 'served'
  // The objective that cost the most points: weight times what was missed.
  // On the first screen, because "what went wrong" folded away was unread.
  const loss = biggestLoss(score.components)
  const shocks = session.state.eventLog.filter(
    (record) => isMajorEvent(record.eventId) || isScheduledMajor(session.state, record.eventId),
  ).length
  const penalised = score.priceStabilityGate < 1 || score.conductGate < 1
  const hasMoments = against !== null && against.moments.length > 0
  const beatTheStandard = standard !== null && banked.total > standard.replay.banked

  const line = (
    label: string,
    read: (index: number) => number,
    className: string,
    dash?: string,
  ): ChartSeries => ({
    label,
    values: history.map((_, index) => read(index)),
    className,
    dash,
  })

  const replaySameSeed = (): void => {
    begin({
      institution: config.institution,
      difficulty: config.difficulty,
      seed: config.seed,
      scenario: config.scenario,
    })
    navigate('/play/briefing')
  }

  const years = meetingsServed / MEETINGS_PER_YEAR

  return (
    <main className="min-h-screen bg-page text-ink">
      <div className={hasMoments ? 'rs' : 'rs rs--quiet'}>
        <section
          aria-label="Your score"
          className={
            state === 'good'
              ? 'rs-hero in-plate in-plate--screws rs-hero--good'
              : state === 'watch'
                ? 'rs-hero in-plate in-plate--screws rs-hero--watch'
                : 'rs-hero in-plate in-plate--screws rs-hero--bad'
          }
        >
          <p className="rs-kicker">
            {/* "European Central Bank, hard" in a historical mandate (QUESTIONS #68): it is the period, not a level. */}
            {institution.name}, {config.scenario === null ? config.difficulty : scenarioOf(config)?.title}
          </p>
          <h1 className="rs-title">{headline}</h1>
          <Verdict state={state} word={word} />
          {loss !== null && (
            <p className="rs-loss" data-biggest-loss={loss.id}>
              {/* After a win the ending is met, so what cost the most points
                  is something averaged over the whole mandate: said as such,
                  in the component's own units. "Biggest loss: price
                  stability, 23 % met" beside "Objective met" read as a
                  contradiction (naive tester, round 4). */}
              <span className="rs-loss-label">{met ? 'Weakest along the way' : 'Biggest loss'}</span>
              {/* A figure keeps its unit on its line ("2.0 / %" wrapped). */}
              {loss.label}: {loss.gist.replace(/ (%|pt)(?=\s|$)/g, '\u00a0$1')}
            </p>
          )}
          <div className="rs-score">
            <span className="rs-score-label">Banked</span>
            <span
              className="in-num rs-score-big"
              data-banked={banked.total}
              style={{ ['--chars' as string]: Math.max(3, Math.round(banked.total).toLocaleString('en-US').length) }}
            >
              <Odometer from={0} to={banked.total} decimals={0} delay={200} grouped />
            </span>
            <span className="rs-score-rate">
              {banked.perMeeting} a meeting ·{' '}
              {met
                ? `held in ${meetingsServed} meetings`
                : `${meetingsServed} meetings, ${years.toFixed(1)} years in office`}
            </span>
          </div>
          {/* "Banked" said once, and what a finished mandate is still owed
              (#65): a slow win scored more than a fast one, and the last
              year of a period's decisions had not landed when it stopped. */}
          <p className="rs-hero-line" data-banked-means="">
            Each meeting banks up to {BANKED.meetingPoints} points, more the nearer inflation and jobs sit to target, less, or a loss, in a crisis.
            {banked.credit !== null &&
              (banked.credit.kind === 'term'
                ? ` Won early: the ${banked.credit.meetings} meetings left in the term bank about ${Math.round(banked.credit.each)} each, your last meeting's rate (+${Math.round(banked.credit.points).toLocaleString('en-US')}).`
                : ` Served to the end: the year after it, with the rates left as you set them and no new shock, banks ${banked.credit.points >= 0 ? '+' : '−'}${Math.abs(Math.round(banked.credit.points)).toLocaleString('en-US')}: your last decisions landing.`)}
          </p>
          {verdict !== null && <p className="rs-hero-line">{verdict}</p>}
        </section>

        {against !== null && <Versus against={against} session={session} />}
        {against !== null && hasMoments && <Moments against={against} />}

        <nav aria-label="What next" className="rs-actions">
          <button type="button" onClick={replaySameSeed} className="in-key in-key--you" data-replay="">
            Replay the same economy
          </button>
          <Link to="/play/setup" className="in-key in-key--paper">
            New economy
          </Link>
          <Link to="/" className="in-key in-key--paper">
            Home
          </Link>
        </nav>

        <div className="rs-detail">
          <CampaignResult session={session} />

          <div className="rs-folds in-plate">
            <section aria-labelledby="report-heading">
              <h2 id="report-heading" className="sr-only">
                The mandate, in full
              </h2>

              <details data-fold="story" className="ck-fold">
                <summary>
                  <h3 className="ck-fold-title">What happened</h3>
                  <span className="ck-fold-state">{shocksLid(shocks)}</span>
                </summary>
                <div className="ck-fold-body">
                  {met && <p className="font-semibold text-good">{outcome.summary}</p>}
                  {report.whatHappened.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                  <h4 className="rs-account-head text-good">What went well</h4>
                  {report.whatWentWell.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                  <h4 className="rs-account-head text-bad">What went wrong</h4>
                  {report.whatWentWrong.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                  <p className="text-ink-soft">
                    {closingLine({
                      completed: outcome.status === 'completed',
                      objectiveMet: met,
                      objectiveMissed: outcome.triggered === 'objective_missed',
                      perMeeting: banked.perMeeting,
                      fullMarksPerMeeting: BANKED.meetingPoints,
                      conductGate: score.conductGate,
                      supplyRegimeShare: score.supplyRegimeShare,
                      shocks,
                    })}
                  </p>
                </div>
              </details>

              <details data-fold="why" className="ck-fold">
                <summary>
                  <h3 className="ck-fold-title">Why this score</h3>
                  <span className="ck-fold-state">{penalised ? 'penalty applied' : 'no penalty'}</span>
                </summary>
                <div className="ck-fold-body">
                  {report.whyThisScore.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </div>
              </details>
            </section>

            {/*
                **The scorecard explains; it does not score.** The banked figure
                at the top is the score (`simulation/scoring/theScore.ts`); these
                components say which objective was lost and by how much.
            */}
            <details data-fold="points" className="ck-fold" aria-labelledby="score-heading">
              <summary>
                <h2 id="score-heading" className="ck-fold-title">
                  Where the points went
                </h2>
                {/* Not "% of the objectives met" beside "Objective met · won"
                    (tester round 6): it is a mark over the whole mandate. */}
                <span className="ck-fold-state">marked {Math.round(score.weightedTotal * 100)} out of 100</span>
              </summary>
              <div className="ck-fold-body">
                <p className="text-ink-soft">
                  Each objective, how it went, and how much of the mandate it carries.
                </p>
                <table className="w-full border-collapse text-left text-sm">
                  <caption className="sr-only">What each objective contributed</caption>
                  <thead>
                    <tr className="border-b-2 border-edge-strong text-xs text-ink-soft">
                      <th scope="col" className="py-2 pr-2 font-semibold">Component</th>
                      <th scope="col" className="py-2 pr-2 text-right font-semibold">Result</th>
                      <th scope="col" className="py-2 text-right font-semibold">Weight</th>
                    </tr>
                  </thead>
                  <tbody>
                    {score.components.map((component) => (
                      <tr key={component.id} className="border-b border-edge align-top">
                        <th scope="row" className="py-2 pr-2 font-semibold text-ink">
                          {component.label}
                          <span className="block text-xs font-normal text-ink-soft">{component.explanation}</span>
                        </th>
                        <td className="py-2 pr-2 text-right tabular-nums text-ink">
                          {Math.round(component.raw * 100)} %
                        </td>
                        <td className="py-2 text-right tabular-nums text-ink-soft">
                          {Math.round(component.weight * 100)} %
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-xs text-ink-soft">
                  Weighted {Math.round(score.weightedTotal * 100)} % across these objectives
                  {score.priceStabilityGate < 1 &&
                    `, with a price-stability gate of ×${score.priceStabilityGate.toFixed(2)}`}
                  {score.conductGate < 1 && `, with a steadiness gate of ×${score.conductGate.toFixed(2)}`}
                  .
                </p>
              </div>
            </details>

            {outcome.causalChain.length > 0 && (
              <details data-fold="cause" className="ck-fold" aria-labelledby="cause-heading">
                <summary>
                  {/* "Why", and the first cause as a cause: "How it ended ·
                      fragmentation" under "The Council was lost" read as a
                      second, different ending (round 5). */}
                  <h2 id="cause-heading" className="ck-fold-title">
                    Why it ended
                  </h2>
                  <span className="ck-fold-state">mostly {outcome.causalChain[0].label.charAt(0).toLowerCase()}{outcome.causalChain[0].label.slice(1)}</span>
                </summary>
                <div className="ck-fold-body">
                  <p className="text-ink-soft">Several factors contributed, in this order of weight.</p>
                  <ol className="space-y-2">
                    {outcome.causalChain.map((factor) => (
                      <li key={factor.label} className="border-l-2 border-edge-strong pl-3">
                        <p className="font-semibold text-ink">
                          {factor.label}
                          <span className="ml-2 font-normal tabular-nums text-ink-soft">
                            {Math.round(factor.contribution * 100)} %
                          </span>
                        </p>
                        <p className="text-ink-soft">{factor.detail}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              </details>
            )}

            <details data-fold="charts" className="ck-fold" aria-labelledby="charts-heading">
              <summary>
                <h2 id="charts-heading" className="ck-fold-title">
                  The mandate in four charts
                </h2>
                <span className="ck-fold-state">
                  inflation without energy ended at {(history[history.length - 1]?.latent.inflationCore ?? 0).toFixed(1)} %
                </span>
              </summary>
              <div className="ck-fold-body">
                <p className="text-ink-soft">
                  The true path of the economy, one point per meeting.
                  {getDifficulty(config.difficulty).observationNoiseScale > 0
                    ? ' During the run you saw only the published version of this: later, noisier and revised.'
                    : ' On this difficulty it is what you saw during the run.'}
                </p>
                <LineChart
                  title="Inflation"
                  unit="% per year"
                  reference={{ label: 'objective', value: institution.inflationTarget }}
                  series={[
                    line('Headline', (i) => history[i].latent.inflationHeadline, 'stroke-ink'),
                    line('Core', (i) => history[i].latent.inflationCore, 'stroke-infl', '5 3'),
                  ]}
                />
                <LineChart
                  title="Unemployment"
                  unit="%"
                  series={[
                    line('Unemployment', (i) => history[i].latent.unemployment, 'stroke-jobs'),
                    line('Sustainable rate', (i) => history[i].latent.naturalUnemployment, 'stroke-ink', '5 3'),
                  ]}
                />
                <LineChart
                  title="Policy rate"
                  unit="%"
                  series={[line('Policy rate', (i) => history[i].latent.policyRate, 'stroke-you')]}
                />
                <LineChart
                  title="Output gap"
                  unit="% of potential"
                  reference={{ label: 'potential', value: 0 }}
                  series={[line('Output gap', (i) => history[i].latent.outputGap, 'stroke-growth')]}
                />
              </div>
            </details>

            {standard !== null && <StandardFold session={session} standard={standard} />}

            <AnchorDebriefPanel session={session} />

            <AgainstYourselfPanel
              banked={banked.total}
              previousBest={previousBest}
              bucketLabel={bucketLabel(session)}
            />

            <DoctrineMandatesPanel session={session} board={scoreboard} />

            <AchievementsPanel session={session} score={score} beatTheStandard={beatTheStandard} />
          </div>

          <p className="rs-footnote">
            Your score is kept on the records page, in this browser only. This report itself is not stored: it
            is lost when you leave the page.
          </p>
        </div>
      </div>
    </main>
  )
}

/** Your rate against history's, folded, its verdict on the lid. */
function StandardFold({ session, standard }: { readonly session: RunSession; readonly standard: TheStandard }) {
  const ahead = standard.playerBanked - standard.replay.banked
  return (
    <details data-fold="standard" className="ck-fold" aria-labelledby="standard-heading">
      <summary>
        <h2 id="standard-heading" className="ck-fold-title">
          The standard
        </h2>
        <span className="ck-fold-state">{ahead > 0 ? 'you beat history' : ahead === 0 ? 'level with history' : 'history did better'}</span>
      </summary>
      <div className="ck-fold-body">
        <TheStandardPanel session={session} standard={standard} />
      </div>
    </details>
  )
}

/**
 * You against doing nothing: the effect the player had, in the score's own
 * unit, then how — the two halves of the mandate, meeting by meeting, your
 * path as dots and doing nothing as rings (the cockpit's lanes). Each gap
 * between them is coloured by what it meant: green where you sat closer to
 * target than doing nothing, red where further. A variable that *ended*
 * further is also said in words, under the lanes.
 */
function Versus({ against, session }: { readonly against: AgainstNothing; readonly session: RunSession }) {
  const { gain, youBanked, nothingBanked, nothing, nothingEnded, outlasted } = against
  const behind = gain < 0
  // A mandate lost while doing nothing was still in office claims no lead
  // over it (#62): a wreck banked "+6,615 points more than doing nothing".
  const noLead = outlasted && gain > 0

  const columns = 10
  const path = (state: SimulationState, read: (s: SimulationState['history'][number]) => number) =>
    sample(state.history.map(read), columns)
  const inflation = {
    withYou: path(session.state, (h) => h.latent.inflationCore),
    without: path(nothing, (h) => h.latent.inflationCore),
  }
  const jobs = {
    withYou: path(session.state, (h) => h.latent.unemployment),
    without: path(nothing, (h) => h.latent.unemployment),
  }
  const target = inflationTargetFor(session.state.config)
  const natural = session.state.history.at(-1)?.latent.naturalUnemployment ?? 0
  const scale = (paths: readonly number[][], low: number, high: number) => {
    const all = paths.flat()
    return { min: Math.min(low, ...all) - 0.3, max: Math.max(high, ...all) + 0.3 }
  }
  const iScale = scale([inflation.withYou, inflation.without], target - 0.5, target + 0.5)
  const jScale = scale([jobs.withYou, jobs.without], natural - 0.5, natural + 0.5)
  const compared = endingLine([
    { name: 'Inflation', ...inflation, centre: target },
    { name: 'Unemployment', ...jobs, centre: natural },
  ])
  // Once doing nothing would have ended the mandate there is no last reading
  // of it to compare with: the ending is the comparison (#62).
  // The same ending at the same meeting is not "the same mandate" (#65): "Doing
  // nothing would have ended the mandate at meeting 32: not reappointed —
  // exactly how mine ended" (tester round 6). Say where the two differed.
  const sameEnd =
    nothingEnded !== null &&
    nothingEnded.meeting === session.state.meetingIndex &&
    session.outcome.label !== null &&
    nothingEnded.label.toLowerCase() === session.outcome.label.toLowerCase()
  // Doing nothing would have been let go, yet banked more (QUESTIONS #70,
  // item 9; the Volcker replay, tester round 9). The floor stays: a bad
  // meeting banks negative points, so an arm that stops early stops paying
  // for them. Said in words rather than let "points below doing nothing"
  // read as doing nothing having been the better policy.
  const fellAhead = nothingEnded !== null && behind && nothingEnded.meeting < session.state.meetingIndex
  const ending =
    nothingEnded !== null
      ? {
          tone: nothingEnded.meeting < session.state.meetingIndex ? ('closer' as const) : ('level' as const),
          text: sameEnd
            ? `Doing nothing would have ended the same way, at the same meeting: ${nothingEnded.label.charAt(0).toLowerCase()}${nothingEnded.label.slice(1)}. What you changed is in the points above and the paths below.`
            : `Doing nothing would have ended the mandate at meeting ${nothingEnded.meeting}: ${nothingEnded.label.charAt(0).toLowerCase()}${nothingEnded.label.slice(1)}.${fellAhead ? FELL_AHEAD : ''}`,
        }
      : outlasted
        ? { tone: 'further' as const, text: 'Doing nothing would still have been in office when your mandate ended.' }
        : compared

  // What was still on its way when the mandate stopped (#65): a rate builds
  // for one to two years, so a period's last decisions land after its end.
  // The year after, rates left as they stood and no new shock, as the
  // cockpit projects it. Only for a mandate that finished; doing nothing's
  // only while it was still in office.
  const finished = session.outcome.status === 'completed'
  const yearOn = (state: SimulationState) =>
    projectSeries(state, { actions: [], communication: null }, ['core_inflation'], HANDOVER_MEETINGS)?.find((x) => x.seriesId === 'core_inflation')?.holding ?? null
  const handover = finished ? { you: yearOn(session.state), nothing: nothingEnded === null ? yearOn(nothing) : null } : null
  return (
    <section aria-labelledby="versus-heading" className="rs-versus in-plate" data-against-nothing={gain}>
      <h2 id="versus-heading" className="rs-plate-title">
        You against doing nothing
      </h2>
      <div className="rs-gain">
        {noLead ? (
          <span className="rs-gain-word" data-no-lead="">
            No lead: doing nothing would have outlasted you.
          </span>
        ) : (
          <>
            <span className={behind ? 'in-num rs-gain-big rs-gain-big--behind' : 'in-num rs-gain-big'}>
              {gain > 0 ? '+' : gain < 0 ? '−' : ''}
              {Math.abs(gain).toLocaleString('en-US')}
            </span>
            <span className="rs-gain-word">
              {gain > 0 ? 'points more than doing nothing' : gain < 0 ? (fellAhead ? 'points below doing nothing, which would have been let go' : 'points below doing nothing') : 'the same as doing nothing'}
            </span>
          </>
        )}
      </div>
      <p className="sr-only">
        With you, {youBanked} points banked. Doing nothing, on the same shocks, {nothingBanked}.
      </p>
      {/* The key, once: the dot, the ring, and what a gap's colour means. */}
      <p className="rs-key" aria-hidden="true">
        <span>
          <span className="in-key-you" />
          with you
        </span>
        <span>
          <span className="in-key-nothing" />
          doing nothing
        </span>
        <span>
          <span className="rs-key-gap rs-key-gap--closer" />
          closer
        </span>
        <span>
          <span className="rs-key-gap rs-key-gap--further" />
          further
        </span>
      </p>
      <div className="rs-lanes">
        <div className="rs-lane rs-lane--infl">
          <span className="rs-lane-name">Inflation without energy</span>
          <GapLane
            withYou={inflation.withYou}
            without={inflation.without}
            tones={gapTones(inflation.withYou, inflation.without, target)}
            min={iScale.min}
            max={iScale.max}
            low={target - 0.5}
            high={target + 0.5}
          />
        </div>
        <div className="rs-lane rs-lane--jobs">
          <span className="rs-lane-name">Unemployment</span>
          <GapLane
            withYou={jobs.withYou}
            without={jobs.without}
            tones={gapTones(jobs.withYou, jobs.without, natural)}
            min={jScale.min}
            max={jScale.max}
            low={natural - 0.5}
            high={natural + 0.5}
          />
        </div>
        <div className="rs-axis" aria-hidden="true" data-chart-scale="">
          <span>sworn in</span>
          <span>the end</span>
        </div>
      </div>
      <p
        className={
          ending.tone === 'further'
            ? 'rs-worse rs-worse--bad'
            : ending.tone === 'closer'
              ? 'rs-worse rs-worse--good'
              : 'rs-worse rs-worse--level'
        }
        data-ending={ending.tone}
      >
        <span
          className={
            ending.tone === 'further'
              ? 'in-led in-led--bad'
              : ending.tone === 'closer'
                ? 'in-led in-led--good'
                : 'in-led in-led--watch'
          }
          aria-hidden="true"
        />
        {ending.text}
      </p>
      {handover !== null && handover.you !== null && (
        <p className="rs-worse rs-worse--level" data-handover="">
          A year after the end, rates left as they stood and no new shock: inflation without energy {handover.you.toFixed(1)} % with you
          {handover.nothing !== null ? `, ${handover.nothing.toFixed(1)} % doing nothing` : ''}. Rates take one to two years to land: this is what was still on its way.
        </p>
      )}
    </section>
  )
}

/** Why an arm that was let go can still outscore (QUESTIONS #70). */
const FELL_AHEAD =
  ' It banked more before it fell than you did over the whole mandate: its worst meetings stopped counting when it was let go, yours went on counting. The points are not a verdict that holding was right.'

/** One moment, its points on the right. */
function MomentRow({ moment }: { readonly moment: Moment }) {
  const sign = moment.swing > 0 ? '+' : moment.swing < 0 ? '−' : ''
  return (
    <li className="rs-moment" data-moment={moment.kind}>
      <span className="rs-moment-when">Meeting {moment.meeting}</span>
      <span className="rs-moment-what">
        {moment.title}
        {moment.kind === 'shock' && (
          <span className="rs-moment-how">
            {shockHow(moment)}
          </span>
        )}
      </span>
      <span className={moment.swing < 0 ? 'rs-moment-swing rs-moment-swing--behind' : 'rs-moment-swing'}>
        {sign}
        {Math.abs(moment.swing)}
      </span>
    </li>
  )
}

/**
 * The two or three moments that decided it, split by whose they were. A
 * shock is not the player's action: what they are credited with is how they
 * handled it, so it is said that way.
 */
function Moments({ against }: { readonly against: AgainstNothing }) {
  const moves = against.moments.filter((moment) => moment.kind !== 'shock')
  const shocks = against.moments.filter((moment) => moment.kind === 'shock')
  return (
    <section aria-labelledby="moments-heading" className="rs-moments in-plate in-plate--deck">
      <h2 id="moments-heading" className="rs-plate-title">
        The moments that mattered
      </h2>
      {moves.length > 0 && (
        <>
          <h3 className="rs-moments-group">Your moves</h3>
          <ol className="rs-moment-list">
            {moves.map((moment) => (
              <MomentRow key={`${moment.kind}-${moment.meeting}`} moment={moment} />
            ))}
          </ol>
        </>
      )}
      {shocks.length > 0 && (
        <>
          <h3 className="rs-moments-group">What hit you, and how you handled it</h3>
          <ol className="rs-moment-list">
            {shocks.map((moment) => (
              <MomentRow key={`${moment.kind}-${moment.meeting}`} moment={moment} />
            ))}
          </ol>
        </>
      )}
      <p className="rs-moments-note">
        Points against doing nothing over the {MOMENT_HORIZON === 4 ? 'four' : MOMENT_HORIZON} meetings after each, or until the mandate ended.
      </p>
    </section>
  )
}
