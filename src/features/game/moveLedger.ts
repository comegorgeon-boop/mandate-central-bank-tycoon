import {
  advanceArm,
  decisiveFork,
  decisiveMeetingOf,
  readSeries,
  type InstrumentId,
  type PolicyAction,
  type PolicyPackage,
  type RunSession,
  type SeriesId,
  type SimulationState,
} from '../../simulation/index.ts'
import { pricedMoveBp } from '../meeting/surprise.ts'
import { inflationTargetFor } from '../../simulation/index.ts'

function inflationTargetOf(session: RunSession): number {
  return inflationTargetFor(session.state.config)
}

/**
 * What each move did at once, and what it is still doing (QUESTIONS #60).
 *
 * > « je ne vois pas vraiment la conséquence de mes actions »
 *
 * The whole-policy counterfactual (`counterfactualRun.ts`) answers "what has
 * my policy done"; this answers "what did *that* do". Every notable move — a
 * rate move of 50 bp or more, or 25 bp off what was priced; a tool switched
 * on, off or resized; a choice at a decisive moment — opens its own arm: the
 * meeting replayed without it (for a decisive choice, with the alternative),
 * then advanced in lockstep with the real packages and the real shocks. The
 * difference between the run and that arm is what the move did, exactly, and
 * the effect screen names it — at once, and again later when it lands.
 *
 * Interface state, like the other arms: the engine's sweeps and replays do
 * not need it, and it is rebuilt from the decision log on resume.
 */

/** The tools a move can be about: the keys of the cockpit and the desk's crisis tools. */
//
// In plain words (QUESTIONS #77): "Take it + discount window + swap lines"
// was banker language to the round-11 novice. The instruments keep their
// proper names on the desk, where they are explained.
const TOOLS: Readonly<Partial<Record<InstrumentId, string>>> = {
  discount_window: 'emergency loans',
  swap_lines: 'dollar loans',
  asset_purchases: 'bond buying',
  targeted_refinancing: 'lending to banks',
  transmission_protection: 'transmission protection',
  forward_guidance: 'promise',
}

/** A crisis tool's name in words ("discount window"), or null for the rate and the rest. */
export function toolName(instrument: InstrumentId): string | null {
  return TOOLS[instrument] ?? null
}

/**
 * What an action does to a tool, in a few words for the "Do it" key: "discount
 * window" when it opens or raises it, "close discount window" when it ends it,
 * "less bond buying" when it cuts it; null when it leaves the tool where it
 * stands (round 8: "Do it + discount window" closed the window).
 */
export function toolMoveWords(before: Pick<RunSession, 'state'>, action: PolicyAction): string | null {
  const name = TOOLS[action.instrument]
  if (name === undefined) return null
  if (action.instrument === 'forward_guidance') return action.magnitude !== 0 ? name : null
  const now = standing(before, action.instrument)
  if (Math.abs(now - action.magnitude) <= 1e-9) return null
  if (action.magnitude > now) return name
  return action.magnitude === 0 ? `close ${name}` : `less ${name}`
}

/** How a tool is switched off, in words: "Closing the discount window". */
const STOPPED: Readonly<Partial<Record<InstrumentId, string>>> = {
  discount_window: 'Closing the discount window',
  swap_lines: 'Closing the swap lines',
  asset_purchases: 'Stopping the bond buying',
  targeted_refinancing: 'Ending the lending to banks',
  transmission_protection: 'Ending transmission protection',
}

/** A series a line may name, in the board's own words, with one display step. */
interface Face {
  readonly series: SeriesId
  readonly name: string
  readonly step: number
  readonly decimals: number
  readonly unit: string
  /** What a later line needs before it is worth saying. */
  readonly landing: number
}

