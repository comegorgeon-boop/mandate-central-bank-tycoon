import { PressConference } from './PressConference.tsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  getInstrument,
  getInstrumentRange,
  instrumentRangesFor,
  rateInstrumentLabel,
  explainInflation,
  liveShocks,
  readMandate,
  publishedView,
  bankLedger,
  MEETINGS_PER_YEAR,
  hasArrived,
  arrivalOf,
  getDifficulty,
  POLICY_RATE_FLOOR,
  toolOffers,
  PREVIEW_MEETINGS,
  decisiveFork,
  hearingOutlook,
  councilStrain,
  hearingName,
  hearingWord,
  INSTITUTIONAL,
  inflationTargetFor,
  sustainableRateFor,
  type CommunicationChoice,
  type DecisiveFork,
  type ForkOptionId,
  type InstrumentId,
  type OfferId,
  type ToolOffer,
  type OpeningElement,
  type ReadingId,
  type CallBand,
  type MandateReading,
  type MeetingResult,
  type PolicyAction,
  latestPublished,
  endingGauges,
  type EndingGauge,
  type PolicyPackage,
  type RunSession,
} from '../../simulation/index.ts'
import { pricedMoveBp, surpriseStake } from './surprise.ts'
import { countInWords } from '../result/firstScreen.ts'
import { toolMoveWords, toolName } from '../game/moveLedger.ts'
import { pledgeQuestion, pressQuestion, type PressQuestion } from './pressConference.ts'
import { CallPanel } from './CallPanel.tsx'
import { FoldedPanel } from '../../components/terminal/FoldedPanel.tsx'
import { CauseBar, ShockPanel } from '../../components/terminal/Explain.tsx'
import { Row } from '../../components/terminal/Terminal.tsx'
import { readDispatches } from './dispatches.ts'
import { readConsequence } from './consequence.ts'
import { projectsInFigures } from './TradeOff.tsx'
import { TopicTabs } from './TopicTabs.tsx'
import { alsoWords, nothingPrinted, policyVerdict, printedFigure, toward, type CounterfactualLine } from './counterfactualLine.ts'
import { RollingNumber, motion, useReducedMotion, useShake, SPRING } from '../../components/engraving/motion.tsx'
import {
  Gauge,
  Knob,
  Lane,
  LaneLegend,
  BandKey,
  Meter,
  Roll,
  TrendArrow,
  Verdict,
  fmt,
  shown,
} from '../../components/instrument/parts.tsx'
import {
  HORIZON,
  committeeWord,
  headingOf,
  likelyVote,
  projectionOf,
  holdShiftLine,
  ratePackage,
  reserveWord,
  scaleOf,
  verdictOf,
  type Path,
  type Scale,
} from './cockpit/readings.ts'

/**
 * The quick meeting: the cockpit (interface sprint, part 3).
 *
 * Four parts, one screen. **The situation** — three vital signs, each a
 * coloured plate with one big figure, a trend arrow, an honest verdict and
 * the target as a paper window on its gauge; energy once, on hazard tape.
 * **The projection** — where inflation without energy and unemployment go in
 * eight meetings, with you and doing nothing, bending live under the knob.
 * **Your reserves** — credibility, the committee (the engine's own vote on
 * the move on the table) and public trust, as labelled segment meters.
 * **Your tools** — the rate knob, the other instruments as keys, the commit
 * key in magenta. On a phone: situation on top, projection in the middle,
 * tools under the thumb, the rest in a sheet.
 *
 * The order line and the goal are drawn above by `MeetingScreen`, and the
 * effect of the last decision is the full-screen moment before this one.
 */

/** Whether this player has ever turned the knob: the hint retires for good. */
const DIAL_KEY = 'mandate.dial.used'

let hasUsedTheDial = (() => {
  try {
    return globalThis.localStorage?.getItem(DIAL_KEY) === '1'
  } catch {
    return false
  }
})()

function rememberTheDial(): void {
  if (hasUsedTheDial) return
  hasUsedTheDial = true
  try {
    globalThis.localStorage?.setItem(DIAL_KEY, '1')
  } catch {
    // Not remembered: the hint shows again, which is the right failure.
  }
}

/** The guided opening's three lessons, by id (open the wire for them only). */
const OPENING_LESSONS: ReadonlySet<string> = new Set(['guide-0', 'guide-1', 'guide-2'])

/** Small counts in words on a lid: the lid says whether to open, not a figure. */
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
/** How far the projection looks, in words, from the engine's own calendar. */
const YEARS = HORIZON / MEETINGS_PER_YEAR
/** How far a key's effect looks, in words, from the engine's own calendar. */
const AHEAD = `in ${WORDS[(12 * PREVIEW_MEETINGS) / MEETINGS_PER_YEAR] ?? String((12 * PREVIEW_MEETINGS) / MEETINGS_PER_YEAR)} months`
const HORIZON_TITLE = `${(WORDS[YEARS] ?? String(YEARS)).replace(/^./, (c) => c.toUpperCase())} ${YEARS === 1 ? 'year' : 'years'} out`
const counted = (n: number, one: string, many: string) => `${WORDS[n] ?? String(n)} ${n === 1 ? one : many}`

