/**
 * The founding decades as a road (CAMPAGNE-EUROPE step 2): the player
 * proposes, the Six — then the Nine, the Twelve — ratify, and the economy of
 * `founding.ts` runs on what passed. At the end of 1990 the union it leaves —
 * who is in, how its peoples feel, whether it already shares a currency or a
 * government — is where Maastricht starts (`playRoad`).
 *
 * The same peoples and the same votes as after 1991 (`support.ts`): only the
 * price list differs, because the levers differ. Trade, the CAP and the bands
 * were the ground the 1991 model is calibrated on, so they weigh on support
 * when they are signed but leave no standing drag; a currency, majority voting
 * and a government above the nations carry over and keep weighing.
 *
 * Pure and deterministic for a seed. No React, no network.
 */

import { type Architecture } from './architecture.ts'
import {
  FOUNDING_LAST_YEAR,
  FOUNDING_MEMBERS,
  FOUNDING_PARAMS,
  NO_UNION,
  foundingVerdict,
  runFounding,
  type FoundingChoices,
  type FoundingId,
  type FoundingOutcome,
  type FoundingPolicy,
  type MoneyRegime,
  type TradeLevel,
} from './founding.ts'
import type { AreaYear, HistoryMemberId } from './history.ts'
import {
  BEFORE_MAASTRICHT,
  POLITIES,
  SUPPORT,
  applyExits,
  baseSupport,
  canOptOut,
  defeat,
  enlargementCost,
  exitVotes,
  gateOf,
  learn,
  liveYear,
  oddsFor,
  tenthsOf,
  voteOn,
  type Asks,
  type Gate,
  type OnRefusal,
  type PolityId,
  type PolityState,
  type Ratification,
  concessionOf,
  objectionOf,
  restrictParts,
  NO_CRISIS as NO_CRISIS_FOUNDING,
  unanimous,
} from './support.ts'

export const FOUNDING_START = 1950
export const FOUNDERS: readonly PolityId[] = ['de', 'fr', 'it', 'nl', 'be']

/** What a proposal changes; what it leaves out stays as it is. */
export interface FoundingMove {
  readonly trade?: TradeLevel
  readonly cap?: 0 | 1 | 2
  readonly money?: MoneyRegime
  readonly independent?: boolean
  readonly capitalFree?: boolean
  readonly cohesion?: 0 | 1 | 2
  readonly competition?: boolean
  /** Champions in place of a competition policy (`FoundingPolicy.champions`): the two exclude each other. */
  readonly champions?: boolean
  /** A government above the nations (the defence and political communities, 1952-54). */
  readonly political?: boolean
  readonly adoptsMajority?: boolean
  /**
   * Majority voting for the single market's laws only (the Single Act's
   * article 100a): half the sovereignty of general majority voting, and the
   * union does not vote by majority on everything after it.
   */
  readonly marketMajority?: boolean
}

export interface FoundingProposal {
  /**
   * Preview only (tester round 6): the vote is held but passes whatever its
   * draw, so a key can say what a card does "if it passes" with the rest of
   * the road's dynamics (support, exits), without telling the draw.
   */
  readonly forced?: boolean
  readonly year: number
  readonly move: FoundingMove
  /** When it takes effect, if later than the year it is signed (Rome, 1958). */
  readonly effective?: number
  readonly parliamentary?: boolean
  readonly onRefusal?: OnRefusal
  /** Countries left out of the band or the currency in advance. */
  readonly optOuts?: readonly PolityId[]
  /**
   * Parts of the move that take effect at their own date (the Single Act's
   * market in 1993, capital freed in 1990): one vote on `move`, then each
   * stage in force from its year, the rest from `effective`.
   */
  readonly stages?: ReadonlyArray<{ readonly effective: number; readonly move: FoundingMove }>
  /** Its parts, one per card, weighed on their own by every government (QUESTIONS #59); `move` is their sum. */
  readonly parts?: ReadonlyArray<{ readonly id?: string; readonly move: FoundingMove }>
}

/** The union as it stands: its policy, and the two levers that carry past 1990. */
export interface FoundingStanding {
  readonly policy: FoundingPolicy
  readonly political: boolean
}