const FACES: readonly Face[] = [
  { series: 'core_inflation', name: 'inflation without energy', step: 0.05, decimals: 1, unit: ' pt', landing: 0.2 },
  { series: 'unemployment', name: 'unemployment', step: 0.05, decimals: 1, unit: ' pt', landing: 0.2 },
  { series: 'market_volatility', name: 'market nerves', step: 1, decimals: 0, unit: '', landing: 5 },
  { series: 'bank_stress_proxy', name: 'bank stress', step: 1, decimals: 0, unit: '', landing: 5 },
  { series: 'credit_spread', name: 'company borrowing costs', step: 0.05, decimals: 1, unit: ' pt', landing: 0.2 },
  { series: 'fragmentation_spread', name: 'sovereign spreads', step: 5, decimals: 0, unit: ' bp', landing: 25 },
  { series: 'inflation_expectations_1y', name: 'inflation people expect', step: 0.05, decimals: 1, unit: ' pt', landing: 0.2 },
  // At once only: the first thing a rate move reaches, and never a "landing".
  { series: 'market_expected_rate', name: 'rates markets expect', step: 0.05, decimals: 1, unit: ' pt', landing: Infinity },
]

/** Two display steps: what still shows after rounding. */
const IMMEDIATE_STEPS = 2
/** How many moves are followed at once, and for how long. */
const MAX_FOLLOWED = 4
const FOLLOW_FOR = 16
/** A later line waits this many meetings after the move. */
const LANDS_FROM = 2
/**
 * When the decisive meeting's other way is shown even if it made little
 * difference (#65): half a year on, the order line's own horizon. Its banner
 * promised "you will be shown afterwards what the other way would have
 * produced", and a comparison under the landing bar was never shown (tester
 * round 6).
 */
export const DECISIVE_SHOWN_AT = 4

/** What a tool part's own reading is, so it leads its line when it moved. */
const OWN: Readonly<Partial<Record<InstrumentId, SeriesId>>> = {
  discount_window: 'bank_stress_proxy',
  swap_lines: 'market_volatility',
  asset_purchases: 'credit_spread',
  targeted_refinancing: 'bank_stress_proxy',
  transmission_protection: 'fragmentation_spread',
  forward_guidance: 'inflation_expectations_1y',
}

type Kind = 'rate' | 'tool' | 'fork' | 'decisive'

const GERUND: Readonly<Record<'lend' | 'buy' | 'let' | 'protect', string>> = {
  lend: 'lending freely',
  buy: 'buying bonds',
  let: 'letting markets sort it out',
  protect: 'protecting transmission',
}

interface Part {
  readonly kind: Kind
  /** "Your +50", "Your swap lines", "Lending freely". */
  readonly label: string
  /** "without it", "without them", "letting markets sort it out". */
  readonly against: string
  readonly own: SeriesId | null
  /** Notable enough to follow later. */
  readonly follow: boolean
  /** The package this meeting would have been without the part. */
  readonly without: PolicyPackage
}

export interface FollowedMove {
  readonly meeting: number
  readonly kind: Kind
  readonly label: string
  readonly against: string
  readonly arm: SimulationState
  readonly claimed: readonly SeriesId[]
}

/** One line of the effect screen: a reading, how far it is from the arm, and whose doing. */
export interface MoveEffect {
  readonly series: SeriesId
  readonly name: string
  /** Run minus arm, in the series' unit. */
  readonly delta: number
  readonly decimals: number
  readonly unit: string
  readonly label: string
  readonly against: string
  readonly kind: Kind
  /** The meeting the move was decided at (index). */
  readonly meeting: number
}

export interface MoveLedger {
  readonly followed: readonly FollowedMove[]
  /** What this meeting's moves did at once. */
  readonly immediate: readonly MoveEffect[]
  /** One earlier move landing now, where one is. */
  readonly landing: MoveEffect | null
}

export const EMPTY_LEDGER: MoveLedger = { followed: [], immediate: [], landing: null }

function rateOf(pkg: PolicyPackage): number {
  return pkg.actions.find((action) => action.instrument === 'policy_rate')?.magnitude ?? 0
}

function standing(session: Pick<RunSession, 'state'>, instrument: InstrumentId): number {
  const stance = session.state.stance
  switch (instrument) {
    case 'discount_window':
      return stance.discountWindowLevel
    case 'swap_lines':
      return stance.swapLinesLevel
    case 'asset_purchases':
      return stance.assetPurchasePace
    case 'targeted_refinancing':
      return stance.targetedRefinancing
    case 'transmission_protection':
      return stance.transmissionProtection
    default:
      return 0
  }
}

function sameActions(pkg: PolicyPackage, actions: readonly PolicyAction[]): boolean {
  return actions.every((action) =>
    pkg.actions.some((mine) => mine.instrument === action.instrument && Math.abs(mine.magnitude - action.magnitude) < 1e-9),
  )
}

