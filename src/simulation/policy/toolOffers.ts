import type { Institution } from '../types/core.ts'
import type { SeriesId } from '../types/observation.ts'
import type { CommunicationChoice, InstrumentId, PolicyAction, PolicyPackage, PolicyStance } from '../types/policy.ts'
import type { SimulationState } from '../types/state.ts'
import type { RunSession } from '../replay/replayRun.ts'
import { advanceArm, readSeries } from '../counterfactual/counterfactual.ts'
import { validatePolicyPackage } from '../engine/applyPolicyPackage.ts'
import { inflationTargetFor } from '../scenarios/scenarios.ts'
import { promiseHorizon } from '../config/promiseHorizon.ts'
import { BANKING, LOOK_THROUGH, VOLATILITY } from '../config/model.ts'
import { POLICY_RATE_FLOOR } from '../config/instruments.ts'

/**
 * The tools worth a key on the cockpit at this meeting, and the decisive fork
 * at a crisis (QUESTIONS #60).
 *
 * > « on se sent limité… on ne peut pas faire grand-chose… je ne vois pas
 * > vraiment la conséquence de mes actions »
 *
 * The engine has twelve instruments with distinct effects; the quick surface
 * offered the knob alone, so a chair facing market nerves at five times calm
 * had nothing to press. This picks at most two tools whose condition holds,
 * read on the *published* figures, and gives each its effect as the engine
 * computes it: four meetings advanced from a copy of the state with and
 * without the tool, the knob's move in both, no new shocks. Only differences
 * leave this file, so a screen never reads the true economy through it.
 *
 * Every bar below is one the engine or a benchmark already uses; none was
 * tuned to make a key appear more often. A key whose own effect would not
 * show at the display's precision is not offered: a key that does nothing
 * visible is the complaint, not the answer.
 */

export type OfferId = 'swap' | 'lend' | 'close-window' | 'buy' | 'protect' | 'guide' | 'explain'

/** One figure: how far a reading ends up, with the tool against without it. */
export interface ToolEffect {
  readonly series: SeriesId
  /** Short name for a key ("Nerves"). */
  readonly name: string
  /** Signed difference, in the series' own unit. */
  readonly change: number
  readonly decimals: number
  /** `pt`, `bp` or '' for an index. */
  readonly unit: string
}

export interface ToolOffer {
  readonly id: OfferId
  readonly name: string
  /** What it does, in one line. */
  readonly does: string
  /** What the engine charges for it, in one line. */
  readonly price: string
  readonly actions: readonly PolicyAction[]
  /** Guidance travels with a statement; null for every other tool. */
  readonly communication: CommunicationChoice | null
  /** Its effect in six months (four meetings), against not doing it. */
  readonly effect: ToolEffect
  /** How far past its bar the condition is: the larger leads. */
  readonly urgency: number
}

/** Meetings the preview runs: half a year at eight a year. */
export const PREVIEW_MEETINGS = 4

/* ── The bars, each borrowed from a rule that already exists. ── */

/** Market nerves: the final score's own floor for volatility (`calculateScore`). */
export const NERVES_BAR = 2.5 * VOLATILITY.base
/** Bank stress: the toolkit rule's stand-down bar (`toolkitRule.ts`). */
export const BANK_STRESS_BAR = 30
/** Banks calm: the engine's own bar for a backstop with no stress (`dynamics.ts`). */
export const BANKS_CALM = BANKING.base * 1.5
/** Company borrowing costs: the toolkit rule's squeeze. */
export const SPREAD_BAR = 2.6
/** Widest member spread, bp: the toolkit rule's escalation, and its severe bar. */
export const MEMBER_SPREAD_BAR = 200
export const MEMBER_SPREAD_SEVERE = 300
/** Expectations drift: the order line's own bar, and its "material" miss. */
export const DRIFT_BAR = 0.3
export const MATERIAL_MISS = 0.5

/** What a reading must move by to show at the display's precision. */
const VISIBLE: Readonly<Partial<Record<SeriesId, number>>> = {
  market_volatility: 2,
  bank_stress_proxy: 2,
  regional_bank_stress: 2,
  credit_spread: 0.1,
  fragmentation_spread: 10,
  inflation_expectations_1y: 0.1,
  core_inflation: 0.1,
  public_approval: 1,
}