/** Sovereignty per rung or regime, in tenths (Balassa: a rung is ten). */
export const FOUNDING_TENTHS = {
  /** Coal and steel under a High Authority; a free-trade area; the common market; the single market. */
  trade: [0, 2, 1, 4, 3] as readonly number[],
  /** A common agricultural policy (prices or aids). */
  cap: [0, 1, 1] as readonly number[],
  money: { float: 0, band: 1, anchored: 2, single: SUPPORT.euroTenths } as Readonly<Record<MoneyRegime, number>>,
  independent: 2,
  capitalFree: 2,
  /** The Commission may block a merger or a state aid a government wants (1989). */
  competition: 1,
  /** Points of support a payer gives up per level of cohesion funds, per unit of `payer`. */
  cohesionMoney: 2,
  /** Points per level of the CAP, per point of the country's net farm position (receivers gain). */
  capMoney: 3,
  /**
   * Utilitarian support (Gabel): a people weighs what a trade rung will
   * bring it — points of support per point of the level gain it expects
   * (`FOUNDING_PARAMS.rungGain`, scaled by its openness).
   */
  gainFeel: 0.5,
} as const

/**
 * Countries that had freed capital on their own before the union did (the
 * United Kingdom in 1979, Germany by 1981, the Netherlands by 1986): freeing
 * it in common takes nothing more from them.
 */
export const CAPITAL_ALREADY_FREE: readonly PolityId[] = ['uk', 'de', 'nl']

/** How far the union has come on the ladder, for what a political union asks (Monnet, Haas). */
export function foundingDepth(policy: FoundingPolicy): number {
  const rung = [0, 0.1, 0.2, 0.4, 0.45][policy.trade] ?? 0
  return Math.min(1, rung + (policy.money === 'single' ? 0.2 : 0))
}

const polity = (id: PolityId) => POLITIES.find((p) => p.id === id)!

/** The founding economy a country lives in. */
export function foundingEconomyOf(id: PolityId): FoundingId | null {
  switch (id) {
    case 'de':
    case 'fr':
    case 'it':
    case 'nl':
    case 'uk':
    case 'es':
    case 'gr':
      return id
    case 'be':
    case 'dk':
    case 'ie':
    case 'pt':
      return 'rest'
    default:
      return null
  }
}

function farmOf(id: PolityId): number {
  const economy = foundingEconomyOf(id)
  return FOUNDING_MEMBERS.find((m) => m.id === economy)?.farm ?? 0
}

export function applyMove(standing: FoundingStanding, move: FoundingMove): FoundingStanding {
  const { political, adoptsMajority, marketMajority, ...policy } = move
  void adoptsMajority
  void marketMajority
  const next = { ...standing.policy, ...policy }
  // Champions and a common competition policy exclude each other: the later move wins.
  if (policy.champions === true) next.competition = false
  else if (policy.competition === true) next.champions = false
  return { policy: next, political: standing.political || political === true }
}

/** The support a country gives up for a founding move (negative: it gains). */
export function foundingCost(state: PolityState, id: PolityId, from: FoundingStanding, move: FoundingMove): number {
  return foundingCosts(state, id, from, move).total
}

/** The same, with the money it moves on its own (negative: a gain): what a government weighs (`oddsFor`). */
export function foundingCosts(state: PolityState, id: PolityId, from: FoundingStanding, move: FoundingMove): { readonly total: number; readonly money: number } {
  const p = polity(id)
  const to = applyMove(from, move).policy
  const feel = 1 + SUPPORT.sovereignFeel * p.temperament
  const size = 1 + SUPPORT.sizeCost * Math.max(0, state.members.length - 6)
  const out = state.optOuts.some((o) => o.polity === id && o.lever === 'nationalCurrency')
  const T = FOUNDING_TENTHS
  let tenths = 0
  let money = 0
  const climb = (list: readonly number[], a: number, b: number) => {
    let sum = 0
    for (let l = Math.min(a, b) + 1; l <= Math.max(a, b); l += 1) sum += (list[l] ?? 0) * (b > a ? 1 : -0.5)
    return sum
  }
  tenths += climb(T.trade, from.policy.trade, to.trade)
  const economy = FOUNDING_MEMBERS.find((m) => m.id === foundingEconomyOf(id))
  for (let rung = from.policy.trade + 1; rung <= to.trade; rung += 1) {
    const policed = rung !== 4 || to.competition === true ? 1 : 1 - FOUNDING_PARAMS.competitionShare
    const gain = FOUNDING_PARAMS.rungGain[rung as 1 | 2 | 3 | 4] * policed * Math.min(1, (economy?.openness ?? 0.3) / 0.4)
    money -= T.gainFeel * gain
  }
  tenths += climb(T.cap, from.policy.cap, to.cap)
  if (!out) {
    const step = T.money[to.money] - T.money[from.policy.money]
    tenths += step >= 0 ? step : 0.5 * step
    if (to.independent === true && from.policy.independent !== true && to.money === 'single') tenths += T.independent
  }
  if (to.capitalFree && !from.policy.capitalFree && !CAPITAL_ALREADY_FREE.includes(id)) tenths += T.capitalFree
  if (to.competition === true && from.policy.competition !== true) {
    tenths += T.competition
    // What the people expects from it, once the single market is there (Gabel).
    if (to.trade >= 4) money -= T.gainFeel * FOUNDING_PARAMS.rungGain[4] * FOUNDING_PARAMS.competitionShare * Math.min(1, (economy?.openness ?? 0.3) / 0.4)
  }
  money += (to.cap - from.policy.cap) * -T.capMoney * farmOf(id)
  money += (to.cohesion - from.policy.cohesion) * T.cohesionMoney * p.payer
  let total = SUPPORT.pointsPerTenth * tenths * feel * size + money
  if (move.political === true && !from.political) {
    total += SUPPORT.pointsPerTenth * tenthsOf('politicalUnion', 1) * feel * size * (1.5 - foundingDepth(from.policy))
  }
  if (move.adoptsMajority === true && !state.qualifiedMajority) total += SUPPORT.pointsPerTenth * SUPPORT.majorityTenths * feel * size
  else if (move.marketMajority === true && !state.qualifiedMajority) total += SUPPORT.pointsPerTenth * (SUPPORT.majorityTenths / 2) * feel * size
  return { total, money }
}

