import { useEffect, useMemo, useState } from 'react'
import {
  COMMUNICATION_AVAILABILITY,
  POLICY_RATE_FLOOR,
  detectContradictions,
  doctrineContext,
  getDifficulty,
  getInstitution,
  getInstrument,
  getInstrumentRange,
  fanReference,
  goldFloorAt,
  inflationTargetFor,
  sustainableRateFor,
  politicalDemand,
  goldLabel,
  rateInstrumentLabel,
  instrumentRangesFor,
  scenarioOf,
  availableInstruments,
  setsStandingLevel,
  standingLevel,
  openDebate,
  projectPackage,
  type CommunicationCommitment,
  type CommunicationTone,
  type DemandResponse,
  type InstrumentId,
  type MeetingResult,
  type OperatingProcedure,
  type PolicyAction,
  latestPublished,
  type PolicyPackage,
  type PolicyValidation,
  type RunSession,
  type LivingFan,
} from '../../simulation/index.ts'
import { projectionOf, ratePackage, STEP, type Path } from '../meeting/cockpit/readings.ts'
import { BalanceSheetPanel } from './BalanceSheetPanel.tsx'
import { DebatePanel } from './DebatePanel.tsx'
import { DemandPanel } from './DemandPanel.tsx'
import { LivingFanChart } from './LivingFanChart.tsx'
import { ScoreboardPanel } from './ScoreboardPanel.tsx'
import type { Scoreboard } from '../game/doctrineScoreboard.ts'
import { InstrumentBrief } from './InstrumentBrief.tsx'
import { RateSlider, type GhostMarker } from './RateSlider.tsx'
import { pricedMoveBp, surpriseStake } from '../meeting/surprise.ts'
import { StakeChips } from '../meeting/StakeChips.tsx'
import { InstrumentEffectPanel } from './InstrumentEffectPanel.tsx'
import { formatMagnitude } from './InstrumentStepper.tsx'
import { guidancePreview } from './guidancePreview.ts'
import { promiseLedger } from './promiseLedger.ts'
import { ProjectionPanel } from './ProjectionPanel.tsx'
import { CommunicationPanel } from './CommunicationPanel.tsx'
import { StancePreview } from './StancePreview.tsx'
import { formatMeetings, transmissionLag } from './lag.ts'
import { rateEffectHint } from './rateCopy.ts'
import { buildStatement, deriveTone } from './statement.ts'
import { TOOL_COPY, WITHHELD_REASON } from './toolCopy.ts'

/**
 * The Policy Desk.
 *
 * What the committee can reach is `config/instruments.ts`'s
 * `availableInstruments`, not a list in this file: the rate and the words have
 * dedicated controls because each is a *change* rather than a level, and
 * everything else — the balance sheet, the facilities, the corridor — is
 * rendered generically from its own definition by `BalanceSheetPanel`. Allowed
 * moves, increments, floors and transmission characteristics all come from the
 * engine's configuration, so opening an instrument to a difficulty is a change
 * to the config and never to a screen.
 *
 * That indirection was already the intention and was not, until now, the fact:
 * the desk rendered a hard-coded policy rate at every difficulty, so four
 * instruments configured `availableFrom: 'medium'` when the toolkit was
 * written had never once been reachable by a player.
 */

/**
 * The benches: everything a decision may need, one click away.
 *
 * Not "advanced options". A committee's words are as much of the decision as
 * its rate, and the balance sheet is a standing instrument that keeps acting
 * whether or not it is looked at. What the bench buys is that only one of them
 * is open at a time, so the dial is the first thing on the desk rather than
 * the fifth.
 */
type BenchId = 'advice' | 'words' | 'toolkit'

function formatMove(basisPoints: number): string {
  if (basisPoints === 0) return 'Hold'
  return `${basisPoints > 0 ? '+' : '−'}${Math.abs(basisPoints)} bp`
}