function replace(pkg: PolicyPackage, drop: ReadonlySet<InstrumentId>, add: readonly PolicyAction[] = []): PolicyPackage {
  return { ...pkg, actions: [...pkg.actions.filter((action) => !drop.has(action.instrument)), ...add] }
}

/** The moves a package makes, from the session it was decided in. */
export function movesOf(before: RunSession, pkg: PolicyPackage): readonly Part[] {
  const parts: Part[] = []
  const meeting = before.state.meetingIndex + 1
  const handled = new Set<InstrumentId>()

  // A decisive choice: one of the fork's options, carried whole.
  const move = rateOf(pkg)
  const fork = decisiveFork(before, move)
  const chosen = fork?.options.find((option) => option.actions.length > 0 && sameActions(pkg, option.actions)) ?? null
  if (fork !== null && chosen !== null) {
    const alternative = chosen.id === 'let' ? fork.options[0]! : fork.options.find((option) => option.id === 'let') ?? null
    if (alternative !== null && alternative !== chosen) {
      for (const action of chosen.actions) handled.add(action.instrument)
      parts.push({
        kind: 'fork',
        label: `${GERUND[chosen.id].charAt(0).toUpperCase()}${GERUND[chosen.id].slice(1)} at meeting ${meeting}`,
        against: GERUND[alternative.id],
        own: fork.series,
        follow: true,
        without: replace(pkg, handled, alternative.actions),
      })
    }
  }
  // No answer chosen is an answer too (#65): the crisis was "passed with Hold
  // and no choice" and never mentioned again (tester round 6). It is followed
  // against the first answer offered, as a chosen one is against the other.
  if (fork !== null && chosen === null) {
    const first = fork.options[0]!
    parts.push({
      kind: 'fork',
      label: `Leaving your tools as they were at meeting ${meeting}`,
      against: GERUND[first.id],
      own: fork.series,
      follow: true,
      without: replace(pkg, new Set(first.actions.map((action) => action.instrument)), first.actions),
    })
  }

  // The tools: every crisis tool or promise this package moves off where it stood.
  const tools = pkg.actions.filter(
    (action) =>
      !handled.has(action.instrument) &&
      TOOLS[action.instrument] !== undefined &&
      (action.instrument === 'forward_guidance'
        ? action.magnitude !== 0 && (pkg.communication?.commitment === 'conditional_path' || pkg.communication?.commitment === 'strong_commitment')
        : Math.abs(standing(before, action.instrument) - action.magnitude) > 1e-9),
  )
  // One part per tool, so each line names one thing.
  for (const action of tools) {
    const name = TOOLS[action.instrument]!
    const down = action.instrument !== 'forward_guidance' && action.magnitude < standing(before, action.instrument)
    const words = down ? (action.magnitude === 0 ? (STOPPED[action.instrument] ?? `Ending the ${name}`) : `Cutting the ${name}`) : `Your ${name}`
    const withoutWords: PolicyPackage = replace(pkg, new Set<InstrumentId>([action.instrument]))
    const without: PolicyPackage =
      action.instrument === 'forward_guidance' && withoutWords.communication !== null
        ? { ...withoutWords, communication: { ...withoutWords.communication, commitment: 'none' } }
        : withoutWords
    parts.push({
      kind: 'tool',
      label: `${words} at meeting ${meeting}`,
      against: !down && /lines$/.test(name) ? 'without them' : 'without it',
      own: OWN[action.instrument] ?? null,
      follow: true,
      without,
    })
  }

  // The decisive meeting promised "you will be shown afterwards what the
  // other way would have produced" and never showed it (round 5, meeting
  // 23). Its rate decision is followed against the other way: holding, if
  // you moved; if you held, the move the market had priced, or half a point
  // toward the objective where it priced none (#62).
  if (before.state.meetingIndex === decisiveMeetingOf(before)) {
    const priced = pricedMoveBp(before)
    const otherWay =
      move !== 0
        ? 0
        : priced !== null && Math.abs(priced) >= 25
          ? Math.round(priced / 25) * 25
          : (before.observation.indicators.core_inflation?.value ?? 0) > inflationTargetOf(before)
            ? 50
            : -50
    handled.add('policy_rate')
    parts.push({
      kind: 'decisive',
      label: `The ${move === 0 ? 'hold' : `${move > 0 ? '+' : '−'}${Math.abs(move)}`} you chose at meeting ${meeting}`,
      against: otherWay === 0 ? 'the other way, holding' : `the other way, ${otherWay > 0 ? '+' : '−'}${Math.abs(otherWay)}`,
      own: 'core_inflation',
      follow: true,
      without: replace(pkg, new Set<InstrumentId>(['policy_rate']), otherWay === 0 ? [] : [{ instrument: 'policy_rate', magnitude: otherWay }]),
    })
  }

  // The rate.
  if (move !== 0 && !handled.has('policy_rate')) {
    const priced = pricedMoveBp(before)
    const notable = Math.abs(move) >= 50 || (priced !== null && Math.abs(move - priced) >= 25)
    parts.push({
      kind: 'rate',
      label: `Your ${move > 0 ? '+' : '−'}${Math.abs(move)} at meeting ${meeting}`,
      against: 'without it',
      own: null,
      follow: notable,
      without: replace(pkg, new Set<InstrumentId>(['policy_rate'])),
    })
  }
  return parts
}