const MONEY_ORDER: readonly MoneyRegime[] = ['float', 'band', 'anchored', 'single']

/**
 * What a founding move asks, measure by measure (`Asks`, QUESTIONS #59). A
 * single currency and a government above the nations carry the euro model's
 * names, so a refusal before 1991 is the same measure after it.
 */
export function foundingAsks(from: FoundingStanding, move: FoundingMove): Record<string, number> {
  const to = applyMove(from, move)
  const a = from.policy
  const b = to.policy
  const asks: Record<string, number> = {}
  if (b.trade !== a.trade) asks.trade = Math.abs(b.trade - a.trade)
  if (b.cap !== a.cap) asks.cap = Math.abs(b.cap - a.cap)
  if (b.money !== a.money) {
    if (b.money === 'single') asks.nationalCurrency = 1
    else asks.money = Math.abs(MONEY_ORDER.indexOf(b.money) - MONEY_ORDER.indexOf(a.money))
  }
  if ((b.independent === true) !== (a.independent === true)) asks.independent = 1
  if (b.capitalFree !== a.capitalFree) asks.capitalFree = 1
  if (b.cohesion !== a.cohesion) asks.cohesion = Math.abs(b.cohesion - a.cohesion)
  if ((b.competition === true) !== (a.competition === true)) asks.competition = 1
  if ((b.champions === true) !== (a.champions === true)) asks.champions = 1
  if (to.political && !from.political) asks.politicalUnion = 1
  if (move.adoptsMajority === true) asks.majority = 1
  if (move.marketMajority === true) asks.marketMajority = 1
  return asks
}

/** The question a founding move puts: each measure and where it ends ("politicalUnion@1"). */
export function foundingQuestion(from: FoundingStanding, move: FoundingMove): string {
  const to = applyMove(from, move)
  const ends: Record<string, string> = {
    trade: String(to.policy.trade),
    cap: String(to.policy.cap),
    money: to.policy.money,
    nationalCurrency: '0',
    independent: '1',
    capitalFree: '1',
    cohesion: String(to.policy.cohesion),
    competition: '1',
    champions: '1',
    politicalUnion: '1',
    majority: '1',
    marketMajority: '1',
  }
  return Object.keys(foundingAsks(from, move)).map((k) => `${k}@${ends[k] ?? '1'}`).sort().join('+') || 'none'
}

/** The parts of a founding proposal: its own, or the whole move as one. */
export function foundingParts(proposal: FoundingProposal): ReadonlyArray<{ readonly id?: string; readonly move: FoundingMove }> {
  return proposal.parts !== undefined && proposal.parts.length > 0 ? proposal.parts : [{ id: 'whole', move: proposal.move }]
}

/** The founding moves summed, in order. */
const summed = (parts: ReadonlyArray<{ readonly move: FoundingMove }>): FoundingMove => parts.reduce<FoundingMove>((acc, p) => ({ ...acc, ...p.move }), {})