export function PolicyDeskPanel({
  session,
  scoreboard,
  onConfirm,
  initialMove = 0,
  onMoveChange,
}: {
  /** Where the cockpit's knob stood when the room was opened (test round 3: the desk said hold while the knob said +50). */
  readonly initialMove?: number
  /** The desk's move, reported back so the simple view keeps it (QUESTIONS #70). */
  readonly onMoveChange?: (move: number) => void
  readonly session: RunSession
  /** Which school has been right so far. See `game/doctrineScoreboard.ts`. */
  readonly scoreboard: Scoreboard
  /**
   * Submits the package. Returns the engine's verdict: a rejected package
   * leaves the run untouched and sends the player back to the desk with the
   * reasons attached.
   */
  readonly onConfirm: (pkg: PolicyPackage) => MeetingResult
}) {
  const [move, setMove] = useState(initialMove)
  // "← Back to the simple view" put a −50 set at the desk back to Hold
  // (tester round 9): the move travels back with the player.
  useEffect(() => {
    onMoveChange?.(move)
  }, [move, onMoveChange])
  const [signal, setSignal] = useState(0)
  const [commitment, setCommitment] = useState<CommunicationCommitment>('none')
  // Standing levels the player has moved this meeting, keyed by instrument.
  // Absent means "leave it where it is", which is why this is a sparse record
  // rather than a full stance: an untouched facility must produce no action at
  // all, so the package says nothing about instruments the committee did not
  // discuss.
  const [levels, setLevels] = useState<Partial<Record<InstrumentId, number>>>({})
  // Only reachable where the difficulty lets the words depart from the deed.
  const [chosenTone, setChosenTone] = useState<CommunicationTone | null>(null)
  const [bench, setBench] = useState<BenchId>('advice')
  // The October 1979 decision, if this is the meeting that offers it. Null
  // means it has not been taken; the package then says nothing about it and
  // the committee goes on voting a rate.
  const [procedure, setProcedure] = useState<OperatingProcedure | null>(null)
  // The answer to a demand from the government, if one has been made. Null
  // means unanswered, which the engine reads as a quiet refusal.
  const [demandAnswer, setDemandAnswer] = useState<DemandResponse | null>(null)
  const [reviewing, setReviewing] = useState(false)
  const [validation, setValidation] = useState<PolicyValidation | null>(null)

  const { institution, difficulty } = session.state.config
  const instrument = getInstrument('policy_rate')
  const scenario = scenarioOf(session.state.config)
  // A year with no forward guidance (1972, 1979): the engine refuses any
  // leaning or promise, so the desk greys them rather than offering them.
  const guidanceWithheld = scenario?.withheldInstruments.includes('forward_guidance') ?? false
  const range = useMemo(
    () =>
      instrument
        ? getInstrumentRange(
            instrument,
            difficulty,
            instrumentRangesFor(session.state.config),
          )
        : null,
    [instrument, difficulty, session.state.config],
  )
  // Offered once, by one scenario, at one meeting.
  // A question put to the committee from outside it. Derived from the state,
  // so the same economy always asks the same thing.
  const demand = politicalDemand(session.state)
  const procedureOffered =
    scenario !== null &&
    scenario.procedureChoiceAt === session.state.meetingIndex
  const reserveTargeting =
    (procedure ?? session.state.stance.operatingProcedure) === 'reserve_target'

  const ledger = promiseLedger(session.state.guidance, difficulty)
  const currentRate = session.state.stance.targetRate
  const floor = POLICY_RATE_FLOOR[institution]
  const lag = useMemo(() => transmissionLag(difficulty), [difficulty])
  const difficultyConfig = getDifficulty(difficulty)
  const showsHints = difficultyConfig.showsPolicyHints

  /**
   * Who is arguing, and what they say.
   *
   * Present at every difficulty, deliberately. The information ladder
   * withdraws *readings of the economy* as the mode hardens — what the shock
   * is, where the true gap sits — because reading a situation is the skill
   * those modes test. An argument about what to do with a reading is not a
   * reading. Each school here computes its case from the same published
   * figures the player has, so nothing reaches the table that the player
   * could not have worked out.
   */
  const debate = useMemo(() => {
    const lastPackage = session.decisions.at(-1)?.package
    const lastMove =
      lastPackage?.actions.find((action) => action.instrument === 'policy_rate')
        ?.magnitude ?? 0
    return openDebate(
      doctrineContext({
        observation: session.observation,
        natural: sustainableRateFor(session.state.config),
        target: inflationTargetFor(session.state.config),
        institution,
        currentRate: session.state.stance.targetRate,
        lastMove,
        meetingIndex: session.state.meetingIndex,
        maxMove: range?.max ?? 150,
      }),
    )
  }, [session, institution, range])

  /**
   * The lowest move the track offers.
   *
   * Never one the engine would reject at the effective lower bound: a slider
   * that let the handle reach a value the validator refuses is a control
   * lying about what it does. Rounded *up* to the increment, so the floor is
   * respected rather than approached.
   */
  const sliderMin = useMemo(() => {
    if (range === null) return 0
    const lowest = (floor - currentRate) * 100
    const onGrid = Math.ceil(lowest / range.increment) * range.increment
    return Math.min(range.max, Math.max(range.min, onGrid))
  }, [range, currentRate, floor])

  /* Above the guard below, and it has to be: `fans` is a hook, the guard is an
     early return, and a hook after an early return is called on some renders
     and not others — which is how React comes to render fewer hooks than it
     expected and throw. It was reachable only if the policy-rate instrument
     ever went missing, which is to say never in practice, so nothing had gone
     wrong yet. That is the whole hazard: it is a crash that waits for the
     first day the condition is true. None of its dependencies need the guard
     to have passed, so moving it up costs nothing. */
  // The published forecast, redrawn for the move currently selected. Built
  // from what the player can see — the staff's own fan, the documented lag
  // kernel, the IS curve's own sensitivity — so it is not privileged
  // information and is not gated by the information ladder.
  // One forecast with the desk (QUESTIONS #66): the room drew the staff's
  // published fan of headline inflation over eight meetings, the desk the
  // engine's two-year path of inflation without energy, and the two could
  // point opposite ways at one meeting (tester round 7: "4.5 → 3.5 in 8
  // meetings" beside "5.7 % = if you hold"). Both now draw `projectionOf`:
  // the same paths, the same usual miss, the same measure.
  const fans = useMemo(() => {
    const objective = inflationTargetFor(session.state.config)
    const core = latestPublished(session.observation, 'core_inflation')
    const jobs = latestPublished(session.observation, 'unemployment')
    if (core === null || jobs === null) return []
    const projection = projectionOf(session, ratePackage(move), { inflation: core, jobs })
    if (projection === null) return []
    const fanOf = (path: Path, seriesId: 'core_inflation' | 'unemployment', label: string, now: number): LivingFan => {
      const reference = fanReference(seriesId === 'core_inflation' ? 'headline_inflation' : 'unemployment', institution, objective, sustainableRateFor(session.state.config))
      return {
        seriesId,
        label,
        now,
        // The usual miss is the 68th percentile: one standard error either
        // side, so the 10th–90th band is 1.28 of it, the 30th–70th 0.52.
        bands: path.withYou.slice(1).map((moved, i) => {
          const sd = path.band[i + 1] ?? 0
          return { horizonMeetings: (i + 1) * STEP, held: path.without[i + 1]!, moved, p10: moved - 1.28 * sd, p30: moved - 0.52 * sd, p70: moved + 0.52 * sd, p90: moved + 1.28 * sd }
        }),
        reference: reference.value,
        referenceLabel: reference.label,
        basisPoints: move,
      }
    }
    return [
      fanOf(projection.inflation, 'core_inflation', 'Inflation without energy', core),
      fanOf(projection.jobs, 'unemployment', 'Unemployment', jobs),
    ]
  }, [session, move, institution])

  if (instrument === undefined || range === null) {
    return <p className="text-ink-soft">The policy rate instrument is unavailable.</p>
  }

  const hasToolkit =
    availableInstruments(institution, difficulty).some(
      (entry) => setsStandingLevel(entry.id) && entry.id !== 'forward_guidance',
    )
  const benches: readonly { readonly id: BenchId; readonly label: string }[] = [
    { id: 'advice', label: 'The case' },
    { id: 'words', label: 'The words' },
    ...(hasToolkit ? [{ id: 'toolkit' as const, label: 'The toolkit' }] : []),
  ]

  const resultingRate = currentRate + move / 100
  const marketRate = session.observation.indicators.market_expected_rate?.value ?? null
  // The two references, in basis points of move so they sit on the same
  // track as the handle. See `RateSlider`.
  const markers: GhostMarker[] = []
  // The move the market has priced *for this meeting*, which is 35 % of the
  // gap to the expected rate — the engine's own figure, defined once in
  // `meeting/surprise.ts` so the dial, its sentence and the stake agree.
  const pricedThisMeeting = pricedMoveBp(session)
  if (pricedThisMeeting !== null) {
    markers.push({
      id: 'market',
      label: 'priced',
      basisPoints:
        Math.round(pricedThisMeeting / range.increment) * range.increment,
      rate: currentRate + pricedThisMeeting / 100,
    })
  }
  markers.push({
    id: 'taylor',
    label: 'rule of thumb',
    basisPoints:
      Math.round(
        ((session.observation.taylorBenchmark - currentRate) * 100) /
          range.increment,
      ) * range.increment,
    rate: session.observation.taylorBenchmark,
  })

  // The gold standard's floor, where the year has one. Not a reference and not
  // a limit: the band marks the part of the track that costs reserves to stand
  // in, and the player may cut through it and pay. See `scenarios/goldStandard.ts`.

  const goldFloor = goldFloorAt(session.state.config, session.state.meetingIndex)
  const goldLabelText = goldLabel(session.state.config)
  const forbidden =
    goldFloor === null || goldLabelText === null
      ? null
      : {
          belowBasisPoints: Math.round((goldFloor - currentRate) * 100),
          label: `${goldLabelText} ${goldFloor.toFixed(2)} %`,
        }


  // Only instruments the player actually moved reach the package. An
  // untouched facility must produce no action at all: `deriveStance` writes
  // every action it is given straight into the standing stance, so emitting
  // the current level as an action would be harmless today and a silent
  // overwrite the moment anything else could move a facility.
  const levelActions: PolicyAction[] = Object.entries(levels)
    .filter(([id, value]) => {
      const instrumentId = id as InstrumentId
      if (!setsStandingLevel(instrumentId)) return false
      const standing = standingLevel(session.state.stance, instrumentId) ?? 0
      return Math.abs(value - standing) > 1e-9
    })
    .map(([id, value]) => ({ instrument: id as InstrumentId, magnitude: value }))

  // The desk always publishes a statement. What varies is whether the words
  // put anything on the record: a remark colours the tone and no more, while
  // a leaning or a commitment registers the announced path with the engine.
  //
  // The tone is derived from the decision everywhere the difficulty does not
  // let the words depart from the deed. Where it does — hard only — saying one
  // thing while doing another becomes possible, which is what makes bluffing a
  // move rather than an impossibility. It is priced: `detectContradictions`
  // charges credibility and market trust for a package that argues with itself.
  const tone = chosenTone ?? deriveTone(move, signal, commitment)

  const buildPackage = (): PolicyPackage => ({
    actions: [
      ...(move === 0 ? [] : [{ instrument: 'policy_rate', magnitude: move } as const]),
      ...(commitment === 'none'
        ? []
        : [{ instrument: 'forward_guidance', magnitude: signal } as const]),
      ...levelActions,
    ],
    communication: {
      tone,
      emphasis: 'inflation',
      commitment,
      channel: 'statement',
    },
    ...(procedureOffered && procedure !== null ? { procedure } : {}),
    ...(demand !== null && demandAnswer !== null
      ? { demandResponse: demandAnswer }
      : {}),
  })

  const confirm = (): void => {
    const result = onConfirm(buildPackage())
    if (result.ok) return
    setValidation(result.validation)
    setReviewing(false)
  }

  if (reviewing) {
    const contradictions = detectContradictions(session.state, buildPackage())
    return (
      <section aria-labelledby="confirm-heading">
        <h2 id="confirm-heading" className="rm-title text-ink">
          Confirm the policy package
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          Review the whole package before it is put to the committee. Once confirmed,
          the decision is recorded and time advances to the next meeting.
        </p>

        <dl className="mt-4 divide-y divide-edge border-y-2 border-edge-strong text-sm" data-review-package="">
          <div className="flex justify-between gap-4 py-2">
            <dt className="text-ink-soft">{instrument.label[institution]}</dt>
            <dd className="tabular-nums text-ink">{formatMove(move)}</dd>
          </div>
          <div className="flex justify-between gap-4 py-2">
            <dt className="text-ink-soft">Rate after the decision</dt>
            <dd className="tabular-nums text-ink">
              {currentRate.toFixed(2)} % → {resultingRate.toFixed(2)} %
            </dd>
          </div>
          {levelActions.map((action) => {
            const definition = getInstrument(action.instrument)
            if (definition === undefined) return null
            const standing = standingLevel(session.state.stance, action.instrument) ?? 0
            return (
              <div key={action.instrument} className="flex justify-between gap-4 py-2">
                <dt className="text-ink-soft">{definition.label[institution]}</dt>
                <dd className="tabular-nums text-ink">
                  {formatMagnitude(standing, definition.unit)} →{' '}
                  {formatMagnitude(action.magnitude, definition.unit)}
                </dd>
              </div>
            )
          })}
          {/* The answer to the government or the legislature, on the package
              it rides with (QUESTIONS #66): the hearing's choice was missing
              from this screen (tester round 7). */}
          {demand !== null && (
            <div className="flex flex-col gap-1 py-2" data-review-demand="">
              <dt className="text-ink-soft">{demand.title}</dt>
              <dd className="text-ink">
                {demandAnswer === null
                  ? `Not answered: silence counts as ${demand.resistLabel.charAt(0).toLowerCase() + demand.resistLabel.slice(1)}, at a discount.`
                  : demandAnswer === 'yield'
                    ? demand.yieldLabel
                    : demand.resistLabel}
              </dd>
            </div>
          )}
          <div className="flex flex-col gap-1 py-2">
            <dt className="text-ink-soft">The statement</dt>
            <dd className="italic text-ink">
              {buildStatement(move, signal, commitment)}
            </dd>
            {commitment === 'conditional_path' && (
              <dd className="text-xs text-ink-faint">
                {/* In meetings, as the promise is (QUESTIONS #77): "about a year"
                    sat beside "judged around meeting 5" (round 11). */}
                This is a promise. It is judged when it comes due — delivered, or
                broken at a lasting cost to credibility.
              </dd>
            )}
          </div>
        </dl>

        {contradictions.length > 0 && (
          <div className="mt-3 rounded border border-accent bg-accent-surface p-3 text-sm text-accent-strong">
            <p className="font-medium">Mixed signals</p>
            <ul className="mt-1 list-disc pl-5">
              {contradictions.map((contradiction) => (
                <li key={contradiction.code}>{contradiction.message}</li>
              ))}
            </ul>
            <p className="mt-1 text-xs text-accent-strong">
              You can confirm it anyway — committees sometimes mean to — but
              markets charge credibility for a package that argues with itself.
            </p>
          </div>
        )}

        {commitment !== 'none' && (() => {
          // What the words are about to be worth, before they are published.
          // Measured paired over 120 seeds per bucket with the rate trajectory
          // held identical between the arms, saying this rather than nothing is
          // worth 78 to 173 points and closes 0.05 to 0.22 pp of the one-year
          // expectations miss — winning four seeds in five. The instrument was
          // never weak; nothing on the screen connected the sentence to the
          // numbers it moved. See `guidancePreview.ts`.
          const preview = guidancePreview({
            observation: session.observation,
            announcedRate: resultingRate + signal / 100,
            commitment,
            meetingIndex: session.state.meetingIndex,
            difficulty: session.state.config.difficulty,
          })
          const moved = Math.abs(preview.pricedPathMove) >= 0.01
          const pulled = Math.abs(preview.expectationsPullPerYear) >= 0.01

          return (
            <div className="rm-module">
              <h3 className="in-label text-ink">
                What the words are expected to do
              </h3>
              <ul className="mt-2 space-y-1 text-sm text-ink-soft">
                <li>
                  {moved
                    ? `Markets reprice the one-year path by about ${preview.pricedPathMove > 0 ? '+' : '−'}${Math.abs(preview.pricedPathMove).toFixed(2)} pp today, before any rate has moved.`
                    : 'Markets already price this path, so saying it moves them very little today.'}
                </li>
                <li>
                  {pulled
                    ? `One-year inflation expectations are pulled about ${preview.expectationsPullPerYear > 0 ? '+' : '−'}${Math.abs(preview.expectationsPullPerYear).toFixed(2)} pp a year for as long as this stands — ahead of anything the rate itself will do.`
                    : 'Expectations are barely moved: this announcement says little markets did not already assume.'}
                </li>
                {preview.binding && (
                  <li className="text-accent-strong">
                    This is a promise, judged around meeting {preview.judgedAtMeeting}.
                    Binding is what makes the two effects above roughly twice the
                    size. Delivering it earns{' '}
                    <span className="tabular-nums">
                      +{ledger.nextKeptGain.toFixed(1)}
                    </span>{' '}
                    credibility; moving against it without a shock to justify it
                    costs{' '}
                    <span className="tabular-nums">
                      −{ledger.nextBrokenCredibility.toFixed(0)}
                    </span>{' '}
                    credibility and{' '}
                    <span className="tabular-nums">
                      −{ledger.nextBrokenMarket.toFixed(0)}
                    </span>{' '}
                    market trust, permanently.
                  </li>
                )}
              </ul>
              <p className="mt-2 text-xs text-ink-faint">
                An estimate of direction and rough size, read off the published
                credibility survey — which carries its own error, and markets owe
                nobody their reaction function.
              </p>
            </div>
          )
        })()}

        {/* Per instrument, at every difficulty. A dial's own effect is not a
            reading of the economy, so the information ladder has no claim on
            it — see `InstrumentEffectPanel`. */}
        <InstrumentEffectPanel
          state={session.state}
          actions={buildPackage().actions}
          published={latestPublished(session.observation, 'core_inflation')}
        />

        {/* The learning mandate gets the whole package projected, not just the
            words: it is the mode where a player is meant to form an
            expectation and then check it. Above easy the projection is
            withdrawn with the rest of the reading — see the information
            ladder — and the fan charts remain. */}
        {difficultyConfig.showsPolicyHints &&
          (() => {
            const projection = projectPackage(session.state, buildPackage())
            return projection === null ? null : (
              <ProjectionPanel projection={projection} />
            )
          })()}

        <StancePreview observation={session.observation} move={move} />

        {/* One statement of the stake, from the engine's own arithmetic.
            There used to be three on two screens — the slider's sentence, this
            paragraph and the confirm screen's — all measuring the move against
            the *whole* priced gap where the engine charges against 35 % of it,
            so they agreed with each other and disagreed with the model. */}
        <StakeChips stake={surpriseStake(session, move)} />
        <p className="mt-2 text-sm text-ink-soft">
          Peak effect on inflation and output expected around{' '}
          {formatMeetings(lag.peakMeetings)} from now. Markets and the priced path,
          however, respond the moment this is announced.
        </p>

        <div className="sticky bottom-0 z-10 -mx-3.5 mt-5 flex flex-wrap items-stretch gap-3 border-t-2 border-edge-strong bg-page px-3 py-2 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
          <button
            type="button"
            onClick={confirm}
            className="in-key in-key--you"
          >
            Confirm and advance
          </button>
          <button
            type="button"
            onClick={() => setReviewing(false)}
            className="in-key in-key--paper"
          >
            Back to the desk
          </button>
        </div>
      </section>
    )
  }

  // The benches as tool keys: what each does, and its state in a word.
  const changedCount = levelActions.length
  const st = session.state.stance
  const standingCount = [st.discountWindowLevel, st.swapLinesLevel, st.assetPurchasePace, st.targetedRefinancing, st.transmissionProtection].filter((level) => (level ?? 0) > 0).length
  const benchCopy: Readonly<Record<BenchId, { readonly does: string; readonly state: string }>> = {
    advice: {
      does: 'Hear the committee argue.',
      state: debate.disagreement === 0 ? 'agreed' : `${debate.disagreement} bp apart`,
    },
    words: {
      does: TOOL_COPY.forward_guidance?.does ?? 'Steer what markets expect.',
      state: guidanceWithheld ? WITHHELD_REASON : COMMITMENT_WORD[commitment],
    },
    toolkit: {
      does: 'Bonds, loans, corridors, reserves.',
      // What stands counts too (QUESTIONS #73): "untouched" sat over bond
      // buying and the discount window on for thirty meetings.
      state:
        changedCount > 0
          ? `${COUNT_WORD[changedCount] ?? changedCount} changed`
          : standingCount > 0
            ? `${COUNT_WORD[standingCount] ?? standingCount} on`
            : 'untouched',
    },
  }

  return (
    <section aria-labelledby="desk-heading" data-desk="">
      <div className="rm-desk-head">
        <h2 id="desk-heading" className="rm-title text-ink">
          Policy Desk
        </h2>
        <span className="in-caption text-ink-soft">Every tool, one at a time.</span>
      </div>

      {validation !== null && validation.rejections.length > 0 && (
        <div
          role="alert"
          className="mt-4 rounded border-2 border-bad bg-bad-surface p-3 text-sm text-bad-strong"
        >
          <p className="font-medium">The package was rejected.</p>
          <ul className="mt-1 list-disc pl-5">
            {validation.rejections.map((rejection) => (
              <li key={`${rejection.code}-${rejection.instrument ?? 'none'}`}>
                {rejection.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {demand !== null && (
        <DemandPanel
          demand={demand}
          chosen={demandAnswer}
          onChoose={(response) => {
            setDemandAnswer(response)
            // "Cut, and say that you will go on cutting" left the rate at
            // 3.00 % → 3.00 % (tester round 9): the answer now sets the cut
            // it names on the dial, where the player can still change it.
            if (response === 'yield' && demand.id === 'cost_of_credit' && move >= 0) setMove(-25)
          }}
        />
      )}

      {procedureOffered && (
        <section
          aria-labelledby="procedure-heading"
          className="mt-4 rounded border-l-4 border-edge-accent bg-inset p-3"
        >
          {/* `onwood`, not `ink`. `bg-inset` is a recess into the room and is
              walnut in *both* directions, so near-black ink on it measured
              1.09:1 — the signature mechanic of the Volcker scenario,
              invisible, under a passing test suite. Everything else in the
              codebase that uses `bg-inset` already pairs it with `onwood`;
              this panel was the one that did not. */}
          <h3
            id="procedure-heading"
            className="text-sm font-semibold text-onwood"
          >
            One decision, once: what the dial means
          </h3>
          <p className="mt-1 text-sm text-onwood-soft">
            The Committee can go on voting a rate and defending it, or vote a
            path for bank reserves and let the market find the rate. Taken
            today, it stands for the rest of the mandate.
          </p>
          <div className="mt-2 flex flex-col gap-2">
            {(
              [
                [
                  'rate_target',
                  'Keep the funds rate on target',
                  'You vote the rate. What is voted is what prevails, and every ' +
                    'hundred basis points of it is yours to defend in public, one ' +
                    'meeting at a time.',
                ],
                [
                  'reserve_target',
                  'Target nonborrowed reserves',
                  'You vote a path and the rate goes where the path sends it. Your ' +
                    'dial becomes a midpoint. You will be charged for the swings, ' +
                    'and a committee that has stopped defending a number is read as ' +
                    'one that will not blink.',
                ],
              ] as const
            ).map(([id, name, detail]) => (
              <button
                key={id}
                type="button"
                aria-pressed={procedure === id}
                onClick={() => setProcedure(id)}
                // `bg-page`, not `bg-raised`: `raised` is cream paper in the
                // papers-on-the-table direction and this sits inside a walnut
                // recess, so the choice reads as a well pressed into the room
                // rather than as a sheet laid on it. `page` is walnut in both
                // directions, which is the property that matters here.
                className={`rounded border p-2.5 text-left ${
                  procedure === id
                    ? 'border-edge-accent bg-page'
                    : 'border-edge-room hover:bg-page'
                }`}
              >
                <span className="text-sm font-medium text-onwood">{name}</span>
                <span className="mt-0.5 block text-xs text-onwood-soft">{detail}</span>
              </button>
            ))}
          </div>
          {procedure === null && (
            <p className="mt-2 text-xs text-onwood-faint">
              Choose nothing and the Committee goes on voting a rate, which is
              also a decision.
            </p>
          )}
        </section>
      )}

      {/* The rate: the main lever, on its own module. What it does and what
          it costs on two short lines, the fader, and the figure it lands on
          as the one big number in the room. */}
      <div className="rm-module" data-tool="policy_rate">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            <p className="rm-does">{TOOL_COPY.policy_rate?.does}</p>
            <p className="rm-cost">Cost: {TOOL_COPY.policy_rate?.cost}</p>
          </div>
          <p className="text-right">
            <span className="in-caption block text-ink-soft">The rate after this decision</span>
            <span className="in-num rm-big" data-desk-rate="">
              {resultingRate.toFixed(2)}
              <span className="rm-unit">%</span>
            </span>
          </p>
        </div>

        <div className="mt-2">
          <RateSlider
            // The name this period's institution gave the rate it set. The
            // Federal Reserve of 1929 announced a discount rate and had no funds
            // target of any kind; the desk called it a "federal funds target
            // range", which is the interface inventing an instrument.
            label={rateInstrumentLabel(session.state.config) ?? instrument.label[institution]}
            currentRate={currentRate}
            value={move}
            min={sliderMin}
            max={range.max}
            step={range.increment}
            markers={markers}
            forbidden={forbidden}
            explains={showsHints}
            onChange={setMove}
          />
        </div>

        {forbidden !== null && move < forbidden.belowBasisPoints && (
          <p className="mt-1.5 text-xs text-bad">
            Below {(currentRate + forbidden.belowBasisPoints / 100).toFixed(2)} %
            the exchanges pay more than you do, and gold is withdrawn for
            shipment. Banks call loans to replace the reserves it leaves with.
            You may do this. It is not free.
          </p>
        )}
        {reserveTargeting && (
          <p className="mt-1.5 text-xs text-ink-soft">
            You are targeting reserves, so this dial sets a midpoint: the rate
            that actually prevails will sit somewhere either side of it, and
            not by your choosing.
          </p>
        )}
        {sliderMin > range.min && (
          <p className="mt-1.5 text-xs text-ink-soft">
            Floor: {floor.toFixed(2)} %, the effective lower bound.
          </p>
        )}

        {/* The purpose sentence is what the fan below draws, so the brief
            opens at its disclosure rather than at a paragraph restating it. */}
        <InstrumentBrief
          instrument={instrument}
          range={range}
          value={move}
          explains={false}
        />
      </div>

      {/* The consequence, before the decision. Two paths on one chart: the
          forecast the staff published, and where the move currently on the
          dial takes it. It redraws while the slider moves, which is the
          whole point — see `simulation/policy/livingFan.ts` for why this is
          available at every difficulty and the engine-run projection is
          not. Each in its variable's colour; your path in magenta. */}
      {fans.length > 0 && (
        <div className="rm-fans">
          {fans.map((fan) => (
            <LivingFanChart key={fan.seriesId} fan={fan} />
          ))}
        </div>
      )}

      <StancePreview observation={session.observation} move={move} />

      <StakeChips stake={surpriseStake(session, move)} />
      {showsHints && (
        <p className="mt-2 text-sm text-ink-soft">{rateEffectHint(move)}</p>
      )}

      {/* The bench: the other tools, as three keys. Each says what it does
          and its state in a word; one is open at a time. The accessible name
          stays the bench's name, which tools and tests reach it by. */}
      <div
        role="tablist"
        aria-label="Policy desk"
        className="rm-benches"
      >
        {benches.map((entry) => {
          const selected = entry.id === bench
          const copy = benchCopy[entry.id]
          return (
            <button
              key={entry.id}
              type="button"
              role="tab"
              id={`bench-${entry.id}`}
              aria-label={entry.label}
              aria-selected={selected}
              aria-controls={`benchpanel-${entry.id}`}
              data-bench={entry.id}
              onClick={() => setBench(entry.id)}
              className="rm-bench"
            >
              <span className="rm-bench-name">{entry.label}</span>
              <span className="rm-bench-does">{copy.does}</span>
              <span className="rm-bench-state">{copy.state}</span>
            </button>
          )
        })}
      </div>

      <div
        role="tabpanel"
        id={`benchpanel-${bench}`}
        aria-labelledby={`bench-${bench}`}
        tabIndex={-1}
        className="rm-bench-body"
      >
        {bench === 'advice' && (
          <>
            {/* The ten schools, arguing. This replaces the single smooth
                recommendation: two opposed cases argued well are worth more
                than one verdict, and the disagreement is the thing a player
                is actually examined on. The staff rule survives as the
                engine's benchmark in `toolkitRule`, where it belongs. */}
            <DebatePanel debate={debate} selectedMove={move} />
            <ScoreboardPanel board={scoreboard} />
            <details className="mt-3 border-t-2 border-edge-strong pt-2">
              <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3 marker:content-none">
                <span className="in-label text-ink">When it lands</span>
                <span className="text-xs font-semibold text-ink-soft">
                  peak in {formatMeetings(lag.peakMeetings)} ▾
                </span>
              </summary>
              <p className="mt-1 text-xs text-ink-soft">
                Peak effect around {formatMeetings(lag.peakMeetings)} from now,
                mostly delivered within {formatMeetings(lag.spanMeetings)}. Too
                little tightening lets inflation and expectations drift; too much
                cools employment and strains the financial system. The
                institution&rsquo;s standing depends on that balance over the
                whole mandate, not at any one meeting.
              </p>
            </details>
          </>
        )}

        {bench === 'words' && (
          <CommunicationPanel
            move={move}
            signal={signal}
            commitment={commitment}
            allowedCommitments={COMMUNICATION_AVAILABILITY[difficulty].commitments}
            difficulty={difficulty}
            selectedRate={resultingRate}
            pricedRate={marketRate}
            guidance={session.state.guidance}
            meetingIndex={session.state.meetingIndex}
            observation={session.observation}
            derivedTone={deriveTone(move, signal, commitment)}
            chosenTone={difficultyConfig.choosesTone ? chosenTone : null}
            allowsFreeTone={difficultyConfig.choosesTone}
            guidanceWithheld={guidanceWithheld}
            onSignal={setSignal}
            onCommitment={setCommitment}
            onTone={setChosenTone}
          />
        )}

        {bench === 'toolkit' && (
          <BalanceSheetPanel
            institution={institution}
            difficulty={difficulty}
            stance={session.state.stance}
            balanceSheet={session.observation.indicators.balance_sheet?.value ?? null}
            levels={levels}
            withheld={scenario?.withheldInstruments ?? []}
            onChange={(id, next) =>
              setLevels((current) => ({ ...current, [id]: next }))
            }
          />
        )}
      </div>

      {/* Pinned to the bottom of a phone while the desk is on screen: it sat
          ~2,200 px down the room, under the case and the toolkit (phase 4
          walk), where the quick surface keeps its action in reach. The one
          magenta key on the desk. */}
      <div className="sticky bottom-0 z-10 -mx-3.5 mt-5 border-t-2 border-edge-strong bg-page px-3 py-2 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <button
          type="button"
          onClick={() => setReviewing(true)}
          data-guide="review"
          className="in-key in-key--you w-full sm:w-auto"
        >
          Review policy package
        </button>
      </div>

      <p className="in-caption mt-2 text-ink-soft">
        {getInstitution(institution).name} mandate —{' '}
        {scenario === null
          ? 'simplified fictional simulation'
          : 'a simplified model of a real period, played from sourced starting conditions'}
        , not an official product of any central bank.
      </p>
    </section>
  )
}

/** The words' state, in one word or two, for the closed bench key. */
const COMMITMENT_WORD: Readonly<Record<CommunicationCommitment, string>> = {
  none: 'no promise',
  weak_bias: 'leaning',
  conditional_path: 'promised',
  strong_commitment: 'committed',
}

/** Counts spelled out on a key: a figure there is one more number on screen. */
const COUNT_WORD: Readonly<Record<number, string>> = {
  1: 'one',
  2: 'two',
  3: 'three',
  4: 'four',
  5: 'five',
}