interface SeriesFace {
  readonly name: string
  readonly decimals: number
  readonly unit: string
}

const FACE: Readonly<Partial<Record<SeriesId, SeriesFace>>> = {
  market_volatility: { name: 'Nerves', decimals: 0, unit: '' },
  bank_stress_proxy: { name: 'Bank stress', decimals: 0, unit: '' },
  credit_spread: { name: 'Borrowing costs', decimals: 1, unit: 'pt' },
  fragmentation_spread: { name: 'Sovereign spreads', decimals: 0, unit: 'bp' },
  inflation_expectations_1y: { name: 'Expected inflation', decimals: 1, unit: 'pt' },
  public_approval: { name: 'Public trust', decimals: 0, unit: '' },
}

const HOLD: PolicyPackage = { actions: [], communication: null }

function rateOnly(move: number): PolicyPackage {
  return { actions: move === 0 ? [] : [{ instrument: 'policy_rate', magnitude: move }], communication: null }
}

function withActions(base: PolicyPackage, actions: readonly PolicyAction[], communication: CommunicationChoice | null): PolicyPackage {
  const ids = new Set<InstrumentId>(actions.map((action) => action.instrument))
  return {
    actions: [...base.actions.filter((action) => !ids.has(action.instrument)), ...actions],
    communication: communication ?? base.communication,
  }
}

/**
 * Advances a copy of the state `meetings` times: `first` at this meeting, then
 * holds, with no new shocks. The observation goes to the first meeting only,
 * in every arm alike, so the committee's charge for this decision is counted
 * and nothing else differs but the package.
 */
export function coastFrom(session: RunSession, first: PolicyPackage, meetings = PREVIEW_MEETINGS): SimulationState {
  let state = advanceArm(session.state, first, [], session.observation)
  for (let meeting = 1; meeting < meetings; meeting += 1) state = advanceArm(state, HOLD, [])
  return state
}

/** The difference two arms end on, for one series, or null where it is not published. */
function gap(a: SimulationState, b: SimulationState, series: SeriesId): number | null {
  const x = readSeries(a, series)
  const y = readSeries(b, series)
  return x === null || y === null ? null : x - y
}

/**
 * The price, in words, from what the engine actually charged in the preview.
 *
 * Each tool is read only for the costs the engine attaches to *it* (see
 * `config/instruments.ts`, `INSTRUMENT_EFFECTS`, and the contradictions in
 * `applyPolicyPackage.ts`): a side effect of the relief itself (more credit
 * once stress falls) is not a price. Credibility is read for every tool,
 * because the engine's contradictions charge it whatever the instrument.
 */
function priceOf(
  id: OfferId | ForkOptionId,
  armed: SimulationState,
  plain: SimulationState,
  actions: readonly PolicyAction[],
  move: number,
  fallback: string,
): string {
  const d = (key: 'credibility' | 'politicalPressure' | 'assetPricePressure' | 'creditGrowth'): number =>
    (armed.latent[key] as number) - (plain.latent[key] as number)
  if (id === 'let') return fallback
  if (id === 'guide') {
    const promised = actions.find((action) => action.instrument === 'forward_guidance')?.magnitude ?? 0
    return move !== 0 && Math.sign(move) !== Math.sign(promised) ? 'A promise against your move: costs credibility.' : 'Not delivered, it costs credibility.'
  }
  if (d('credibility') <= -1) {
    if (id === 'buy' && move > 0) return 'Buying while you hike: credibility pays.'
    return 'Markets ask what you know: costs credibility.'
  }
  if (id === 'protect' && d('politicalPressure') >= 0.5) return 'Governments push back: political pressure rises.'
  if (id === 'buy' && d('assetPricePressure') >= 1) return 'Inflates asset prices; a bust hits banks later.'
  if (id === 'lend' && (gap(armed, plain, 'market_volatility') ?? 0) >= 1) return 'Into calm banks, it makes markets nervous.'
  if (id === 'lend' && actions.some((action) => action.instrument === 'targeted_refinancing') && d('creditGrowth') >= 0.1) return 'More credit now, more inflation later.'
  return fallback
}