/**
 * The parts of a founding package that may be put (`gateOf`): where a
 * refused measure has not reopened, the parts that ask it are held back.
 */
export function openFoundingParts(
  state: PolityState,
  parts: ReadonlyArray<{ readonly id?: string; readonly move: FoundingMove }>,
  from: FoundingStanding,
  parliamentary = false,
  advance: readonly PolityId[] = [],
): { readonly parts: ReadonlyArray<{ readonly id?: string; readonly move: FoundingMove }>; readonly gate: Gate | null; readonly held: ReadonlyArray<{ readonly id?: string; readonly move: FoundingMove }> } {
  let kept = [...parts]
  let first: Gate | null = null
  for (let guard = 0; guard <= parts.length; guard += 1) {
    if (kept.length === 0) break
    const asks: Asks = foundingAsks(from, summed(kept))
    const outOf = (id: PolityId): boolean => advance.includes(id) || (asks.nationalCurrency !== undefined && Object.keys(asks).length === 1 && state.optOuts.some((o) => o.polity === id && o.lever === 'nationalCurrency'))
    const gate = gateOf(state, asks, { parliamentary, outOf })
    if (gate.open) break
    first ??= gate
    const keys = Object.keys(gate.refusal?.asks ?? {})
    const next = kept.filter((part) => !Object.keys(foundingAsks(from, part.move)).some((k) => keys.includes(k)))
    if (next.length === kept.length) {
      kept = []
      break
    }
    kept = next
  }
  return { parts: kept, gate: first, held: parts.filter((p) => !kept.includes(p)) }
}

/** A treaty for every country, or a Council law; constitutional ones may go to the peoples. */
export function foundingKind(from: FoundingStanding, move: FoundingMove): { treaty: boolean; constitutional: boolean } {
  const to = applyMove(from, move).policy
  const constitutional =
    move.adoptsMajority === true || move.marketMajority === true || (move.political === true && !from.political) || (to.money === 'single' && from.policy.money !== 'single')
  const tenths =
    (FOUNDING_TENTHS.trade.slice(from.policy.trade + 1, to.trade + 1).reduce((s, t) => s + t, 0)) +
    (to.capitalFree && !from.policy.capitalFree ? FOUNDING_TENTHS.capitalFree : 0) +
    Math.max(0, FOUNDING_TENTHS.money[to.money] - FOUNDING_TENTHS.money[from.policy.money])
  // The first rung founds the institutions themselves: the Coal and Steel Community was a treaty,
  // ratified by the six parliaments in 1951–52, not a law of a Council that did not yet exist (tester round 6).
  const founds = from.policy.trade === 0 && !from.political
  return { treaty: constitutional || founds || tenths >= 3, constitutional }
}

export interface FoundingStep {
  readonly index: number
  readonly year: number
  readonly attempt: number
  readonly before: PolityState
  readonly from: FoundingStanding
  readonly to: FoundingStanding
  readonly result: Ratification
  readonly granted: readonly PolityId[]
  readonly passed: boolean
  readonly after: PolityState
  /** The parts put to the vote (card ids). */
  readonly parts?: readonly string[]
  /** Parts held back because a refused measure had not reopened, and the gate that held them. */
  readonly barred?: Gate
  readonly barredParts?: readonly string[]
  /** The second vote the no led to, next year (`concessionOf`). */
  readonly revote?: { readonly dropped: string | null; readonly parliamentary: boolean }
  /** The parts that stood as Council laws although the treaty fell (`support.ts`, `lawParts`; QUESTIONS #69). */
  readonly laws?: readonly string[]
}

export interface FoundingRoad {
  readonly steps: readonly FoundingStep[]
  readonly choices: FoundingChoices
  readonly outcome: FoundingOutcome
  readonly support: ReadonlyArray<{ readonly year: number; readonly support: Partial<Record<PolityId, number>> }>
  readonly final: PolityState
  readonly standing: FoundingStanding
  /** Where Maastricht starts: the euro model's levers that the founding decades already pulled. */
  readonly architecture: Architecture
  /** Countries the record had in by 1990 that this road kept out. */
  readonly refusedEntry: readonly PolityId[]
  readonly verdict: number
}