function useWide(): boolean {
  const query = '(min-width: 768px)'
  const [wide, setWide] = useState(() => globalThis.matchMedia?.(query).matches === true)
  useEffect(() => {
    const mq = globalThis.matchMedia?.(query)
    if (mq === undefined) return
    const update = () => setWide(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  return wide
}

const PLATE: Record<ReadingId, string> = {
  inflation: 'in-plate in-plate--screws in-plate--infl ck-vital',
  unemployment: 'in-plate in-plate--screws in-plate--jobs ck-vital',
  growth: 'in-plate in-plate--screws in-plate--growth ck-vital ck-vital--small',
}

/** The tools the knob does not carry, as keys to the desk in the room. */
const TOOLKEYS: readonly {
  readonly id: string
  readonly name: string
  readonly does: string
  readonly cost: string
  readonly covered?: boolean
}[] = [
  { id: 'words', name: 'Your words', does: 'Steer what markets expect.', cost: 'Broken words cost credibility.' },
  { id: 'balance', name: 'Balance sheet', does: 'Buy bonds, or let them go.', cost: 'Buying lifts asset prices.' },
  { id: 'crisis', name: 'Crisis tools', does: 'Lend when markets freeze.', cost: 'Used in calm, they alarm.', covered: true },
]

/** Which generic key a live offer stands in for (QUESTIONS #60). */
const FAMILY: Readonly<Record<OfferId, string>> = {
  lend: 'crisis',
  swap: 'crisis',
  'close-window': 'crisis',
  protect: 'crisis',
  buy: 'balance',
  guide: 'words',
  explain: 'words',
}

/**
 * What the cockpit's keys add to the package (QUESTIONS #60): the armed
 * tools, the decisive choice, and the tutor's tools the player un-armed, so
 * "Do it" and the commit key carry the same thing.
 */
export interface CockpitExtras {
  readonly actions: readonly PolicyAction[]
  readonly drop: readonly InstrumentId[]
  readonly communication: CommunicationChoice | null
  /** One word for the sheet's lid. */
  readonly count: number
  /** The instruments a key or the fork offers at this meeting. */
  readonly offered: readonly InstrumentId[]
  /**
   * A "Your call" fork on screen with no answer chosen (QUESTIONS #66): "Do
   * it" then takes the player to it instead of committing the meeting past
   * it (tester round 7: "Do it committed the meeting, crisis cards never
   * asked").
   */
  readonly forkOpen?: boolean
}

const NO_ACTIONS: readonly PolicyAction[] = []

export const NO_EXTRAS: CockpitExtras = { actions: [], drop: [], communication: null, count: 0, offered: [] }

/** The crisis tools and the promise: what a key can carry. */
const KEYED: ReadonlySet<InstrumentId> = new Set<InstrumentId>([
  'discount_window',
  'swap_lines',
  'asset_purchases',
  'targeted_refinancing',
  'transmission_protection',
  'forward_guidance',
  // No key ever shows the runoff, so "Do it" never moves it: the round-5
  // novice was told "Balance sheet runoff set 6 meetings ago" having never
  // opened More tools (#62).
  'balance_sheet_runoff',
])

/**
 * "Do it" on easy: the tutor's package, but only the tools the screen shows.
 * A tool the tutor would move without a key on screen is left where it
 * stands, so "Do it" never undoes, unseen, a tool the player chose (QUESTIONS
 * #60): the tutor's own tool moves reach the player as armed keys or not at
 * all.
 */
export function followWithKeys(follow: PolicyPackage, extras: CockpitExtras): PolicyPackage {
  const shown = new Set(extras.offered)
  const visible: PolicyPackage = {
    ...follow,
    actions: follow.actions.filter((action) => !KEYED.has(action.instrument) || shown.has(action.instrument)),
  }
  return withExtras(visible, extras)
}

/** A package with the cockpit's extras folded in: theirs win on a shared instrument. */
export function withExtras(pkg: PolicyPackage, extras: CockpitExtras): PolicyPackage {
  const replaced = new Set<InstrumentId>([...extras.drop, ...extras.actions.map((action) => action.instrument)])
  return {
    ...pkg,
    actions: [...pkg.actions.filter((action) => !replaced.has(action.instrument)), ...extras.actions],
    communication: extras.communication ?? pkg.communication,
  }
}

export function QuickMeeting({
  session,
  onConfirm,
  onOpenRoom,
  shock = null,
  counterfactual = null,
  initialMove = 0,
  armed = [],
  armedLabel = null,
  carried = NO_ACTIONS,
  onExtras,
  preset = null,
}: {
  /**
   * A move set on the dial from the order line, previewed rather than
   * committed (QUESTIONS #70): the forecast bends to it and the commit key
   * still decides. `token` changes at each press.
   */
  readonly preset?: { readonly move: number; readonly token: number } | null
  /** The tutor's own tools (easy): their keys start armed. */
  readonly carried?: readonly PolicyAction[]
  /** Tells the order line what the keys add, so "Do it" carries it too. */
  readonly onExtras?: (extras: CockpitExtras) => void
  /** Where the knob starts, in bp: the tutor's move on easy, else a hold. */
  readonly initialMove?: number
  readonly session: RunSession
  /** What the policy has delivered so far, for the recap strip. */
  readonly counterfactual?: CounterfactualLine | null
  readonly onConfirm: (pkg: PolicyPackage) => MeetingResult
  /** Promotes this meeting to the full apparatus, for this meeting only. */
  readonly onOpenRoom: (move: number) => void
  /** Title of a crisis that landed in the interval, if one did. */
  readonly shock?: string | null
  /**
   * A remedy the player armed from the order line (a liquidity tool, the
   * rate held): it rides on the package this key commits, rather than
   * committing the meeting on its own.
   */
  readonly armed?: readonly PolicyAction[]
  readonly armedLabel?: string | null
}) {
  const [move, setMove] = useState(initialMove)
  useEffect(() => {
    if (preset !== null) setMove(preset.move)
  }, [preset])
  const [touched, setTouched] = useState(hasUsedTheDial)
  const [rejected, setRejected] = useState<string | null>(null)
  const [callCentre, setCallCentre] = useState<number | null>(null)
  const [callBand, setCallBand] = useState<CallBand>('even')
  const [sheet, setSheet] = useState(false)
  const [press, setPress] = useState<{ readonly question: PressQuestion; readonly pkg: PolicyPackage } | null>(null)
  // The keys the player has armed or un-armed, by offer; the rest follow the tutor.
  const [keyed, setKeyed] = useState<Partial<Record<OfferId, boolean>>>({})
  const [forkChoice, setForkChoice] = useState<ForkOptionId | null>(null)
  // Standing tools the player switches off at this meeting (QUESTIONS #73).
  const [offTools, setOffTools] = useState<readonly InstrumentId[]>([])
  const pressRef = useRef<HTMLElement>(null)
  useEffect(() => {
    if (press !== null) pressRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
  }, [press])
  const reduced = useReducedMotion()
  const wide = useWide()

  const { config } = session.state
  const instrument = getInstrument('policy_rate')
  const range = useMemo(
    () =>
      instrument === undefined
        ? { min: -150, max: 150, increment: 25 }
        : getInstrumentRange(instrument, config.difficulty, instrumentRangesFor(config)),
    [instrument, config],
  )

  const currentRate = session.state.stance.targetRate
  // The deepest cut the floor allows from here: the knob stops there, and so
  // does the projection's scale (a package below the floor projects nothing).
  const floorBp = Math.floor(((currentRate - POLICY_RATE_FLOOR[config.institution]) * 100) / range.increment) * range.increment
  const minBp = Math.min(0, Math.max(range.min, -floorBp))
  const resulting = currentRate + move / 100
  const shake = useShake(shock)

  /* What has arrived: an element not yet introduced is simply not drawn. */
  const has = (element: OpeningElement): boolean => hasArrived(element, config, session.state.meetingIndex)

  const priced = pricedMoveBp(session)
  const stake = surpriseStake(session, move)
  const label = rateInstrumentLabel(config) ?? instrument?.label[config.institution] ?? 'Policy rate'

  // What was published, never the true economy — see `explain/published.ts`.
  const seen = publishedView(session.state, session.observation)
  const inflation = explainInflation(seen, config)
  const shocks = liveShocks(session.state)
  const dispatches = readDispatches(session, { compact: true })
  const fullBoard = readMandate(seen, config)
  const readings = has('employment') ? fullBoard.readings : fullBoard.readings.filter((reading) => reading.id === 'inflation')
  const consequence = readConsequence(session, move)

  /* ── The tools that matter now, and the decisive fork (QUESTIONS #60). ── */
  const fork = useMemo(() => decisiveFork(session, move), [session, move])
  const offers = useMemo(() => (fork === null ? toolOffers(session, move, carried) : []), [fork, session, move, carried])
  const isArmed = (offer: ToolOffer): boolean =>
    keyed[offer.id] ??
    offer.actions.every((action) => carried.some((entry) => entry.instrument === action.instrument && Math.abs(entry.magnitude - action.magnitude) < 1e-9))
  const chosenOption = fork?.options.find((option) => option.id === forkChoice) ?? null
  const armedOffers = offers.filter(isArmed)
  const standingOn = standingList(session)
  const chosenActions = [...armedOffers.flatMap((offer) => offer.actions), ...(chosenOption?.actions ?? [])]
  const switchedOff = offTools.filter((instrument) => standingOn.some((tool) => tool.instrument === instrument) && !chosenActions.some((action) => action.instrument === instrument))
  const extras: CockpitExtras = {
    actions: [...chosenActions, ...switchedOff.map((instrument) => ({ instrument, magnitude: 0 }))],
    drop: offers
      .filter((offer) => !isArmed(offer))
      .flatMap((offer) => offer.actions.map((action) => action.instrument))
      .filter((instrument) => carried.some((entry) => entry.instrument === instrument)),
    communication: armedOffers.find((offer) => offer.communication !== null)?.communication ?? null,
    count: armedOffers.length + (chosenOption === null ? 0 : 1) + switchedOff.length,
    offered: [...offers.flatMap((offer) => offer.actions), ...(fork?.options.flatMap((option) => option.actions) ?? []), ...switchedOff.map((instrument) => ({ instrument }))].map((action) => action.instrument),
    forkOpen: fork !== null && chosenOption === null,
  }
  const extrasKey = JSON.stringify(extras)
  useEffect(() => {
    onExtras?.(JSON.parse(extrasKey) as CockpitExtras)
  }, [extrasKey, onExtras])
  const live = new Set(offers.map((offer) => FAMILY[offer.id]))

  const before = session.previousObservation === null ? null : publishedView(session.state, session.previousObservation)
  const previous: Partial<Record<ReadingId, number>> =
    before === null ? {} : { inflation: before.inflationCore, unemployment: before.unemployment, growth: before.realGrowth }

  /* ── The projection: two years, with you and if you hold (#65). ── */
  const figures = projectsInFigures(session) && has('tradeoff')
  const now = useMemo(() => ({ inflation: seen.inflationCore, jobs: seen.unemployment }), [seen.inflationCore, seen.unemployment])
  // The whole package, tools and promise included (QUESTIONS #77): "Lend
  // freely · chosen" and "Buy bonds · chosen" left the two-year figures
  // exactly where they were, though the card said "inflation higher in two
  // years", because the forecast read the rate alone.
  const chosenPackage = useMemo(
    () => withExtras(ratePackage(move, armed.filter((action) => action.instrument !== 'policy_rate')), JSON.parse(extrasKey) as CockpitExtras),
    [move, armed, extrasKey],
  )
  const projection = useMemo(
    () => (figures ? projectionOf(session, chosenPackage, now) : null),
    [figures, session, chosenPackage, now],
  )
  // Where figures are withheld (hard, and every historical chair), the move's
  // own effect against holding still is not (QUESTIONS #68): the path's levels
  // read the true economy, the gap between the two arms is what the lever
  // does — the confirmation screen already prints it at every difficulty. The
  // phone showed "A gesture, not a policy" at −25 and at −50 alike.
  const effect = useMemo(
    () => (!figures && has('tradeoff') ? projectionOf(session, chosenPackage, now) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [figures, session, chosenPackage, now],
  )
  // What moved the hold figure since the last meeting (QUESTIONS #66).
  const shiftLine = useMemo(() => (figures ? holdShiftLine(session) : null), [figures, session])
  const scales = useMemo(() => {
    if (!figures) return null
    // A point either way, not the largest move allowed: scaled to ±500 bp the
    // projection drew 7.8 % barely off the target line and its usual miss
    // vanished behind the dots (tester round 7). A bigger move pins its dots to
    // the lane's edge, which `Lane` already clamps to.
    const ends = [Math.max(minBp, -100), 0, Math.min(range.max, 100)].map((bp) => projectionOf(session, ratePackage(bp), now))
    if (ends.some((p) => p === null)) return null
    const zoneOf = (id: ReadingId) => fullBoard.readings.find((r) => r.id === id)?.zone ?? { low: 0, high: 0 }
    const iz = zoneOf('inflation')
    const uz = zoneOf('unemployment')
    return {
      inflation: scaleOf(ends.flatMap((p) => [p!.inflation.withYou, p!.inflation.without, p!.inflation.withYou.map((v, i) => v + (p!.inflation.band[i] ?? 0)), p!.inflation.withYou.map((v, i) => v - (p!.inflation.band[i] ?? 0))]), iz.low, iz.high ?? iz.low),
      jobs: scaleOf(ends.flatMap((p) => [p!.jobs.withYou, p!.jobs.without, p!.jobs.withYou.map((v, i) => v + (p!.jobs.band[i] ?? 0)), p!.jobs.withYou.map((v, i) => v - (p!.jobs.band[i] ?? 0))]), uz.low, uz.high ?? uz.low),
    }
    // The scale is fixed for the meeting so nothing jumps while the knob turns.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [figures, session, minBp, range.max, now])

  /* ── Reserves. ── */
  const vote = likelyVote(session, move)
  // The last published figure when this meeting has none: the gauges came and went between meetings (tester round 6, #65).
  const credibility = session.observation.indicators.credibility_index?.value ?? session.previousObservation?.indicators.credibility_index?.value ?? null
  // The energy shock explained in public, standing (QUESTIONS #77).
  const explained = (session.state.lookThrough ?? null) !== null
  const trust = session.observation.indicators.public_approval?.value ?? session.previousObservation?.indicators.public_approval?.value ?? null
  const credibilityBefore = session.previousObservation?.indicators.credibility_index?.value ?? null
  // Every ending that can end this mandate, with its distance (QUESTIONS #70).
  const endings = endingGauges(session.state, session.outcome)
  // What ends a mandate, before it ends it (#62): the hearing's bar against
  // credibility, the pressure that raises it, and the Council's strain.
  const hearing = hearingOutlook(session.state)
  const council = councilStrain(session.state)
  const voters = vote.inFavour + vote.against

  const submit = (pkg: PolicyPackage) => {
    setPress(null)
    const result = onConfirm(pkg)
    if (!result.ok) setRejected(result.validation.rejections[0]?.message ?? 'The desk refused that package.')
  }

  const turn = (basisPoints: number) => {
    setMove(basisPoints)
    setPress(null)
    rememberTheDial()
    setTouched(true)
    setRejected(null)
  }

  const confirm = () => {
    const pkg: PolicyPackage = {
      ...withExtras(ratePackage(move, armed.filter((action) => action.instrument !== 'policy_rate')), extras),
      call: callCentre === null ? null : { centre: callCentre, band: callBand },
    }
    const question = pledgeQuestion(session) ?? pressQuestion(session, move)
    if (question === null) submit(pkg)
    else setPress({ question, pkg })
  }

  const moveText = move === 0 ? 'Hold' : fmt(move, { decimals: 0, sign: true })
  // What the commit key carries besides the rate (QUESTIONS #68): with bond
  // buying armed it said "Hold", and the interval "You held the rate."
  const commitTools = [
    ...new Set(
      withExtras(ratePackage(move, armed.filter((action) => action.instrument !== 'policy_rate')), extras).actions.flatMap(
        (action) => toolMoveWords(session, action) ?? [],
      ),
    ),
    // A statement with no instrument behind it still goes with the key (QUESTIONS #77).
    ...(extras.communication?.emphasis === 'energy' ? ['energy explained'] : []),
  ]
  const commitLabel =
    commitTools.length === 0
      ? move === 0 ? 'Hold' : 'Take it'
      : // Named up to two (QUESTIONS #73): "Take it + two tools" after one
        // key that moves two instruments read as a miscount.
        `${move === 0 ? 'Hold' : 'Take it'} + ${commitTools.length <= 2 ? commitTools.join(' + ') : `${counted(commitTools.length, 'tool', 'tools')}`}`
  const zoneOf = (id: ReadingId) => {
    const z = fullBoard.readings.find((r) => r.id === id)?.zone ?? { low: 0, high: 0 }
    return { low: z.low, high: z.high ?? z.low }
  }
  const deskFrom = arrivalOf('desk', config) + 1
  // When your path is the hold's all the way (a hold), say so once for
  // the whole plate: dots sitting in their rings read as "no policy" otherwise.
  const sameAsNothing = projection !== null && samePath(projection.inflation) && (!has('employment') || samePath(projection.jobs))
  // The yellow tick sits at the exact priced move, between the knob's 25 bp
  // steps if need be: rounded to a step it read +75 beside "markets expect
  // +65 bp" (judges, winter 2026). The knob itself still turns in steps.
  const expected = priced !== null && has('wager') ? priced : null

  return (
    <motion.section
      aria-label="This meeting"
      data-tempo="quick"
      // Still opening: tools measure the steady surface after this is gone.
      data-opening={has('desk') ? undefined : ''}
      style={shake === false ? undefined : shake}
      className="bg-page"
    >
      {session.state.meetingIndex > 0 && <Recap session={session} counterfactual={counterfactual} />}

      <div className="ck">
        {/* The left column on a wide screen: the situation, then the detail. */}
        <div className="ck-col ck-col--a">
        {/* ── 1. The situation ── */}
        <div className="ck-sit" aria-label="The situation" role="group">
          <div className="ck-vitals" style={{ ['--vitals' as string]: readings.length }}>
            {readings.map((reading) => (
              <VitalPlate key={reading.id} reading={reading} before={previous[reading.id]} />
            ))}
          </div>
          <EnergyLine seen={seen} />
        </div>

        {/* The detail: what is happening, by topic. Under the tools on a phone. */}
        <div className="ck-detail">
          <AnchorLine session={session} counterfactual={counterfactual} />
          {has('shocks') && (shocks.length > 0 || dispatches.length > 0 || shock !== null) && (
            <section className="in-plate overflow-hidden" aria-label="What is happening">
              {shock !== null && (
                <div className="ck-news">
                  <h3 className="ck-news-line">{shock}</h3>
                </div>
              )}
              {shocks.length > 0 && (
                <FoldedPanel id="live-shocks" title="Live shocks" state={`${counted(shocks.length, 'shock', 'shocks')} running`}>
                  <ShockPanel shocks={shocks} compact bare />
                </FoldedPanel>
              )}
              {dispatches.length > 0 && (
                <FoldedPanel
                  id="dispatches"
                  title="Dispatches"
                  state={dispatches.some((d) => d.kind === 'guide') ? 'a lesson' : counted(dispatches.length, 'item', 'items')}
                  defaultOpen={dispatches.some((d) => OPENING_LESSONS.has(d.id))}
                >
                  <ul>
                    {dispatches.map((dispatch) => (
                      <li key={dispatch.id} className="border-b border-edge py-1.5 last:border-b-0">
                        <span className="font-display text-xs font-bold text-ink">{dispatch.tag}</span>
                        <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{dispatch.text}</p>
                      </li>
                    ))}
                  </ul>
                </FoldedPanel>
              )}
            </section>
          )}
          <div className="in-plate overflow-hidden">
            <TopicTabs
              observation={session.observation}
              last={session.previousObservation}
              extra={
                getDifficulty(config.difficulty).showsShockEvidence
                  ? {
                      prices: (
                        <div className="mb-1.5">
                          <span className="in-label">Pushing inflation</span>
                          <div className="mt-1">
                            <CauseBar explanation={inflation} compact legend="folded" />
                          </div>
                        </div>
                      ),
                    }
                  : undefined
              }
            />
          </div>
        </div>
        </div>

        {/* The middle column on a wide screen: the projection, then the reserves. */}
        <div className="ck-col ck-col--b">
        {/* ── 2. The projection ── */}
        {has('tradeoff') && (
          <section className="in-plate in-plate--screws ck-proj" aria-label={`${HORIZON_TITLE}, with you and if you hold`} data-tradeoff="">
            <div className="ck-proj-head">
              <h2 className="ck-proj-title">{HORIZON_TITLE}</h2>
              {projection !== null && (sameAsNothing ? <SameLegend /> : <LaneLegend />)}
            </div>
            {projection !== null && scales !== null ? (
              <>
                <div className="ck-lanes">
                  <LaneRow kind="infl" name="Inflation without energy" path={projection.inflation} scale={scales.inflation} zone={zoneOf('inflation')} />
                  {shiftLine !== null && (
                    <p className="px-2 text-xs text-ink-soft" data-hold-shift="">
                      {shiftLine}
                    </p>
                  )}
                  {has('employment') && (
                    <LaneRow kind="jobs" name="Unemployment" path={projection.jobs} scale={scales.jobs} zone={zoneOf('unemployment')} />
                  )}
                </div>
                <div className="ck-axis" aria-hidden="true" data-chart-scale="">
                  <div>
                    <span>now</span>
                    {Array.from({ length: YEARS }, (_, i) => (
                      <span key={i}>{i + 1} {i === 0 ? 'yr' : 'yrs'}</span>
                    ))}
                  </div>
                  <span />
                </div>
              </>
            ) : effect !== null ? (
              <div className="grid gap-1 px-2 pb-1" data-move-effect="">
                {/* At a hold there is nothing to set against holding; say
                    what this difficulty hides rather than print "= if you
                    hold" twice (QUESTIONS #70, tester round 9). */}
                {move === 0 ? (
                  <p className="text-xs text-ink-soft" data-effect-hidden="">This difficulty hides where the economy lands. Turn the dial to see a move against holding.</p>
                ) : (
                  <>
                    <EffectRow name="Inflation without energy" path={effect.inflation} zone={zoneOf('inflation')} />
                    {has('employment') && <EffectRow name="Unemployment" path={effect.jobs} zone={zoneOf('unemployment')} />}
                  </>
                )}
              </div>
            ) : (
              <div className="grid gap-2 px-2 pb-1 sm:grid-cols-2">
                <div>
                  <span className="in-label text-good">What it buys</span>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink">{consequence.gain}</p>
                </div>
                <div>
                  <span className="in-label text-bad">What it costs</span>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink">{consequence.risk}</p>
                </div>
              </div>
            )}
          </section>
        )}

        {/* ── 3. Your reserves ── */}
        {has('tradeoff') && (
          <section className="in-plate in-plate--deck in-plate--screws ck-res" aria-label="Your reserves" data-reserves="">
            <h2 className="ck-res-title">Your reserves</h2>
            {credibility !== null && (
              <Meter
                name="Credibility"
                value={credibility}
                risk={vote.credibilityCost}
                // Amber under "at risk", never green (tester round 9), and the
                // word says which way it moved since the last meeting: "fair"
                // stood through "Credibility +6" all game (QUESTIONS #70).
                colour={vote.credibilityCost > 0 ? 'var(--color-led-watch)' : reserveColour(credibility)}
                read={<Reading figure={String(Math.round(credibility - vote.credibilityCost))} word={vote.credibilityCost > 0 ? 'at risk' : `${reserveWord(credibility)}${movedWord(credibility, credibilityBefore)}${movedWord(credibility, credibilityBefore) === ', falling' ? credibilityWhy(seen, latestPublished(session.observation, 'expectations_anchor'), latestPublished(session.observation, 'bank_stress_proxy'), config, explained) : ''}`} />}
              />
            )}
            {voters > 0 && (
              <details className="ck-committee" open={wide} data-committee="">
                <summary>
                  <Meter
                    name="Committee"
                    value={vote.inFavour}
                    of={voters}
                    segments={voters}
                    colour={vote.inFavour > vote.against ? 'var(--color-led-good)' : 'var(--color-led-bad)'}
                    read={<Reading figure={`${vote.inFavour} of ${voters}`} word={committeeWord(vote)} />}
                  />
                </summary>
                <ul className="ck-ballots" aria-label="How each wing would vote on this move">
                  {vote.ballots.map((ballot) => (
                    <li key={ballot.voice} className={ballot.dissents ? 'is-against' : ''}>
                      <span>{ballot.voice}</span>
                      <span className="tabular-nums">
                        wants {ballot.preferred === 0 ? 'a hold' : `${fmt(ballot.preferred, { decimals: 0, sign: true })} bp`} · {ballotWord(ballot, move)}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {trust !== null && (
              <Meter name="Public trust" value={trust} colour={reserveColour(trust)} read={<Reading figure={String(Math.round(trust))} word={trustWord(trust, seen, config, explained)} />} />
            )}
            {hearing !== null && credibility !== null && (() => {
              // Words that warn before the last meeting (#65): "clears
              // narrowly", "on the edge", and "Hearing soon" eight meetings
              // out, rather than "clears the bar" until the flip.
              const said = hearingWord(credibility, hearing.bar)
              return (
                <Meter
                  name={hearingName(hearing.meetingsLeft)}
                  value={credibility}
                  colour={said.state === 'good' ? 'var(--color-led-good)' : said.state === 'watch' ? 'var(--color-led-watch)' : 'var(--color-led-bad)'}
                  // The bar in the word (QUESTIONS #73): on a phone the figure
                  // column is hidden, so "Hearing soon · below the bar" never
                  // said which bar (tester round 10). Once the hearing is
                  // near, the word carries both figures and the column none.
                  read={
                    hearing.meetingsLeft <= 8
                      ? <Reading figure="" word={`${said.word}: credibility ${Math.round(credibility)} · bar ${Math.round(hearing.bar)}`} />
                      : <Reading figure={`${Math.round(credibility)} vs ${Math.round(hearing.bar)}`} word={said.word} />
                  }
                />
              )
            })()}
            {hearing !== null && (
              <details className="ck-committee" data-pressure="">
                <summary>
                  <Meter
                    name="Political pressure"
                    value={hearing.pressure}
                    colour={hearing.pressure < 30 ? 'var(--color-led-good)' : hearing.pressure < 70 ? 'var(--color-led-watch)' : 'var(--color-led-bad)'}
                    // The word is what drives it once it counts (#65): a bare
                    // "rising" for twenty-five meetings named no cause.
                    read={<Reading figure={String(Math.round(hearing.pressure))} word={hearing.pressure >= 30 && hearing.driver !== null ? `${pressureWord(hearing.pressure)}: ${hearing.driver.word}` : pressureWord(hearing.pressure)} />}
                  />
                </summary>
                <p className="ck-pressure-why" data-pressure-why="">
                  {hearing.driver === null ? 'Nothing much is raising it.' : `Raised most by ${hearing.driver.word}. Eases with: ${hearing.driver.eases.charAt(0).toLowerCase()}${hearing.driver.eases.slice(1)}`} It raises the credibility the hearing asks for.
                </p>
              </details>
            )}
            {council !== null && council.held > 0 && (
              <Meter
                // Not "against you" (QUESTIONS #68): beside "Committee: all
                // with you" it read as a contradiction (tester round 8). It
                // counts earlier meetings the Council's camps opposed.
                name="Council strain"
                value={council.held}
                of={council.toFail}
                segments={council.toFail}
                colour="var(--color-led-bad)"
                // Its cause, named (QUESTIONS #70): the wing that refused
                // the last decision and what it wanted.
                read={<Reading figure={`${council.held} of ${council.toFail}`} word={`${countInWords(council.held)} running · ${countInWords(council.toFail)} ends it${strainCause(session)}`} />}
              />
            )}
            {endings.length > 0 && (() => {
              // What could end the mandate, with its distance (QUESTIONS #70):
              // the closest ending as a bar and a word; each ending's
              // reading against its line one tap down.
              const closest = endings[0]!
              const tone = closest.state === 'failing' ? 'var(--color-led-bad)' : closest.state === 'watch' || closest.closeness >= 0.6 ? 'var(--color-led-watch)' : 'var(--color-led-good)'
              return (
                <details className="ck-committee" data-endings="">
                  <summary>
                    <Meter
                      name="Nearest ending"
                      value={Math.min(1, closest.closeness) * 100}
                      colour={tone}
                      read={<Reading figure={`${Math.round(Math.min(1, closest.closeness) * 100)} %`} word={`${ENDING_SHORT[closest.id] ?? closest.label.toLowerCase()}: ${endingWord(closest)}`} />}
                    />
                  </summary>
                  <ul className="ck-ballots" aria-label="What could end the mandate, each against its line">
                    {endings.map((gauge) => (
                      <li key={gauge.id} className={gauge.state === 'clear' ? '' : 'is-against'} data-ending={gauge.id}>
                        <span>{gauge.label}</span>
                        <span className="tabular-nums">
                          {gauge.parts
                            .map((part) => `${part.name} ${part.value.toFixed(part.decimals)}${part.unit === '%' || part.unit === '' ? part.unit : ` ${part.unit}`}, ends ${part.direction === 'high' ? 'above' : 'below'} ${part.line.toFixed(part.decimals)}`)
                            .join(gauge.parts.length > 1 && (gauge.id === 'inflation_spiral') ? ' or ' : ' and ')}
                          {' · '}
                          {endingWord(gauge)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              )
            })()}
          </section>
        )}
        </div>

        {/* ── 4. Your tools ── */}
        <section className="in-plate in-plate--deck ck-tools" aria-label="Your tools">
          <button
            type="button"
            className="in-sheet-handle ck-sheet-only"
            aria-expanded={sheet}
            aria-controls="ck-sheet"
            onClick={() => setSheet((open) => !open)}
          >
            {sheet ? 'Fewer tools' : 'More tools'}{' '}
            {/* What is armed now, else what still stands from before (#65):
                "rate only" beside a swap-lines key on screen, and over a
                window left open since a fork (tester round 6). */}
            <b>
              {/* Both counts, never one for the other (QUESTIONS #73): "one
                  armed" hid the window and swap lines on since a fork. */}
              {[
                armedLabel !== null || extras.count > 0 ? `${counted((armedLabel !== null ? 1 : 0) + extras.count, 'armed', 'armed').replace(/ armed$/, '')} armed` : null,
                standingOn.length - switchedOff.length > 0 ? `${counted(standingOn.length - switchedOff.length, 'on', 'on').replace(/ on$/, '')} on` : null,
              ].filter((part) => part !== null).join(' · ') || 'none on'}
            </b>
          </button>

          <div className="ck-rate" data-guide="rate">
            <Knob
              value={move}
              min={minBp}
              max={range.max}
              step={range.increment}
              onChange={turn}
              label={label}
              valueText={move === 0 ? 'hold' : `${move > 0 ? 'up' : 'down'} ${Math.abs(move)} basis points`}
              marks={expected !== null ? [{ at: Math.max(minBp, Math.min(range.max, expected)), label: 'priced' }] : []}
            />
            <div className="ck-rate-read">
              <span className="ck-rate-name">{label}</span>
              <span>
                <span className="in-num ck-rate-big">
                  <Roll text={moveText} />
                </span>
                {move !== 0 && <span className="ck-rate-unit">bp</span>}
              </span>
              <span className="ck-rate-after tabular-nums">
                {move === 0 ? `stays at ${resulting.toFixed(2)} %` : `${currentRate.toFixed(2)} → ${resulting.toFixed(2)} %`}
              </span>
              {minBp === 0 && move === 0 && (
                // Said, not only drawn (QUESTIONS #68): at 0.00 % the "−" key
                // looked live (tester round 8).
                <span className="ck-rate-expect" data-at-floor="">the rate is at its floor</span>
              )}
              {expected !== null && (
                // The reference for "surprise": the yellow tick on the knob.
                <span className="ck-rate-expect" data-expected={expected}>
                  <span className="ck-expect-tick" aria-hidden="true" />
                  markets expect <b className="tabular-nums">{priced === 0 ? 'a hold' : `${fmt(priced ?? 0, { decimals: 0, sign: true })} bp`}</b>
                  {/* Said when they price more than one meeting can move (#65):
                      four presses of + stayed at +75 with no word beside
                      "markets expect +150 bp" (tester round 6). */}
                  {priced !== null && (priced > range.max || (priced < minBp && minBp < 0)) && <span> · more than a meeting can move</span>}
                  {/* The surprise in words on a phone (QUESTIONS #77): the
                      desktop's "Surprising markets 65 bp below them" sits in a
                      fold the phone never shows, so every hold was "a decision
                      they had not priced" with nothing on the knob saying so. */}
                  {priced !== null && Math.abs(move - priced) >= 25 && !(priced > range.max || (priced < minBp && minBp < 0)) && <span data-surprise=""> · {move > priced ? 'more' : 'less'}: a surprise</span>}
                </span>
              )}
              <span className="ck-steppers">
                <button type="button" className="in-key" disabled={move <= minBp} aria-label={move <= minBp ? 'The largest cut allowed at a meeting' : `Lower by ${range.increment} basis points`} onClick={() => turn(Math.max(minBp, move - range.increment))}>
                  −
                </button>
                <button type="button" className="in-key" disabled={move >= range.max} aria-label={move >= range.max ? 'The largest rise allowed at a meeting' : `Raise by ${range.increment} basis points`} onClick={() => turn(Math.min(range.max, move + range.increment))}>
                  +
                </button>
              </span>
            </div>
          </div>
          {!touched && !has('desk') && <p className="in-caption text-on-deck-soft">Turn the knob, or press − and +.</p>}

          <StandingTools
            tools={standingOn.filter((tool) => !chosenActions.some((action) => action.instrument === tool.instrument))}
            off={switchedOff}
            onToggle={(instrument) => setOffTools((now) => (now.includes(instrument) ? now.filter((id) => id !== instrument) : [...now, instrument]))}
          />
          {fork !== null ? (
            <ForkKeys fork={fork} choice={forkChoice} standing={standingOn.map((tool) => tool.name)} onChoose={(id) => setForkChoice((now) => (now === id ? null : id))} />
          ) : (
            offers.length > 0 && (
              <OfferKeys offers={offers} isArmed={isArmed} onToggle={(offer) => setKeyed((now) => ({ ...now, [offer.id]: !isArmed(offer) }))} />
            )
          )}

          <div id="ck-sheet" className="ck-sheet grid gap-3" data-open={sheet}>
            {/* On a phone the second key waits in the sheet: one key beside the
                knob keeps the screen inside its thirteen figures (QUESTIONS #60). */}
            {fork === null && offers.length > 1 && (
              <div className="ck-sheet-only">
                <OfferKeys offers={offers.slice(1)} isArmed={isArmed} onToggle={(offer) => setKeyed((now) => ({ ...now, [offer.id]: !isArmed(offer) }))} />
              </div>
            )}
            <div className="ck-toolkeys">
              {TOOLKEYS.filter((tool) => !live.has(tool.id)).map((tool) => {
                const ready = has('desk') && has('advisers')
                return (
                  <button
                    key={tool.id}
                    type="button"
                    className="ck-toolkey"
                    disabled={!ready}
                    data-toolkey={tool.id}
                    onClick={() => onOpenRoom(move)}
                    aria-label={`${tool.name}: ${ready ? 'set it at the desk' : `from meeting ${deskFrom}`}`}
                  >
                    {tool.covered === true && <span className="in-cover" data-off={!ready} aria-hidden="true" />}
                    <span className="ck-toolkey-name">{tool.name}</span>
                    <span className="ck-toolkey-does">{tool.does}</span>
                    <span className="ck-toolkey-cost">{ready ? tool.cost : `From meeting ${deskFrom}.`}</span>
                  </button>
                )
              })}
            </div>

            {has('wager') && (
              <div className="ck-deckfolds">
                <FoldedPanel
                  id="the-book"
                  title="Surprising markets"
                  state={priced === null ? 'nothing priced' : stake.beyondPriced ? `${Math.abs(Math.round(move - priced))} bp ${move > priced ? 'above' : 'below'} them` : 'as expected'}
                >
                  <Row label="Priced">
                    {priced === null ? <span className="text-ink-faint">—</span> : <RollingNumber value={priced} decimals={0} suffix=" bp" />}
                  </Row>
                  <Row label="Surprise">
                    {priced === null ? <span className="text-ink-faint">—</span> : <RollingNumber value={Math.abs(stake.surprise) * 100} decimals={0} suffix=" bp" />}
                  </Row>
                  <Row label="Returns">
                    {stake.beyondPriced ? (
                      <span className="font-semibold text-good">
                        <RollingNumber value={stake.reach} prefix="+" suffix=" reach" />
                      </span>
                    ) : (
                      <span className="text-ink-faint">nothing bought</span>
                    )}
                  </Row>
                  <Row label="Stake">
                    {stake.beyondPriced ? (
                      <span className="font-semibold text-bad">
                        <RollingNumber value={stake.trust} decimals={1} suffix=" trust" />
                      </span>
                    ) : (
                      <span className="text-ink-faint">nothing at risk</span>
                    )}
                  </Row>
                </FoldedPanel>
                <FoldedPanel
                  id="your-call"
                  // "Your forecast", not "Your call" (QUESTIONS #70): beside a
                  // crisis's "Your call: …" fork, "Your call · none standing"
                  // read as no tool standing while lending ran (tester round 9).
                  title="Your forecast"
                  // The dated promise from a press conference is a standing
                  // commitment too (round-2 tester: "none standing" while one
                  // was open).
                  state={session.state.call !== null ? 'one standing' : session.state.pledge != null ? 'a promise open' : 'none standing'}
                >
                  <CallPanel
                    session={session}
                    centre={callCentre}
                    band={callBand}
                    onChange={(centre, band) => {
                      setCallCentre(centre)
                      setCallBand(band)
                    }}
                  />
                </FoldedPanel>
              </div>
            )}
          </div>

          {armedLabel !== null && (
            <span className="in-label rounded-sm bg-accent px-2 py-1 text-on-accent" data-armed="">
              Armed: {armedLabel}
            </span>
          )}

          {rejected !== null && (
            <p role="alert" className="rounded-sm bg-bad-surface px-2 py-1 text-xs text-bad">
              {rejected}
            </p>
          )}

          {press !== null && (
            <PressConference
              ref={pressRef}
              question={press.question}
              // A promise armed from a key keeps its commitment: the answer sets the tone.
              onAnswer={(answer) =>
                submit({
                  ...press.pkg,
                  communication:
                    extras.communication === null || answer.communication === null
                      ? answer.communication
                      : { ...answer.communication, commitment: extras.communication.commitment },
                  pledge: answer.pledge ?? null,
                })
              }
            />
          )}

          {press === null ? (
            <div className="ck-commit">
              <motion.button
                type="button"
                onClick={confirm}
                data-confirm=""
                whileTap={reduced ? undefined : { y: 4 }}
                transition={SPRING}
                className="in-key in-key--you"
              >
                {commitLabel}
                <small>{voters > 0 && has('tradeoff') ? `Committee: ${committeeWord(vote)}` : move === 0 ? 'The rate stays' : 'Put it to the vote'}</small>
              </motion.button>
              {has('advisers') && (
                <button type="button" onClick={() => onOpenRoom(move)} data-open-room="" className="in-key">
                  Open the room
                </button>
              )}
            </div>
          ) : (
            <button type="button" data-press-back="" onClick={() => setPress(null)} className="in-key justify-self-start">
              Back to the knob
            </button>
          )}
        </section>
      </div>
    </motion.section>
  )
}

/** Crisis tools still standing from earlier meetings, named: the window, swap lines, bond buying, lending, protection. */
export function standingList(session: RunSession): readonly { readonly instrument: InstrumentId; readonly name: string; readonly since: number | null }[] {
  const s = session.state.stance
  const levels: readonly [InstrumentId, number][] = [
    ['discount_window', s.discountWindowLevel],
    ['swap_lines', s.swapLinesLevel],
    ['asset_purchases', s.assetPurchasePace],
    ['targeted_refinancing', s.targetedRefinancing],
    ['transmission_protection', s.transmissionProtection],
  ]
  return levels
    .filter(([, level]) => (level ?? 0) > 0)
    .map(([instrument]) => ({ instrument, name: toolName(instrument) ?? instrument, since: switchedOnAt(session, instrument) }))
}

/** The meeting (from 1) the tool was last switched on from zero, from the decision log; null if unknown. */
function switchedOnAt(session: RunSession, instrument: InstrumentId): number | null {
  const log = session.decisions
  let level = 0
  let since: number | null = null
  log.forEach((entry, i) => {
    const action = entry.package.actions.find((a) => a.instrument === instrument)
    if (action === undefined) return
    if (level <= 0 && action.magnitude > 0) since = i + 1
    level = action.magnitude
  })
  return since
}

/**
 * The tools on from before, named, each with its switch (QUESTIONS #73):
 * the discount window, swap lines and bond buying ran for thirty meetings
 * behind "More tools · one armed" and "The toolkit · untouched" (tester round
 * 10), and the only way to close them was the room. One line, words only: the
 * figure budget is untouched.
 */
function StandingTools({
  tools,
  off,
  onToggle,
}: {
  readonly tools: readonly { readonly instrument: InstrumentId; readonly name: string; readonly since: number | null }[]
  readonly off: readonly InstrumentId[]
  readonly onToggle: (instrument: InstrumentId) => void
}) {
  if (tools.length === 0) return null
  return (
    <div className="ck-standing" data-standing-tools="">
      <span className="ck-standing-title">Still on:</span>
      {tools.map((tool) => {
        const closing = off.includes(tool.instrument)
        return (
          <button
            key={tool.instrument}
            type="button"
            className="ck-standing-key"
            aria-pressed={closing}
            data-standing={tool.instrument}
            onClick={() => onToggle(tool.instrument)}
            aria-label={closing ? `${tool.name}: switched off at this meeting; press to keep it on` : `${tool.name}: on${tool.since === null ? '' : ` since meeting ${tool.since}`}; press to switch it off`}
          >
            {tool.name} · {closing ? 'switching off' : 'switch off'}
          </button>
        )
      })}
    </div>
  )
}

/** "a", "a and b", "a, b and c". */
function joinNames(names: readonly string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/** Your path and the hold's, printing the same at every step. */
function samePath(path: Path): boolean {
  return path.withYou.every((value, i) => fmt(value) === fmt(path.without[i] ?? value))
}

/** The legend when you hold: one glyph, your dot in its ring, for the whole path. */
function SameLegend() {
  return (
    <span className="ck-legend" data-same-path="">
      <span>
        <span className="ck-key-same" aria-hidden="true">
          <span className="in-key-you" />
        </span>
        with you = if you hold
      </span>
      <BandKey />
    </span>
  )
}

/** A reserve's colour follows its word: green segments under "critical" contradicted it (round 5). */
/** ", rising" or ", falling" when a reserve moved by two or more since the last meeting (QUESTIONS #70). */
export function movedWord(now: number, before: number | null): string {
  if (before === null || Math.abs(now - before) < 2) return ''
  return now > before ? ', rising' : ', falling'
}

/**
 * The Council strain's cause (QUESTIONS #70): the wing that refused the last
 * decision and what it wanted. "Council strain · one meeting running" named
 * none (tester round 9).
 */
export function strainCause(session: RunSession): string {
  const last = session.decisions.at(-1)
  const dissent = session.vote.ballots.find((ballot) => ballot.dissents)
  if (dissent === undefined || last === undefined) return ''
  const want = dissent.preferred === 0 ? 'a hold' : `${dissent.preferred > 0 ? '+' : '−'}${Math.abs(Math.round(dissent.preferred))} bp`
  return `: ${dissent.voice.toLowerCase()} wanted ${want}`
}

/** An ending's short name, for a phone column (QUESTIONS #70). */
const ENDING_SHORT: Partial<Record<string, string>> = {
  inflation_spiral: 'runaway prices',
  deflation_spiral: 'deflation',
  depression: 'depression',
  banking_crisis: 'bank crisis',
  fragmentation_crisis: 'spreads',
  currency_dysfunction: 'markets',
  // The end condition's own name (QUESTIONS #77): no government removes an ECB president.
  dismissed: 'forced out',
  gave_in: 'real rate',
}

/** The closest ending in one word: how near its line it is, or the meetings it has held past it. */
export function endingWord(gauge: EndingGauge): string {
  if (gauge.state === 'failing') return `${countInWords(gauge.meetingsHeld)} of ${countInWords(gauge.meetingsNeeded)} meetings`
  if (gauge.state === 'watch') return 'watch'
  return gauge.closeness >= 0.6 ? 'nearing' : 'far'
}

function reserveColour(value: number): string {
  return value >= 45 ? 'var(--color-led-good)' : value >= 25 ? 'var(--color-led-watch)' : 'var(--color-led-bad)'
}

/**
 * A wing's ballot against the move on the knob (QUESTIONS #68): "with you"
 * only when it wants this move; a wing within the committee's tolerance that
 * wants another one "goes along" — "+75 · with you" at +25 read as false.
 */
export function ballotWord(ballot: { readonly preferred: number; readonly dissents: boolean }, move: number): string {
  if (ballot.dissents) return 'against'
  return ballot.preferred === move ? 'with you' : 'goes along'
}

/**
 * Public trust in a word, with what is pulling it down once it is below
 * strong (QUESTIONS #68): the public's own terms, read off the published
 * figures — prices as people pay them (energy included), jobs, a high rate.
 * "fair: energy prices" says why it falls while the gauge reads core.
 */
export function trustWord(
  trust: number,
  seen: { readonly inflationHeadline: number; readonly inflationCore: number; readonly unemployment: number; readonly policyRate: number },
  config: RunSession['state']['config'],
  explained = false,
): string {
  const word = reserveWord(trust)
  if (trust >= 70) return word
  const pub = INSTITUTIONAL.publicTrust
  const terms = {
    prices: pub.inflation * Math.max(0, seen.inflationHeadline - inflationTargetFor(config)),
    jobs: pub.unemployment * Math.max(0, seen.unemployment - sustainableRateFor(config)),
    rate: pub.policyRate * Math.max(0, seen.policyRate - pub.policyRateTolerance),
  }
  const [cause, size] = (Object.entries(terms) as [keyof typeof terms, number][]).reduce((a, b) => (b[1] > a[1] ? b : a))
  if (size < 1) return word
  // Once the shock is explained (QUESTIONS #77) the word says so: the loss
  // left is the energy the public still feels.
  if (cause === 'prices') return `${word}: ${seen.inflationHeadline - seen.inflationCore >= 0.5 ? (explained ? 'energy, explained' : 'energy prices') : 'prices'}`
  return `${word}: ${cause === 'jobs' ? 'jobs' : 'the high rate'}`
}

/**
 * Why credibility is falling, in words (QUESTIONS #73): the largest term of
 * the engine's credibility target (`dynamics.ts`, `INSTITUTIONAL.credibility`)
 * read off the published figures with its own weights. Credibility is judged
 * on inflation *with* energy, so it can fall while the gauge, which leaves
 * energy out, reads on target (tester round 10: "Credibility fell while I was
 * on target", with no word why). Empty below two points.
 */
export function credibilityWhy(
  seen: { readonly inflationHeadline: number; readonly inflationCore: number },
  anchor: number | null,
  stress: number | null,
  config: RunSession['state']['config'],
  explained = false,
): string {
  const cred = INSTITUTIONAL.credibility
  const target = inflationTargetFor(config)
  const terms = {
    prices: cred.inflationMiss * Math.abs(seen.inflationHeadline - target),
    belief: anchor === null ? 0 : cred.anchoring * Math.max(0, 1 - anchor / 100),
    banks: stress === null ? 0 : cred.bankingStress * stress,
  }
  const [cause, size] = (Object.entries(terms) as [keyof typeof terms, number][]).reduce((a, b) => (b[1] > a[1] ? b : a))
  if (size < 2) return ''
  // Unexplained, the word names the lever (QUESTIONS #77).
  if (cause === 'prices') return Math.abs(seen.inflationCore - target) < 0.5 && Math.abs(seen.inflationHeadline - seen.inflationCore) >= 0.5 ? (explained ? ': energy, explained' : ': energy, unexplained') : ': inflation off target'
  return cause === 'belief' ? ': belief in the target' : ': bank stress'
}

/** Political pressure in a word: what the hearing's bar is being raised by. */
function pressureWord(value: number): string {
  if (value < 30) return 'calm'
  if (value < 55) return 'rising'
  if (value < 80) return 'heavy'
  return 'peak'
}

/** A meter's reading: the figure where there is room, the word always. */
function Reading({ figure, word }: { readonly figure: string; readonly word: string }) {
  return (
    <>
      <span className="ck-figure tabular-nums">{figure}</span>
      <span className="ck-word">{word}</span>
    </>
  )
}

function VitalPlate({ reading, before }: { readonly reading: MandateReading; readonly before: number | undefined }) {
  const { state, word } = verdictOf(reading)
  const heading = headingOf(reading.value, before)
  return (
    <section
      className={PLATE[reading.id]}
      aria-label={`${reading.label}: ${fmt(reading.value)} %, ${word}`}
      data-gauge={reading.id}
      data-zone={state === 'good' ? 'in' : 'out'}
    >
      <h2 className="ck-vital-name">{reading.label}</h2>
      <div className="ck-vital-fig">
        <span className="in-num ck-vital-big">
          <Roll text={fmt(reading.value)} />
        </span>
        <span className="ck-vital-unit">%</span>
        <TrendArrow heading={heading} />
      </div>
      <Verdict state={state} word={word} />
      <Gauge value={reading.value} min={reading.track.min} max={reading.track.max} low={reading.zone.low} high={reading.zone.high} />
    </section>
  )
}

function LaneRow({
  kind,
  name,
  path,
  scale,
  zone,
}: {
  readonly kind: 'infl' | 'jobs'
  readonly name: string
  readonly path: Path
  readonly scale: Scale
  readonly zone: { readonly low: number; readonly high: number }
}) {
  const end = path.withYou.at(-1)!
  const held = path.without.at(-1)!
  // The gap between the two figures as printed: "1.8 % = doing nothing" beside
  // a hold that had printed 1.7 compared unrounded values (tester round 6).
  // `fmt` prints a typographic minus, which Number() reads as NaN: "−1.1 % ·
  // NaN · further" on every negative projection (tester round 7).
  const printed = (value: number): number => shown(value)
  const delta = printed(end) - printed(held)
  const same = fmt(end) === fmt(held)
  // Toward the objective or away, said in words: the same pink badge read as
  // alarm on "+0.5" unemployment moving toward its target (tester round 6).
  const objective = (zone.low + zone.high) / 2
  const closer = Math.abs(printed(end) - objective) < Math.abs(printed(held) - objective)
  return (
    <div className={kind === 'infl' ? 'ck-lane-row ck-lane-row--infl' : 'ck-lane-row ck-lane-row--jobs'}>
      <span className="ck-lane-name">{name}</span>
      <Lane withYou={path.withYou} without={path.without} band={path.band} min={scale.min} max={scale.max} low={zone.low} high={zone.high} />
      <div className="ck-lane-read">
        <span>
          <span className="in-num ck-lane-big">
            <Roll text={fmt(end)} />
          </span>
          <span className="ck-vital-unit"> %</span>
        </span>
        {/* Against holding, said: "+0.6 by you" on an unemployment
            line drawn going down read as "you raised it" from where it is
            now (naive tester, round 4). The figure is the gap to the ring;
            its reference sits under it, since the column is too narrow for
            both on one line. */}
        <span className={same ? 'ck-delta ck-delta--none' : 'ck-delta'}>
          <Roll text={same ? '= if you hold' : fmt(delta, { sign: true })} />
        </span>
        {!same && <span className="ck-delta ck-delta--none">vs holding · {closer ? 'closer' : 'further'}</span>}
      </div>
    </div>
  )
}

/**
 * The move against holding, two years out, without the path's levels
 * (QUESTIONS #68): where the difficulty withholds the economy's own figures,
 * the lever's effect is still the player's to see.
 */
function EffectRow({ name, path, zone }: { readonly name: string; readonly path: Path; readonly zone: { readonly low: number; readonly high: number } }) {
  const end = path.withYou.at(-1)!
  const held = path.without.at(-1)!
  const delta = shown(end) - shown(held)
  const same = fmt(end) === fmt(held)
  const objective = (zone.low + zone.high) / 2
  const closer = Math.abs(end - objective) < Math.abs(held - objective)
  return (
    <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs text-ink" data-effect-row="">
      <span>{name}</span>
      <span>
        <b className="in-num tabular-nums">{same ? '= if you hold' : fmt(delta, { sign: true })}</b>
        {!same && <span className="text-ink-soft"> vs holding · {closer ? 'closer' : 'further'}</span>}
      </span>
    </p>
  )
}

/** The policy badge's colours, by whether it helped against the objective (QUESTIONS #70). */
const BADGE = {
  closer: 'bg-good-surface text-good-strong',
  further: 'bg-bad-surface text-bad-strong',
  level: 'bg-accent-surface text-ink',
} as const

/**
 * The recap strip, at the top of every meeting after the first: what your
 * decisions have done so far against doing nothing (the exact counterfactual),
 * and the year's tally on the meeting that closes one. What the last meeting
 * banked is on the effect screen before this one.
 */
function Recap({ session, counterfactual }: { readonly session: RunSession; readonly counterfactual: CounterfactualLine | null }) {
  const ledger = bankLedger(session.state)
  // Printed as the effect screen prints it (`printedFigure`, QUESTIONS #66).
  const raw = counterfactual?.figure ?? null
  const published =
    raw === null ? null : raw.series === 'inflation without energy'
      ? (latestPublished(session.observation, 'core_inflation'))
      : raw.series === 'unemployment rate' ? (latestPublished(session.observation, 'unemployment')) : null
  const figure = printedFigure(raw, published)
  const verdict = policyVerdict(counterfactual, figure)
  const nothing = raw !== null && raw.series === 'inflation without energy' ? counterfactual?.nothing : undefined
  const index = session.state.meetingIndex
  const year = index > 0 && index % MEETINGS_PER_YEAR === 0 ? index / MEETINGS_PER_YEAR : null
  const yearBanked = ledger.slice(-MEETINGS_PER_YEAR).reduce((sum, entry) => sum + entry.points, 0)
  const cheer = session.cheer
  return (
    <div className="border-b-2 border-edge-strong bg-panel px-3 py-1.5" data-recap="">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <span className="in-label shrink-0 text-ink">Your policy</span>
        {figure !== null ? (
          <>
            {/* Coloured by the objective, not the sign (QUESTIONS #70): a pink
                "+0.5 pt" over "2.0 % on target" read as an alarm. */}
            <span className={`in-num shrink-0 whitespace-nowrap rounded-sm px-1.5 py-0.5 text-base ${BADGE[verdict?.tone ?? 'level']}`} data-policy-tone={verdict?.tone ?? 'level'}>
              {fmt(figure.value, { sign: true })} {figure.unit}
            </span>
            {/* Checkable (QUESTIONS #66): doing nothing's own figure, and
                whether yours is closer to the objective; when your rate is
                back at doing nothing's, the gap is what earlier moves left
                (#70), not today's policy. */}
            <p className="min-w-0 text-xs text-ink-soft" data-nothing-figure="">
              {nothing === undefined
                ? `${figure.series} ${figure.value > 0 ? 'higher' : 'lower'} than doing nothing${toward(verdict)}${alsoWords(counterfactual)}`
                : `${figure.series} against doing nothing: ${fmt(nothingPrinted(figure))} %${toward(verdict)}${verdict?.residue === true ? '; left by earlier moves' : alsoWords(counterfactual)}`}
            </p>
          </>
        ) : (
          // After the "Your policy" label: what *your* decisions have reached,
          // never a claim that prices and jobs have not moved (round 4).
          <p className="text-xs text-ink-soft">
            {counterfactual?.nothingEnded !== undefined
              ? `doing nothing would have ended your mandate at meeting ${counterfactual.nothingEnded.meeting}.`
              : counterfactual?.marketsMoved === true
                ? 'moved markets, not yet prices and jobs: the lag.'
                : 'not in prices or jobs yet: the lag.'}
          </p>
        )}
      </div>
      {year !== null && (
        <p className="mt-1 text-xs text-ink" data-year-recap="">
          Year {year} done:{' '}
          <span className={`font-semibold ${yearBanked >= 0 ? 'text-good' : 'text-bad'}`}>{Math.round(yearBanked).toLocaleString('en-US')} banked</span>.
        </p>
      )}
      {cheer !== null && (
        <motion.p data-cheer={cheer.kind} initial={{ y: 4 }} animate={{ y: 0 }} transition={SPRING} className="mt-1 text-xs font-semibold text-good">
          {cheer.line}
        </motion.p>
      )}
    </div>
  )
}

/**
 * Energy, said once and set apart on hazard tape (QUESTIONS #52): what it
 * adds on top of the gauge, and that no rate reaches it. Absent below half a
 * point, when there is nothing to set apart.
 */
export function EnergyLine({
  seen,
}: {
  readonly seen: { readonly inflationHeadline: number; readonly inflationCore: number }
}) {
  // Neither the score, nor easy's ending, nor any gauge reads energy (QUESTIONS
  // #65): the line says so. On easy it used to print inflation with energy
  // too, because the ending read it; the ending reads the gauge now.
  const energy = seen.inflationHeadline - seen.inflationCore
  if (!Number.isFinite(energy) || Math.abs(energy) < 0.5) return null
  return (
    <div className="in-hazard" role="note">
      <p data-energy-line="" className="in-hazard-text">
        Energy {energy > 0 ? 'adds' : 'takes off'} <b className="tabular-nums">{fmt(Math.abs(energy))} pt</b>
        {/* Said whole (QUESTIONS #68): the score and the gauge leave energy
            out, the public does not — trust and pressure read what people
            pay (tester round 8: "not yours, not scored" over a trust falling
            on headline 8 %). */}
        : not scored; the public feels it
      </p>
    </div>
  )
}

/**
 * The anchor, where it is the question (QUESTIONS #39, point 2): one figure
 * and one word. Exact up to medium; on hard, a survey with its noise.
 */
export function AnchorLine({ session, counterfactual = null }: { readonly session: RunSession; readonly counterfactual?: CounterfactualLine | null }) {
  const anchor = session.observation.indicators.expectations_anchor
  if (anchor === undefined || anchor.value === null) return null
  const change = anchor.previous === null ? 0 : anchor.value - anchor.previous
  const word = change < -1 ? 'slipping' : change > 1 ? 'recovering' : 'holding'
  const survey = anchor.uncertainty > 0
  const armAnchor = counterfactual?.nothing?.anchor
  const nothingAnchor =
    !survey && armAnchor !== undefined && Math.round(armAnchor) !== Math.round(anchor.value)
      ? (armAnchor < anchor.value ? 'lower' : 'higher')
      : null
  return (
    <p data-anchor-line={word} className="in-plate px-3 py-1.5 text-sm text-ink">
      {/* Named for what it measures (test round 3: "the anchor" was never explained). */}
      {survey ? 'Belief in the target, surveyed' : 'Belief in the target'}{' '}
      <span className="in-num tabular-nums">{Math.round(anchor.value)} %</span>{' '}
      <span className={word === 'slipping' ? 'font-bold text-bad' : 'font-semibold text-ink'}>{word}</span>
      {/* Beside doing nothing's, once there is a difference to show
          (QUESTIONS #66, tester round 7: "show the anchor reacting to my
          decisions"); the gloss until then. */}
      {nothingAnchor !== null ? (
        <span className="text-ink-soft" data-anchor-nothing=""> · doing nothing: {nothingAnchor}</span>
      ) : (
        <span className="text-ink-soft">: people who expect inflation back on target</span>
      )}
    </p>
  )
}

/** "−12", "−0.3 pt", "+45 bp": an effect as the key prints it. */
function effectText(change: number, decimals: number, unit: string): string {
  return `${fmt(change, { decimals, sign: true })}${unit === '' ? '' : ` ${unit}`}`
}

/**
 * The tools that matter now (QUESTIONS #60): at most two keys beside the
 * knob, each with what it does, its price and its effect in six months. A key
 * arms onto the package the commit key (and "Do it") carries; nothing is ever
 * greyed out, the price is shown instead.
 */
function OfferKeys({
  offers,
  isArmed,
  onToggle,
}: {
  readonly offers: readonly ToolOffer[]
  readonly isArmed: (offer: ToolOffer) => boolean
  readonly onToggle: (offer: ToolOffer) => void
}) {
  return (
    <div className="ck-offers" role="group" aria-label="Tools for this meeting" data-offers="">
      {offers.map((offer, index) => {
        const on = isArmed(offer)
        return (
          <button
            key={offer.id}
            type="button"
            className={index > 0 ? 'ck-offer ck-offer--second' : 'ck-offer'}
            aria-pressed={on}
            data-offer={offer.id}
            onClick={() => onToggle(offer)}
          >
            <span className="ck-offer-head">
              <span className="ck-offer-name">{offer.name}</span>
              <span className="ck-offer-state">{on ? 'armed' : 'arm'}</span>
            </span>
            <span className="ck-offer-does">{offer.does}</span>
            <span className="ck-offer-effect">
              {offer.effect.name} <b className="tabular-nums">{effectText(offer.effect.change, offer.effect.decimals, offer.effect.unit)}</b> {AHEAD}
            </span>
            <span className="ck-offer-price">{offer.price}</span>
          </button>
        )
      })}
    </div>
  )
}

/**
 * The decisive moment (QUESTIONS #60): a crisis has landed, and three answers
 * the engine tells apart. One figure each, where the crisis's own reading
 * stands in six months; the price beneath. None preselected.
 */
function ForkKeys({
  fork,
  choice,
  onChoose,
  standing = [],
}: {
  /** Tools still on from earlier meetings, named (QUESTIONS #70, #73). */
  readonly standing?: readonly string[]
  readonly fork: DecisiveFork
  readonly choice: ForkOptionId | null
  readonly onChoose: (id: ForkOptionId) => void
}) {
  // One scale for the three bars, from zero to the largest of them and now.
  const top = Math.max(fork.now, ...fork.options.map((option) => option.outcome), 1)
  // Every reading a fork is read on is a trouble: the highest bar is the worst answer.
  const worst = Math.max(...fork.options.map((option) => option.outcome))
  const shown = (x: number) => fmt(x, { decimals: fork.decimals })
  // Two rescues landing on the same figure (QUESTIONS #73): both take the
  // reading to its floor, so the title says where they differ.
  const rescues = fork.options.filter((option) => option.id !== 'let').map((option) => shown(option.outcome))
  const alike = rescues.length === 2 && rescues[0] === rescues[1]
  return (
    <div className="ck-fork" role="radiogroup" aria-label={`Your answer to: ${fork.event}`} data-fork-keys="">
      <span className="ck-fork-title">
        Your call: {fork.event.charAt(0).toLowerCase() + fork.event.slice(1)}. The tick marks {fork.reading.toLowerCase()} now.{alike ? ' Both rescues calm it as much; they differ in what else they do.' : ''}{choice === null ? (standing.length > 0 ? ` None chosen yet: ${joinNames(standing)} stay${standing.length === 1 ? 's' : ''} on.` : ' None chosen yet: tools stay as they are.') : ''}
      </span>
      {fork.options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={choice === option.id}
          className="ck-offer"
          data-fork-option={option.id}
          onClick={() => onChoose(option.id)}
        >
          <span className="ck-offer-head">
            <span className="ck-offer-name">{option.name}</span>
            <span className="ck-offer-state">{choice === option.id ? 'chosen' : 'choose'}</span>
          </span>
          <span className="ck-offer-does">{option.does}</span>
          <span className="ck-offer-effect">
            {fork.reading} {AHEAD}
          </span>
          <span className="ck-fork-row">
            <ForkBar value={option.outcome} now={fork.now} top={top} worst={option.outcome === worst} label={`${fork.reading} ${AHEAD}: ${shown(option.outcome)}${fork.unit === '' ? '' : ` ${fork.unit}`}`} />
            {/* The figure at the bar's end (QUESTIONS #73): two bars of one
                length read as "the same answer" with nothing to check. */}
            <b className="ck-fork-figure in-num tabular-nums" data-fork-figure="">{shown(option.outcome)}</b>
          </span>
          <span className="ck-offer-does" data-fork-tradeoff="">{option.tradeOff}</span>
          <span className="ck-offer-price">{option.price}</span>
        </button>
      ))}
    </div>
  )
}

/**
 * Where a fork's reading would stand, drawn: a bar on one scale for the three
 * answers, with a tick at today's level. The figure is in the label; on a
 * phone the shape is the reading (the figure budget counts drawings as one
 * picture, `tools/figures.mjs`).
 */
function ForkBar({ value, now, top, worst, label }: { readonly value: number; readonly now: number; readonly top: number; readonly worst: boolean; readonly label: string }) {
  const share = (x: number) => Math.max(0, Math.min(100, (x / top) * 100))
  return (
    <svg className="ck-fork-bar" role="img" aria-label={label} viewBox="0 0 100 10" preserveAspectRatio="none">
      <rect x="0" y="2" width="100" height="6" className="ck-fork-bar-track" />
      <rect x="0" y="2" width={share(value)} height="6" className={worst ? 'ck-fork-bar-fill is-worse' : 'ck-fork-bar-fill'} />
      <rect x={Math.max(0, share(now) - 0.6)} y="0" width="1.2" height="10" className="ck-fork-bar-now" />
    </svg>
  )
}