/** The face that differs most, in display steps, above `bar(face)`. */
function strongest(
  run: SimulationState,
  arm: SimulationState,
  bar: (face: Face) => number,
  skip: readonly SeriesId[] = [],
  prefer: SeriesId | null = null,
): { readonly face: Face; readonly delta: number } | null {
  let best: { face: Face; delta: number; ratio: number } | null = null
  for (const face of FACES) {
    if (skip.includes(face.series)) continue
    const a = readSeries(run, face.series)
    const b = readSeries(arm, face.series)
    if (a === null || b === null) continue
    const delta = a - b
    // A tool's own reading needs one display step to lead; any other, the bar.
    const limit = face.series === prefer ? Math.min(face.step, bar(face)) : bar(face)
    if (!(Math.abs(delta) >= limit)) continue
    // A tool's own reading leads its line when it moved at all.
    const ratio = (face.series === prefer ? 1e6 : 0) + Math.abs(delta) / limit
    if (best === null || ratio > best.ratio) best = { face, delta, ratio }
  }
  return best === null ? null : { face: best.face, delta: best.delta }
}

function effect(found: { readonly face: Face; readonly delta: number }, part: Pick<FollowedMove, 'label' | 'against' | 'kind' | 'meeting'>): MoveEffect {
  return {
    series: found.face.series,
    name: found.face.name,
    delta: found.delta,
    decimals: found.face.decimals,
    unit: found.face.unit,
    label: part.label,
    against: part.against,
    kind: part.kind,
    meeting: part.meeting,
  }
}

/**
 * Advances the ledger by the meeting just played: the followed arms step with
 * the real package and shocks, this meeting's moves open theirs, and the
 * screen gets what they did at once and what an earlier one is doing now.
 */