/** The founding economy's year, read as the euro model's year so that peoples live it the same way. */
export function asAreaYear(outcome: FoundingOutcome, year: number): AreaYear | undefined {
  const y = outcome.years.find((candidate) => candidate.year === year)
  if (y === undefined) return undefined
  const ids: readonly HistoryMemberId[] = ['de', 'fr', 'it', 'es', 'nl', 'gr', 'rest']
  return {
    year,
    rate: 0,
    currency: y.policy.money === 'single' ? 'euro' : 'national',
    broken: false,
    members: ids.map((id) => {
      const m = y.members.find((candidate) => candidate.id === id)!
      return {
        id,
        inArea: m.member,
        joined: m.member,
        exited: false,
        outputGap: m.outputGap,
        unemployment: m.unemployment,
        inflation: m.inflation,
        debt: 40,
        deficit: 0,
        reportedDeficit: 0,
        spread: 0,
        bankStress: 0,
        competitiveness: 0,
      }
    }),
  }
}

export function playFounding(
  proposals: readonly FoundingProposal[],
  seed: string,
  options: {
    readonly lastYear?: number
    /** Countries kept out when the record let them in. */
    readonly refusedEntry?: readonly PolityId[]
    /** Countries let in earlier than the record, and when. */
    readonly admitAt?: Readonly<Partial<Record<PolityId, number>>>
    /** Open the next year as a stop sees it: entries made, second votes held, nothing lived (`playRoad`). */
    readonly opening?: boolean
  } = {},
): FoundingRoad {
  const lastYear = Math.min(options.lastYear ?? 1990, FOUNDING_LAST_YEAR)
  const refusedEntry = options.refusedEntry ?? []
  const admitAt = options.admitAt ?? {}
  const entryYear = (id: PolityId): number | null => {
    if (FOUNDERS.includes(id)) return FOUNDING_START
    if (admitAt[id] !== undefined) return admitAt[id]!
    const p = polity(id)
    return refusedEntry.includes(id) || p.joins > 1990 ? null : p.joins
  }
  let state: PolityState = {
    year: FOUNDING_START,
    support: Object.fromEntries(FOUNDERS.map((id) => [id, baseSupport(id)])),
    members: [...FOUNDERS],
    left: [],
    optOuts: [],
    qualifiedMajority: false,
    lowYears: {},
    exitVoted: {},
  }
  let standing: FoundingStanding = { policy: NO_UNION, political: false }
  /** Every stage signed, in signature order: in force from its own date. */
  const signed: Array<{ readonly effective: number; readonly move: FoundingMove }> = []
  const standingOn = (date: number): FoundingStanding =>
    signed.filter((st) => st.effective <= date).reduce<FoundingStanding>((acc, st) => applyMove(acc, st.move), { policy: NO_UNION, political: false })
  const policyOn = (date: number): FoundingPolicy => standingOn(date).policy
  /**
   * What keeps weighing on support once in force: a single currency and a
   * government above the nations (QUESTIONS #47, choice 2), as after 1991.
   */
  const weighing = (date: number): Architecture => {
    const now = standingOn(date)
    return { ...BEFORE_MAASTRICHT, nationalCurrency: now.policy.money === 'single' ? 0 : 1, politicalUnion: now.political ? 1 : 0 }
  }
  const outOfBand: Partial<Record<FoundingId, Array<[number, number]>>> = {}
  const steps: FoundingStep[] = []
  const support: Array<{ year: number; support: Partial<Record<PolityId, number>> }> = []
  const pending = proposals.map((proposal, index) => ({ proposal, index })).sort((a, b) => a.proposal.year - b.proposal.year)
  const revotes: Array<{ proposal: FoundingProposal; index: number }> = []
  /** The union exists for the economy once its first treaty is in force. */
  let foundedIn: number | null = null

  const choices = (through: number): FoundingChoices => {
    const joins: Partial<Record<FoundingId, number>> = {}
    if (foundedIn !== null) {
      for (const p of POLITIES) {
        const economy = foundingEconomyOf(p.id)
        const year = entryYear(p.id)
        if (economy === null || economy === 'rest' && !FOUNDERS.includes(p.id) || year === null || state.left.includes(p.id)) continue
        joins[economy] = Math.max(year, foundedIn)
      }
    }
    const dates = [...new Set(signed.map((st) => st.effective))].sort((a, b) => a - b)
    return {
      timeline: dates.map((date) => ({ year: date, policy: policyOn(date) })),
      joins,
      outOfBand: Object.fromEntries(Object.entries(outOfBand).map(([k, v]) => [k, v!.map(([a, b]) => [a, Math.min(b, through)] as const)])),
    }
  }

  const through = lastYear + (options.opening === true ? 1 : 0)
  for (let year = FOUNDING_START; year <= through; year += 1) {
    const opening = year > lastYear
    // Entries: at the record's date unless refused, or earlier if admitted.
    for (const p of POLITIES) {
      if (FOUNDERS.includes(p.id) || entryYear(p.id) !== year || state.members.includes(p.id) || state.left.includes(p.id)) continue
      const next: Partial<Record<PolityId, number>> = { ...state.support }
      for (const id of state.members) next[id] = Math.max(0, (next[id] ?? 0) - enlargementCost(state, id, p.id))
      state = { ...state, members: [...state.members, p.id], support: { ...next, [p.id]: baseSupport(p.id) } }
      // A newcomer whose currency could not hold the band floats outside it
      // (the pound, the drachma, the peseta at entry): it would be attacked.
      const economy = FOUNDING_MEMBERS.find((m) => m.id === foundingEconomyOf(p.id))
      if (standing.policy.money !== 'float' && standing.policy.money !== 'single' && (economy?.credibility ?? 1) < 0.5) {
        state = { ...state, optOuts: [...state.optOuts, { polity: p.id, lever: 'nationalCurrency' }] }
      }
    }
    state = { ...state, year }

    const due = [
      ...revotes.splice(0).map((r) => ({ ...r, attempt: 1 })),
      ...(opening ? [] : pending.filter((p) => p.proposal.year === year).map(({ proposal, index }) => ({ proposal, index, attempt: 0 }))),
    ]
    for (const { proposal, index, attempt } of due) {
      const from = standing
      const parliamentary = proposal.parliamentary ?? false
      // A refused measure comes back only if something changed (QUESTIONS #59).
      const allowed = openFoundingParts(state, foundingParts(proposal), from, parliamentary, proposal.optOuts ?? [])
      const parts = allowed.parts
      const barred = allowed.gate === null ? {} : { barred: allowed.gate, barredParts: allowed.held.map((p) => p.id ?? 'whole') }
      if (parts.length === 0) {
        const result: Ratification = { year, treaty: false, votes: [], blockers: [], passed: false }
        steps.push({ index, year, attempt, before: state, from, to: from, result, granted: [], passed: false, after: state, parts: [], ...barred })
        continue
      }
      const move = summed(parts)
      const to = applyMove(from, move)
      const withAdvance: PolityState = {
        ...state,
        optOuts: [...state.optOuts, ...(proposal.optOuts ?? []).map((id) => ({ polity: id, lever: 'nationalCurrency' as const }))],
      }
      const kind = foundingKind(from, move)
      const odds = oddsFor(
        withAdvance,
        withAdvance.members.map((id) => {
          const all = foundingCosts(withAdvance, id, from, move)
          return {
            polity: id,
            cost: all.total,
            money: all.money,
            parts: parts.map((part) => {
              const own = foundingCosts(withAdvance, id, from, part.move)
              return { cost: own.total, money: own.money, question: foundingQuestion(from, part.move) }
            }),
          }
        }),
        { ...kind, parliamentary },
      )
      // The peoples' leans are the run's, before 1991 and after (`leanOf`): one mind per question.
      const drawn = voteOn(withAdvance, odds, kind.treaty, seed)
      // A preview's "if it passes": every government and people says yes (`FoundingProposal.forced`).
      const result = proposal.forced === true ? unanimous(drawn) : drawn
      const before = state
      state = learn(state, result)
      let granted: PolityId[] = []
      let passes = result.passed
      let revote: FoundingStep['revote']
      let laws: Array<{ readonly id?: string; readonly move: FoundingMove }> = []
      // An opt-out asked for, or a second vote's opt-out for countries small enough to stay out.
      const smallBlockers = result.blockers.length > 0 && result.blockers.every((id) => canOptOut(withAdvance, id))
      if (!passes && smallBlockers && (proposal.onRefusal === 'optOut' || attempt === 1)) {
        granted = [...result.blockers]
        passes = true
      } else if (!passes) {
        // The parts that need no treaty stand in the Council where every government signed; the treaty's
        // own parts fall (QUESTIONS #69, as `lawParts` after 1991).
        const everySigned = result.treaty && result.votes.length > 0 && result.votes.every((v) => v.government)
        const candidates = everySigned ? parts.filter((part) => !foundingKind(from, part.move).treaty) : []
        laws = candidates.length === parts.length ? [] : candidates
        const kept = parts.map((_, i) => i).filter((i) => !laws.includes(parts[i]!))
        const treatyParts = kept.map((i) => parts[i]!)
        const treatyResult = laws.length === 0 ? result : restrictParts(result, kept)
        // The political price of a defeat, and the refusal a second vote must answer.
        state = defeat(state, treatyResult, foundingAsks(from, laws.length === 0 ? move : summed(treatyParts)), parliamentary, NO_CRISIS_FOUNDING, objectionOf(treatyResult, treatyParts.map((part) => foundingAsks(from, part.move))))
        if (laws.length > 0) {
          // Signed in the Council: what the laws cost each people, as any law does.
          const lawMove = summed(laws)
          const lawTo = applyMove(from, lawMove)
          const next = { ...state.support }
          for (const v of result.votes) next[v.polity] = Math.max(0, Math.min(100, (next[v.polity] ?? 0) - foundingCosts(state, v.polity, from, lawMove).total))
          state = { ...state, support: next }
          standing = lawTo
          const main = proposal.effective ?? year + 1
          const staged = new Set((proposal.stages ?? []).flatMap((st) => Object.keys(st.move)))
          const rest = Object.fromEntries(Object.entries(lawMove).filter(([k]) => !staged.has(k))) as FoundingMove
          const stages = (proposal.stages ?? []).filter((st) => Object.keys(st.move).some((k) => k in lawMove))
          signed.push({ effective: main, move: rest }, ...stages)
          if (foundedIn === null) foundedIn = main
        }
        const wants = proposal.onRefusal === 'revote' || proposal.onRefusal === 'optOut'
        const asParts = treatyParts.map((part) => ({ id: part.id ?? 'whole', move: () => BEFORE_MAASTRICHT }))
        const concession = wants && attempt === 0 ? concessionOf(asParts, treatyResult, false, parliamentary) : null
        if (concession !== null) {
          const left = concession.drop === null ? treatyParts : treatyParts.filter((_, i) => i !== concession.drop)
          revote = { dropped: concession.drop === null ? null : (treatyParts[concession.drop]?.id ?? null), parliamentary: concession.parliamentary }
          // Nothing left to put once the part refused is dropped: the laws already stand.
          if (left.length > 0) revotes.push({ proposal: { ...proposal, year: year + 1, parts: left, move: summed(left), parliamentary: concession.parliamentary }, index })
          else revote = undefined
        }
      }
      if (passes) {
        const optOuts = [...withAdvance.optOuts, ...granted.map((id) => ({ polity: id, lever: 'nationalCurrency' as const }))]
        const next = { ...state.support }
        for (const v of result.votes) {
          if (granted.includes(v.polity)) continue
          next[v.polity] = Math.max(0, Math.min(100, (next[v.polity] ?? 0) - v.cost - (v.yes ? 0 : SUPPORT.outvoted)))
        }
        state = { ...state, optOuts, support: next, qualifiedMajority: state.qualifiedMajority || move.adoptsMajority === true || (to.political && !from.political) }
        standing = to
        const main = proposal.effective ?? year + 1
        const staged = new Set((proposal.stages ?? []).flatMap((st) => Object.keys(st.move)))
        const rest = Object.fromEntries(Object.entries(move).filter(([k]) => !staged.has(k))) as FoundingMove
        const stages = (proposal.stages ?? []).filter((st) => Object.keys(st.move).some((k) => k in move))
        signed.push({ effective: main, move: rest }, ...stages)
        if (foundedIn === null) foundedIn = main
      }
      steps.push({
        index,
        year,
        attempt,
        before,
        from,
        to,
        result,
        granted,
        passed: passes,
        after: state,
        parts: parts.map((p) => p.id ?? 'whole'),
        ...barred,
        ...(revote === undefined ? {} : { revote }),
        ...(laws.length === 0 ? {} : { laws: laws.map((p) => p.id ?? 'whole') }),
      })
    }

    if (opening) break
    // Those out of the band float this year.
    for (const o of state.optOuts) {
      const economy = foundingEconomyOf(o.polity)
      if (economy === null || economy === 'rest') continue
      const spans = (outOfBand[economy] ??= [])
      const last = spans.at(-1)
      if (last !== undefined && last[1] >= year - 1) last[1] = year
      else spans.push([year, year])
    }

    // The year is lived.
    const outcome = runFounding(choices(year), year)
    const lived = asAreaYear(outcome, year)
    const previous = asAreaYear(outcome, year - 1)
    state = liveYear(state, weighing(year), lived === undefined ? null : { year: lived, previous }, [])
    const votes = exitVotes(state, `${seed}:founding`)
    state = applyExits(state, votes)
    support.push({ year: year + 1, support: { ...state.support } })
  }

  // The founding road plays its stops to 1990; its economy runs on to 1998 on what stands. A currency
  // floating outside the band when the road stops floats on: it used to rejoin the band in 1991 by
  // default, so the drachma, the peseta and the pound were tied to the mark for 1991–98 and Greece's
  // disinflation in those years (never in the record) became the euro years' inheritance (QUESTIONS #71).
  const open = choices(FOUNDING_LAST_YEAR)
  const final: FoundingChoices = {
    ...open,
    outOfBand: Object.fromEntries(
      Object.entries(open.outOfBand ?? {}).map(([k, spans]) => [k, (spans ?? []).map(([a, b]) => [a, b >= lastYear ? FOUNDING_LAST_YEAR : b] as const)]),
    ),
  }
  const outcome = runFounding(final, FOUNDING_LAST_YEAR)
  return {
    steps,
    choices: final,
    outcome,
    support,
    final: state,
    standing,
    architecture: {
      ...BEFORE_MAASTRICHT,
      nationalCurrency: standing.policy.money === 'single' ? 0 : 1,
      politicalUnion: standing.political ? 1 : 0,
    },
    refusedEntry: POLITIES.filter((p) => p.joins <= 1990 && !state.members.includes(p.id)).map((p) => p.id),
    verdict: foundingVerdict(outcome),
  }
}