interface Candidate {
  readonly id: OfferId
  readonly name: string
  readonly does: string
  readonly fallback: string
  readonly actions: readonly PolicyAction[]
  readonly communication: CommunicationChoice | null
  readonly series: SeriesId
  readonly urgency: number
}

function standing(stance: PolicyStance, instrument: InstrumentId): number {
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

/** True when the package would move this instrument off where it stands. */
function changes(stance: PolicyStance, actions: readonly PolicyAction[]): boolean {
  return actions.some((action) => action.instrument === 'forward_guidance' || Math.abs(standing(stance, action.instrument) - action.magnitude) > 1e-9)
}

function candidates(session: RunSession): readonly Candidate[] {
  const { state, observation } = session
  const institution: Institution = state.config.institution
  const indicators = observation.indicators
  const stance = state.stance
  const out: Candidate[] = []

  const nerves = indicators.market_volatility?.value ?? null
  const stress = indicators.bank_stress_proxy?.value ?? null
  const spread = indicators.credit_spread?.value ?? null
  const members = observation.area?.widestSpread ?? indicators.fragmentation_spread?.value ?? null

  if (stress !== null && stress >= BANK_STRESS_BAR) {
    out.push(
      institution === 'fed'
        ? {
            id: 'lend',
            name: 'Lend to the banks',
            does: 'Open the discount window in full.',
            fallback: 'Left open once banks calm, it makes markets nervous.',
            actions: [{ instrument: 'discount_window', magnitude: 3 }],
            communication: null,
            series: 'bank_stress_proxy',
            urgency: stress / BANK_STRESS_BAR,
          }
        : {
            id: 'lend',
            name: 'Lend to the banks',
            does: 'Cheap loans to banks that lend on.',
            fallback: 'More credit now, more inflation later.',
            actions: [{ instrument: 'targeted_refinancing', magnitude: 3 }],
            communication: null,
            series: 'bank_stress_proxy',
            urgency: stress / BANK_STRESS_BAR,
          },
    )
  }
  if (institution === 'fed' && stress !== null && stress < BANKS_CALM && stance.discountWindowLevel > 0) {
    out.push({
      id: 'close-window',
      name: 'End emergency loans',
      does: 'Banks are calm: end the emergency lending.',
      fallback: 'If stress returns, banks have no backstop.',
      actions: [{ instrument: 'discount_window', magnitude: 0 }],
      communication: null,
      series: 'market_volatility',
      urgency: BANKS_CALM / Math.max(1, stress),
    })
  }
  if (nerves !== null && nerves >= NERVES_BAR) {
    out.push(
      institution === 'fed'
        ? {
            id: 'swap',
            name: 'Swap lines',
            does: 'Lend dollars to central banks abroad.',
            fallback: 'Free while banks strain; open into calm, it costs credibility.',
            actions: [{ instrument: 'swap_lines', magnitude: 2 }],
            communication: null,
            series: 'market_volatility',
            urgency: nerves / NERVES_BAR,
          }
        : {
            id: 'buy',
            name: 'Buy bonds',
            does: 'Create money to buy bonds: borrowing gets cheaper.',
            fallback: 'The balance sheet grows; it must be sold later.',
            actions: [{ instrument: 'asset_purchases', magnitude: 3 }],
            communication: null,
            series: 'market_volatility',
            urgency: nerves / NERVES_BAR,
          },
    )
  }
  if (institution === 'fed' && spread !== null && spread >= SPREAD_BAR) {
    out.push({
      id: 'buy',
      name: 'Buy bonds',
      does: 'Create money to buy bonds: borrowing gets cheaper.',
      fallback: 'The balance sheet grows; it must be sold later.',
      actions: [{ instrument: 'asset_purchases', magnitude: 3 }],
      communication: null,
      series: 'credit_spread',
      urgency: spread / SPREAD_BAR,
    })
  }
  if (institution === 'ecb' && members !== null && members >= MEMBER_SPREAD_BAR) {
    out.push({
      id: 'protect',
      name: 'Protect transmission',
      does: 'Buy the bonds of the member under attack.',
      fallback: 'Governments push back: political pressure rises.',
      actions: [{ instrument: 'transmission_protection', magnitude: members >= MEMBER_SPREAD_SEVERE ? 3 : 2 }],
      communication: null,
      series: 'fragmentation_spread',
      urgency: members / MEMBER_SPREAD_BAR,
    })
  }

  // Expectations drifting, in the direction of a material miss, with no path
  // already standing: a promise about the rate a year out.
  const target = inflationTargetFor(state.config)
  const core = indicators.core_inflation?.value ?? null
  const longRun = indicators.inflation_expectations?.value ?? null
  const guidance = state.guidance
  const pathStands =
    guidance.impliedRatePath !== null &&
    (guidance.commitment === 'conditional_path' || guidance.commitment === 'strong_commitment') &&
    state.meetingIndex - guidance.issuedAtMeeting < promiseHorizon(state.config.difficulty)
  if (core !== null && longRun !== null && !pathStands) {
    const miss = core - target
    const drift = longRun - target
    // A point lower a year out must be a rate the bank can set (QUESTIONS
    // #66): at −0.75 % the key offered a promise no path could keep, and its
    // breaking cost the chair credibility (tester round 7).
    const reachable = miss > 0 || state.stance.targetRate - 1 >= POLICY_RATE_FLOOR[state.config.institution] - 1e-9
    if (reachable && Math.abs(miss) > MATERIAL_MISS && Math.abs(drift) > DRIFT_BAR && Math.sign(miss) === Math.sign(drift)) {
      const up = miss > 0
      out.push({
        id: 'guide',
        name: 'Promise the path',
        // When it comes due, in meetings (QUESTIONS #66): "a year out" was
        // judged three meetings later on medium (tester round 7).
        does: `Say the rate will be a point ${up ? 'higher' : 'lower'} in ${promiseHorizon(state.config.difficulty)} meetings.`,
        fallback: 'Not delivered, it costs credibility.',
        actions: [{ instrument: 'forward_guidance', magnitude: up ? 100 : -100 }],
        communication: { tone: up ? 'hawkish' : 'dovish', emphasis: 'inflation', commitment: 'conditional_path', channel: 'statement' },
        series: 'inflation_expectations_1y',
        urgency: Math.abs(drift) / DRIFT_BAR,
      })
    }
  }

  // Energy lifting headline while inflation without energy sits near the
  // objective: say that the rate looks through it (QUESTIONS #77,
  // `LOOK_THROUGH`). Offered once; it stands until energy fades.
  const headline = indicators.headline_inflation?.value ?? null
  if (core !== null && headline !== null && (state.lookThrough ?? null) === null) {
    const energy = headline - core
    if (energy >= 1 && Math.abs(core - target) <= LOOK_THROUGH.coreWithin) {
      out.push({
        id: 'explain',
        name: 'Explain the energy shock',
        does: 'Say the rate fights what it can reach, not oil.',
        fallback: 'Believed only while inflation without energy stays near target.',
        actions: [],
        communication: { tone: 'neutral', emphasis: 'energy', commitment: 'none', channel: 'statement' },
        series: 'public_approval',
        urgency: energy,
      })
    }
  }

  return out.sort((a, b) => b.urgency - a.urgency)
}

/**
 * At most two keys for this meeting, given the knob's move. Each is valid for
 * the engine, moves something off where it stands, and has an effect that
 * shows. `carried` is a magnitude the tutor's package already sets for one of
 * these instruments: the key then offers that magnitude, so the key and "Do
 * it" mean the same thing.
 */
export function toolOffers(session: RunSession, move: number, carried: readonly PolicyAction[] = []): readonly ToolOffer[] {
  if (session.outcome.status !== 'active') return []
  const base = rateOnly(move)
  const plain = coastFrom(session, base)
  const offers: ToolOffer[] = []
  const used = new Set<OfferId>()

  for (const candidate of candidates(session)) {
    if (offers.length >= 2) break
    if (used.has(candidate.id)) continue
    const actions = candidate.actions.map((action) => {
      const tutor = carried.find((entry) => entry.instrument === action.instrument)
      return tutor !== undefined && tutor.magnitude !== 0 && candidate.id !== 'close-window' ? tutor : action
    })
    if (candidate.id !== 'explain' && !changes(session.state.stance, actions)) continue
    const pkg = withActions(base, actions, candidate.communication)
    if (!validatePolicyPackage(session.state, pkg).ok) continue
    const armed = coastFrom(session, pkg)
    const change = gap(armed, plain, candidate.series)
    const face = FACE[candidate.series]
    if (change === null || face === undefined) continue
    if (Math.abs(change) < (VISIBLE[candidate.series] ?? 0)) continue
    // And it must help: a key whose own reading would move the wrong way
    // (lending into banks the engine reads as calm, say) answers nothing.
    // Every reading here is a trouble to bring down, except expectations,
    // which are brought back toward target.
    const helps = candidate.id === 'guide' ? Math.sign(change) === -Math.sign(candidate.actions[0]?.magnitude ?? 0) : candidate.id === 'explain' ? change > 0 : change < 0
    if (!helps) continue
    used.add(candidate.id)
    offers.push({
      id: candidate.id,
      name: candidate.name,
      does: candidate.does,
      price: priceOf(candidate.id, armed, plain, actions, move, candidate.fallback),
      actions,
      communication: candidate.communication,
      effect: { series: candidate.series, name: face.name, change, decimals: face.decimals, unit: face.unit },
      urgency: candidate.urgency,
    })
  }
  return offers
}

/* ── The decisive fork ─────────────────────────────────────────────────── */

export type ForkOptionId = 'lend' | 'buy' | 'let' | 'protect'

export interface ForkOption {
  readonly id: ForkOptionId
  readonly name: string
  readonly does: string
  readonly price: string
  readonly actions: readonly PolicyAction[]
  /** Where the crisis's own reading stands in six months: published now plus the engine's change. */
  readonly outcome: number
  /**
   * What else the answer does, two years out, against no new tool (QUESTIONS
   * #73): inflation without energy and unemployment, in points. Lending and
   * buying both take bank stress to the floor within six months at most
   * crises (the stress target is bounded at zero, so the bar cannot tell them
   * apart); they differ in what they do to demand. Lending is targeted at
   * banks (Bagehot); buying bonds eases every borrowing cost, so it also
   * stimulates demand and prices; no rescue leaves the losses on lending and
   * jobs.
   */
  readonly later: { readonly core: number; readonly unemployment: number }
  /** The trade-off, in words, from `later`. */
  readonly tradeOff: string
}

export interface DecisiveFork {
  /** The crisis, as the newswire titled it. */
  readonly event: string
  readonly eventId: string
  readonly series: SeriesId
  /** Short name of the reading the outcomes are given on. */
  readonly reading: string
  /** That reading now, as published. */
  readonly now: number
  readonly decimals: number
  readonly unit: string
  readonly options: readonly ForkOption[]
}

const FORK_SERIES: Readonly<Record<string, SeriesId>> = {
  banking_failure: 'bank_stress_proxy',
  housing_market_crash: 'bank_stress_proxy',
  market_panic: 'market_volatility',
  sovereign_repricing: 'fragmentation_spread',
}

function liquidity(institution: Institution, on: boolean): readonly PolicyAction[] {
  return institution === 'fed'
    ? [
        { instrument: 'discount_window', magnitude: on ? 3 : 0 },
        { instrument: 'swap_lines', magnitude: on ? 2 : 0 },
      ]
    : [{ instrument: 'targeted_refinancing', magnitude: on ? 6 : 0 }]
}

/** How far out a fork answer's side effects are read: two years, as the forecast. */
const FORK_LATER_MEETINGS = 16

/** Below this, in points, a side effect two years out is "barely". */
const FORK_SIDE = 0.05

/**
 * What else an answer does, in words (QUESTIONS #73), read off the engine's
 * own two-year difference so the words can never claim what it did not do.
 */
export function tradeOffWords(id: ForkOptionId, later: ForkOption['later']): string {
  const core = later.core
  const jobs = later.unemployment
  if (id === 'buy' || id === 'protect') {
    if (core >= FORK_SIDE) return id === 'buy' ? 'Also cheapens every loan: inflation higher in two years.' : 'Eases the member’s borrowing: inflation a little higher in two years.'
    return 'Prices and jobs barely move in two years.'
  }
  if (id === 'lend') {
    if (Math.abs(core) < FORK_SIDE && Math.abs(jobs) < FORK_SIDE) return 'Aimed at banks only: prices and jobs barely move.'
    return core > 0 ? 'Banks lend on: inflation a little higher in two years.' : 'Aimed at banks: prices barely move.'
  }
  if (jobs >= FORK_SIDE) return 'Losses squeeze lending: more people out of work in two years.'
  if (core <= -FORK_SIDE) return 'Losses squeeze lending: inflation lower in two years.'
  return 'Prices and jobs barely move in two years.'
}

/**
 * At the meeting a financial crisis lands, three answers whose outcomes the
 * engine tells apart: lend freely, buy bonds, or let markets sort it out (at
 * a sovereign repricing, protect transmission in place of lending). Null at
 * every other meeting.
 */
export function decisiveFork(session: RunSession, move: number): DecisiveFork | null {
  if (session.outcome.status !== 'active') return null
  const { state, observation } = session
  const institution = state.config.institution
  const events = [session.majorEvent, ...session.minorEvents].filter((record) => record !== null)
  const event = events.find((record) => {
    const series = FORK_SERIES[record.eventId]
    return series !== undefined && (series !== 'fragmentation_spread' || institution === 'ecb')
  })
  if (event === undefined) return null
  const series = FORK_SERIES[event.eventId]!
  const face = FACE[series]
  const now = observation.indicators[series]?.value ?? null
  const trueNow = readSeries(state, series)
  if (face === undefined || now === null || trueNow === null) return null

  const sovereign = series === 'fragmentation_spread'
  const drafts: readonly Omit<ForkOption, 'outcome' | 'price' | 'later' | 'tradeOff'>[] = [
    sovereign
      ? { id: 'protect', name: 'Protect transmission', does: 'Buy the bonds of the member under attack.', actions: [{ instrument: 'transmission_protection', magnitude: 3 }] }
      : { id: 'lend', name: 'Lend freely', does: 'Any sound bank can borrow against collateral.', actions: liquidity(institution, true) },
    { id: 'buy', name: 'Buy bonds', does: 'Create money to buy bonds: borrowing gets cheaper.', actions: [{ instrument: 'asset_purchases', magnitude: 4 }] },
    {
      id: 'let',
      name: 'Let markets sort it out',
      does: 'No rescue: losses stay where they fell.',
      actions: sovereign ? [{ instrument: 'transmission_protection', magnitude: 0 }] : liquidity(institution, false),
    },
  ]

  const base = rateOnly(move)
  const plain = coastFrom(session, base)
  const plainLater = coastFrom(session, base, FORK_LATER_MEETINGS)
  const options: ForkOption[] = []
  for (const draft of drafts) {
    const pkg = withActions(base, draft.actions, null)
    if (!validatePolicyPackage(state, pkg).ok) continue
    const armed = coastFrom(session, pkg)
    const level = readSeries(armed, series)
    if (level === null) continue
    const armedLater = coastFrom(session, pkg, FORK_LATER_MEETINGS)
    const later = {
      core: armedLater.latent.inflationCore - plainLater.latent.inflationCore,
      unemployment: armedLater.latent.unemployment - plainLater.latent.unemployment,
    }
    const watch =
      draft.id === 'let'
        ? sovereign
          ? 'Past its break, the spread can split the area.'
          : 'A banking crisis can end the mandate.'
        : draft.id === 'protect'
          ? 'Governments push back: political pressure rises.'
          : // Each tool's own price (QUESTIONS #77): "Left on once calm returns,
            // it makes markets nervous" sat on bond buying and on swap lines,
            // which calm markets in the engine; only the open window into calm
            // banks unsettles them ("nerves 24, 21 without closing the swap
            // lines", round 11).
            draft.id === 'buy'
            ? 'The balance sheet grows; it must be sold later.'
            : institution === 'fed'
              ? 'Kept on once banks calm, emergency loans make markets nervous.'
              : 'More credit now, more inflation later.'
    options.push({ ...draft, price: priceOf(draft.id, armed, plain, draft.actions, move, watch), outcome: now + (level - trueNow), later, tradeOff: tradeOffWords(draft.id, later) })
  }
  if (options.length < 2) return null
  return { event: event.title, eventId: event.eventId, series, reading: face.name, now, decimals: face.decimals, unit: face.unit, options }
}