export function advanceLedger(ledger: MoveLedger, before: RunSession, after: RunSession, pkg: PolicyPackage): MoveLedger {
  const events = after.state.eventLog.slice(before.state.eventLog.length)
  const meeting = before.state.meetingIndex

  // The arms already followed, one meeting on, with what really happened.
  const stepped = ledger.followed
    .filter((move) => meeting - move.meeting < FOLLOW_FOR)
    .map((move) => ({ ...move, arm: advanceArm(move.arm, pkg, events, before.observation) }))

  // This meeting's moves, and what each did at once.
  const immediate: MoveEffect[] = []
  const opened: FollowedMove[] = []
  for (const part of movesOf(before, pkg)) {
    const arm = advanceArm(before.state, part.without, events, before.observation)
    const found = strongest(after.state, arm, (face) => IMMEDIATE_STEPS * face.step, [], part.own)
    const followed: FollowedMove = { meeting, kind: part.kind, label: part.label, against: part.against, arm, claimed: [] }
    if (found !== null) immediate.push(effect(found, followed))
    if (part.follow) opened.push(followed)
  }

  // An earlier move landing now: the largest difference past its bar, once
  // per move and reading.
  let landing: MoveEffect | null = null
  let best = 0
  let owner = -1
  for (const [index, move] of stepped.entries()) {
    if (meeting - move.meeting < LANDS_FROM) continue
    const found = strongest(after.state, move.arm, (face) => face.landing, move.claimed)
    if (found === null) continue
    // The decisive meeting's comparison was promised: it leads when it has one.
    const ratio = Math.abs(found.delta) / found.face.landing + (move.kind === 'decisive' ? 1e6 : 0)
    if (ratio > best) {
      best = ratio
      owner = index
      landing = effect(found, move)
    }
  }
  // The decisive meeting's promise, kept: if its comparison has not been
  // said by half a year on, it is said now, on inflation without energy,
  // however small.
  if (landing === null || stepped[owner]?.kind !== 'decisive') {
    const index = stepped.findIndex((move) => move.kind === 'decisive' && move.claimed.length === 0 && meeting - move.meeting === DECISIVE_SHOWN_AT)
    const move = index < 0 ? undefined : stepped[index]
    const face = FACES[0]!
    const a = readSeries(after.state, face.series)
    const b = move === undefined ? null : readSeries(move.arm, face.series)
    if (move !== undefined && a !== null && b !== null) {
      owner = index
      landing = effect({ face, delta: a - b }, move)
    }
  }
  const claimed = stepped.map((move, index) =>
    index === owner && landing !== null ? { ...move, claimed: [...move.claimed, landing.series] } : move,
  )

  // Tool parts are listed first, so the screen leads with the tool.
  immediate.sort((a, b) => order(a.kind) - order(b.kind))
  return {
    followed: [...claimed, ...opened].slice(-MAX_FOLLOWED),
    immediate: immediate.slice(0, 2),
    landing,
  }
}

function order(kind: Kind): number {
  return kind === 'decisive' || kind === 'fork' ? 0 : kind === 'tool' ? 1 : 2
}

/** The figure a line shows, rounded as the screen rounds it. */
function shown(value: number, decimals: number): string {
  const text = Math.abs(value).toFixed(decimals)
  return `${value < 0 && Number(text) !== 0 ? '−' : ''}${text}`
}

/**
 * "Market nerves 44, not 52: your swap lines." `now` is the published figure
 * on screen; the arm's figure is that minus the exact difference.
 */
export function immediateLine(entry: MoveEffect, now: number | null): string {
  const who = entry.label.replace(/ at meeting \d+$/, '')
  const whose = /^Your /.test(who) ? `y${who.slice(1)}` : who.charAt(0).toLowerCase() + who.slice(1)
  const name = entry.name.charAt(0).toUpperCase() + entry.name.slice(1)
  if (now === null) {
    return `${name} ${shown(Math.abs(entry.delta), entry.decimals)}${entry.unit} ${entry.delta > 0 ? 'higher' : 'lower'}: ${whose}.`
  }
  // One more decimal where the two would round to the same figure: "2.8, not
  // 2.8" says nothing moved when something did.
  const decimals = shown(now, entry.decimals) === shown(now - entry.delta, entry.decimals) ? entry.decimals + 1 : entry.decimals
  // "Now": at this meeting, not on the day the tape beside it reads ("Market
  // nerves 15, not 17" beside "13.2 → 13.3", tester round 6).
  // Said as the comparison it is (QUESTIONS #70): "now 5.3, not 4.7: your
  // +100" sat beside "+0.03 pt" on the day and "+0.29 pt" over the
  // interval, three quantities read as one. This one is against the same
  // meeting without the move.
  return `${name} now ${shown(now, decimals)}, ${shown(now - entry.delta, decimals)} without ${whose}.`
}

/** "Your +50 at meeting 3 is landing now: inflation without energy 0.4 pt lower than without it." */
export function landingLine(entry: MoveEffect): string {
  // "At work", not "landing now": a held move keeps building for two years,
  // and "your −25 at meeting 4 is landing now" at meeting 15 read against the
  // briefing's lag as a second story (tester round 6).
  const verb = entry.against === 'without them' ? 'are still at work' : 'is still at work'
  if (shown(entry.delta, entry.decimals) === shown(0, entry.decimals)) {
    return `${entry.label}, against ${entry.against}: so far ${entry.name} is where the other way would have put it.`
  }
  return `${entry.label} ${verb}: ${entry.name} ${shown(Math.abs(entry.delta), entry.decimals)}${entry.unit} ${entry.delta > 0 ? 'higher' : 'lower'} than ${entry.against}.`
}