/** What was proposed, at its dates (the EDC fell in the French Assembly in 1954). */
export const HISTORY_FOUNDING_PROPOSALS: readonly FoundingProposal[] = [
  { year: 1951, move: { trade: 1 }, effective: 1952 },
  { year: 1954, move: { political: true } },
  { year: 1957, move: { trade: 3 }, effective: 1958 },
  { year: 1962, move: { cap: 2 } },
  { year: 1972, move: { money: 'band' } },
  { year: 1975, move: { cohesion: 1 } },
  { year: 1979, move: { money: 'anchored' } },
  // The Single Act, a modest treaty: majority voting for the market, the market whole in 1993.
  { year: 1986, move: { marketMajority: true, trade: 4 }, effective: 1993, parliamentary: true, onRefusal: 'revote' },
  // 1988, by the Council: capital freed from 1990 (the directive), the funds doubled (the Delors package).
  { year: 1988, move: { capitalFree: true, cohesion: 2 }, effective: 1990 },
]

/** The union history had built by 1990: what a run starting at Maastricht inherits. */
export const HISTORY_1990: FoundingStanding = {
  policy: { trade: 3, cap: 2, money: 'anchored', capitalFree: true, cohesion: 2, competition: true },
  political: false,
}

/**
 * Sovereignty the founding union stands on, in tenths (the single currency is
 * counted with the euro's own lever, not here).
 */
export function foundingTenths(standing: FoundingStanding): number {
  const { policy } = standing
  const T = FOUNDING_TENTHS
  let tenths = T.trade.slice(1, policy.trade + 1).reduce((s, t) => s + t, 0)
  tenths += T.cap.slice(1, policy.cap + 1).reduce((s, t) => s + t, 0)
  if (policy.money !== 'single') tenths += T.money[policy.money]
  else if (policy.independent === true) tenths += T.independent
  if (policy.capitalFree) tenths += T.capitalFree
  if (policy.competition === true) tenths += T.competition
  return tenths
}

/** The most the founding levers can ask, in tenths (without the currency). */
export const FOUNDING_MAX_TENTHS = foundingTenths({
  policy: { trade: 4, cap: 2, money: 'anchored', capitalFree: true, cohesion: 2, competition: true },
  political: false,
}) + FOUNDING_TENTHS.independent

/**
 * The rung of Balassa's ladder the founding union stands on (-1: national
 * markets). Balassa's ladder is economic: each rung presupposes the ones below
 * it, and its top is political union over a fiscal and monetary one. A
 * European government signed over coal and steel (the defence community's
 * road) climbs no economic rung: before 1991 the founding economy has no
 * federal budget, so the ladder stops at monetary union. It used to read
 * "Political union" after coal and steel and the army (QUESTIONS #58). The
 * sovereignty gauge carries the government's price.
 */
export function foundingRung(standing: FoundingStanding): number {
  if (standing.policy.money === 'single') return 3
  return [-1, -0.5, 0, 2, 2.3][standing.policy.trade] ?? -1
}
