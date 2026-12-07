/**
 * What limits the player in "Build Europe": the support of the peoples and
 * their governments (CAMPAGNE-EUROPE part 4).
 *
 * The player proposes; the states and peoples ratify. This module is the
 * second half of that sentence. It holds one support gauge per country,
 * computed and never written by hand, and the rules that turn it into a yes
 * or a no:
 *
 *   - Every reform costs support, most where a country gives up the most
 *     sovereignty (its temperament) or pays the most (its place in the
 *     budget). The sovereignty a step costs is the architecture's own price
 *     (`architecture.ts`), so the two can never disagree.
 *   - Support rises with results and falls with slumps (Scharpf's output
 *     legitimacy), with austerity imposed from outside, and with transfers
 *     paid for others. It is read from the economy of *your* Europe
 *     (`history.ts`), year by year.
 *   - The further the union stands from what a people wants, the lower its
 *     support settles; the larger and the more varied the union, the dearer
 *     every common decision (Alesina and Spolaore 1997). Qualified-majority
 *     voting lets ordinary laws pass without unanimity — at a price in
 *     sovereignty, and in resentment where a country is outvoted.
 *   - Crises open windows: a reform that answers the crisis just lived costs
 *     half (the union "fails forward": Jones, Kelemen and Meunier 2016). A
 *     crisis blamed on some members does not open the purse: money pooled
 *     for it costs the payers double, which is why common debt was refused
 *     in 2010 and agreed in 2020 (QUESTIONS #42, the player's answer).
 *   - The more the union has already built, the less a political union asks
 *     of anyone (Monnet's concrete achievements first; Haas's spillover).
 *   - A big treaty is ratified country by country, by parliament or by
 *     referendum. When one says no: give up, vote again a year later with
 *     guarantees (Ireland, 2002 and 2009), or grant an opt-out (Denmark, the
 *     United Kingdom) — the treaty passes and that country stays out of it.
 *     A big country cannot be left out: a French no sinks the treaty.
 *   - A people whose support collapses holds an exit referendum (2016).
 *
 * The countries here are the union's, not only the euro area's: the United
 * Kingdom and Denmark are in (CAMPAGNE-EUROPE part 5). Each reads its economy
 * from the member of `history.ts` that carries it; the two outside the
 * currency model read the area's cycle (QUESTIONS #45).
 *
 * Every parameter is chosen, not estimated, and says what it stands for. The
 * draws are seeded (`hashUnit`): a seed replays the same ratifications.
 *
 * Pure. No React, no network.
 */

import { hashUnit } from '../rng/prng.ts'
import { VERDICT_PRICES, verdict } from './strategies.ts'
import {
  LEVERS,
  NO_ARCHITECTURE,
  ladderPosition,
  sovereigntyCost,
  type Architecture,
  type Lever,
} from './architecture.ts'
import {
  FIRST_YEAR,
  HISTORY_MEMBERS,
  LAST_YEAR,
  runHistory,
  type AreaYear,
  type ArchitectureTimeline,
  type HistoryChoices,
  type HistoryMemberId,
  type HistoryOutcome,
  type ShockHistory,
  HISTORICAL_SHOCKS,
} from './history.ts'

export type PolityId =
  | 'de' | 'fr' | 'it' | 'es' | 'nl' | 'be' | 'ie' | 'pt' | 'gr' | 'at' | 'fi' | 'dk' | 'uk' | 'east'

export interface Polity {
  readonly id: PolityId
  readonly name: string
  /** Population, millions, around 2000: the weight of its vote in the Council. */
  readonly population: number
  /** The year it joined the Community (the record). */
  readonly joins: number
  /** The member of the currency model that carries its economy, or none. */
  readonly economy: HistoryMemberId | null
  /**
   * From -1 (federalist) to +1 (attached to its sovereignty). The one trait
   * written by hand, from the record: the Benelux and Italy at one end, the
   * United Kingdom and Denmark at the other (CAMPAGNE-EUROPE part 4).
   */
  readonly temperament: number
  /**
   * Puts a big treaty to its people: 'always' where the constitution requires
   * it (Ireland, Denmark), 'by choice' where governments have chosen to
   * (France in 1992 and 2005, the Netherlands in 2005) — and may choose not to
   * for a modest treaty (Lisbon went through their parliaments).
   */
  readonly referendum: 'always' | 'by choice' | 'never'
  /**
   * From -1 (draws from the common budget) to +1 (pays into it): the net
   * positions of the 1990s and 2000s, rounded.
   */
  readonly payer: number
}

/**
 * The union. 'east' is the 2004 enlargement as one country, whose economy the
 * currency model carries with the Baltic states; Belgium, Ireland, Portugal,
 * Austria and Finland share the model's "rest of the area".
 */
export const POLITIES: readonly Polity[] = [
  { id: 'de', name: 'Germany', population: 82, joins: 1957, economy: 'de', temperament: -0.3, referendum: 'never', payer: 1 },
  { id: 'fr', name: 'France', population: 60, joins: 1957, economy: 'fr', temperament: 0.35, referendum: 'by choice', payer: 0.4 },
  { id: 'it', name: 'Italy', population: 57, joins: 1957, economy: 'it', temperament: -0.6, referendum: 'never', payer: 0.1 },
  { id: 'nl', name: 'the Netherlands', population: 16, joins: 1957, economy: 'nl', temperament: -0.1, referendum: 'by choice', payer: 0.9 },
  { id: 'be', name: 'Belgium', population: 10, joins: 1957, economy: 'rest', temperament: -0.7, referendum: 'never', payer: 0.3 },
  { id: 'uk', name: 'Britain', population: 59, joins: 1973, economy: null, temperament: 1, referendum: 'never', payer: 0.6 },
  { id: 'dk', name: 'Denmark', population: 5, joins: 1973, economy: null, temperament: 0.8, referendum: 'always', payer: 0.5 },
  { id: 'ie', name: 'Ireland', population: 4, joins: 1973, economy: 'rest', temperament: 0, referendum: 'always', payer: -0.6 },
  { id: 'gr', name: 'Greece', population: 11, joins: 1981, economy: 'gr', temperament: 0.1, referendum: 'never', payer: -1 },
  { id: 'es', name: 'Spain', population: 40, joins: 1986, economy: 'es', temperament: -0.4, referendum: 'never', payer: -0.6 },
  { id: 'pt', name: 'Portugal', population: 10, joins: 1986, economy: 'rest', temperament: -0.3, referendum: 'never', payer: -0.8 },
  { id: 'at', name: 'Austria', population: 8, joins: 1995, economy: 'rest', temperament: 0.3, referendum: 'never', payer: 0.6 },
  { id: 'fi', name: 'Finland', population: 5, joins: 1995, economy: 'rest', temperament: 0.2, referendum: 'never', payer: 0.4 },
  { id: 'east', name: 'the East', population: 74, joins: 2004, economy: 'east', temperament: 0.3, referendum: 'never', payer: -1 },
]

/** Model parameters — chosen, not estimated. */
export const SUPPORT = {
  /** Support a people gives a union that asks nothing of it, by temperament. */
  base: 72,
  temperamentWeight: 20,
  /** Support points one tenth of a rung of sovereignty costs a neutral people. */
  pointsPerTenth: 0.7,
  /** How much more a sovereigntist feels it, per unit of temperament. */
  sovereignFeel: 0.6,
  /** Giving up one's currency: one rung of Balassa's ladder, in tenths. */
  euroTenths: 10,
  /** Majority voting on ordinary laws, in tenths. */
  majorityTenths: 3,
  /** Per member beyond six: every common decision gets dearer (Alesina and Spolaore). */
  sizeCost: 0.02,
  /**
   * Where support settles, per point of sovereignty standing above what a
   * people wants: the union's distance from it, felt every year.
   */
  standingDrag: 0.35,
  /** Each year, support moves this far back toward where it settles. */
  reversion: 0.15,
  /**
   * Results (Scharpf): points per output-gap point, per point the gap
   * improved or worsened (people feel the direction as much as the level),
   * and per point of new unemployment.
   */
  gapFeel: 0.4,
  turnFeel: 0.8,
  joblessFeel: 1.0,
  /** An exit referendum is once in a generation. */
  exitInterval: 15,
  /** A programme's conditions, imposed from outside, per year. */
  programme: 6,
  /** Austerity a market forces, or a rule imposes in a slump, per year. */
  austerity: 2,
  /** Per point of transfer paid for others (losses weigh more than gains). */
  paidFeel: 2.5,
  receivedFeel: 1,
  /** A country outvoted under majority voting. */
  outvoted: 3,
  /**
   * A ratification by parliament: the support where it is a coin toss, and
   * its spread. Low: no European treaty has ever been lost in a national
   * parliament for good — it is referendums that sink treaties.
   */
  parliament: { threshold: 25, spread: 5 },
  /** A referendum asks the people, not their government. */
  referendum: { threshold: 50, spread: 4 },
  /** Governments in the Council say yes above this. */
  council: 40,
  /** A crisis window halves what the reform answering it costs. */
  window: 0.5,
  /** A country larger than this share of the union cannot be left out. */
  optOutCeiling: 0.1,
  /** Guarantees before a second vote cut the blocker's cost this much. */
  guarantees: 0.7,
  /** Exit: below this for two years, a referendum; and where leaving is a coin toss. */
  exitTrigger: 36,
  exitEven: 32,
  exitSpread: 3,
  /**
   * What leaving a currency adds to leaving a union, in support points: the
   * debt redenominated, the bank run before the new money, the devaluation
   * (the exit cost of the course). Greeks kept about seven in ten for the
   * euro at the worst of 2015; the British, outside it, had no such lock.
   */
  euroLock: 20,
  /**
   * An enlargement, per unit of the newcomer's share of the union: what the
   * incumbents give up — the budget shared with poorer members (payers pay,
   * receivers lose their funds) and free movement (felt by sovereigntists).
   */
  enlargement: 30,
} as const

/** Money each step of a lever moves, per unit of a country's payer position. */
const MONEY: Partial<Record<Lever, (level: number) => number>> = {
  federalBudget: () => 4,
  commonDebt: () => 4,
  unemploymentReinsurance: () => 3,
  structuralFunds: () => 2,
  bankingUnion: (level) => (level === 3 ? 3 : 0),
  lastResort: () => 2,
  // Rules are the payers' guarantee and the debtors' constraint.
  fiscalRules: () => -2,
}

/**
 * Public social spending, % of GDP, around 1990 (rounded, OECD SOCX; the
 * East has no 1990 series and stands under 20 %, as the course gives it):
 * where each people's welfare state stands against its partners' — the
 * Nordic and continental models above, the liberal and Mediterranean below
 * (Esping-Andersen).
 */
export const SOCIAL_SPENDING: Readonly<Record<PolityId, number>> = {
  de: 21, fr: 25, it: 20, es: 20, nl: 25, be: 25, ie: 17, pt: 12, gr: 16, at: 23, fi: 24, dk: 25, uk: 16, east: 17,
}

/**
 * A social chapter: common minimum standards at work (hours, health and
 * safety, consultation, equal treatment), voted by majority — the 1989
 * Charter, Maastricht's protocol without Britain, written into the treaty for
 * all at Amsterdam (1997). Minimum harmonisation: the floor is the
 * participants' average (weighted by population), it binds only those below
 * it, and those above keep their own (non-regression).
 *
 *   - Below the floor, a people gives something up: a cost edge, and labour
 *     law written in common, which a sovereigntist feels more.
 *   - Above it, a people gains: a partner can no longer undercut its
 *     standards (the race to the bottom, Sinn 2003).
 *
 * It moves support, not output: the standards are minima most members
 * already met, and the model has no measured gain or loss in growth or jobs
 * to give them (the course's own question: social Europe, a utopia?).
 * `feel` is chosen, not estimated: support points per point of GDP of social
 * spending between a people and the floor (QUESTIONS #56).
 */
export const SOCIAL = { feel: 0.25 } as const

/** A social chapter put to the vote: who stays out of it in advance (Britain, 1992). */
export interface SocialMove {
  readonly out: readonly PolityId[]
}

/** Who takes part in a social chapter. */
export function socialParticipants(state: PolityState, social: SocialMove): PolityId[] {
  return state.members.filter((id) => !social.out.includes(id))
}

/** The floor a social chapter sets: its participants' social spending, weighted by population. */
export function socialFloor(state: PolityState, social: SocialMove): number {
  const who = socialParticipants(state, social)
  const weight = weightOf(who)
  return weight === 0 ? 0 : who.reduce((sum, id) => sum + polity(id).population * SOCIAL_SPENDING[id], 0) / weight
}

/** The support a country gives up for a social chapter (negative: it gains). */
export function socialCost(state: PolityState, id: PolityId, social: SocialMove): number {
  if (!socialParticipants(state, social).includes(id)) return 0
  const below = socialFloor(state, social) - SOCIAL_SPENDING[id]
  if (below <= 0) return SOCIAL.feel * below
  const feel = 1 + SUPPORT.sovereignFeel * polity(id).temperament
  const size = 1 + SUPPORT.sizeCost * Math.max(0, state.members.length - 6)
  return SOCIAL.feel * below * feel * size
}

/** Levers that belong to the whole union, the single market's; the rest are the euro area's. */
const UNION_LEVERS: readonly Lever[] = ['mobility', 'structuralFunds', 'wageFloor', 'politicalUnion', 'nationalCurrency']

/** The kinds of crisis the economy can show (`crisisWindow`). */
export type CrisisKind = 'currency' | 'banking' | 'sovereign' | 'recession' | 'inflation'

export interface CrisisWindow {
  readonly kinds: readonly CrisisKind[]
  /**
   * Blamed on some members (their banks, their debts), not on fate: money
   * pooled for it is a transfer to them in the payers' eyes.
   */
  readonly blamed: boolean
}

export const NO_CRISIS: CrisisWindow = { kinds: [], blamed: false }

/** The crises each lever answers: where the union fails forward. */
const ANSWERS: Readonly<Record<Lever, readonly CrisisKind[]>> = {
  bankingUnion: ['banking', 'sovereign'],
  lastResort: ['sovereign', 'inflation'],
  fiscalRules: ['sovereign'],
  commonDebt: ['recession', 'inflation', 'sovereign'],
  federalBudget: ['recession', 'sovereign'],
  unemploymentReinsurance: ['recession', 'banking', 'sovereign'],
  structuralFunds: [],
  mobility: [],
  wageFloor: [],
  politicalUnion: ['currency', 'banking', 'sovereign', 'recession', 'inflation'],
  nationalCurrency: ['currency'],
}

/**
 * Currency crises before the model's economy starts: the EMS storm of
 * September 1992 to August 1993, met at the 1993 stop (Maastricht was signed
 * in February 1992, before it).
 */
const EARLY_CRISES: Readonly<Record<number, CrisisWindow>> = {
  1993: { kinds: ['currency'], blamed: false },
}

export interface OptOut {
  readonly polity: PolityId
  readonly lever: Lever
}

export interface PolityState {
  readonly year: number
  /** One gauge per member of the union, 0–100. */
  readonly support: Readonly<Partial<Record<PolityId, number>>>
  readonly members: readonly PolityId[]
  readonly left: readonly PolityId[]
  readonly optOuts: readonly OptOut[]
  readonly qualifiedMajority: boolean
  /** Consecutive years under the exit trigger. */
  readonly lowYears: Readonly<Partial<Record<PolityId, number>>>
  /** The year of each country's last exit referendum. */
  readonly exitVoted: Readonly<Partial<Record<PolityId, number>>>
  /** The countries bound by a social chapter, once one is signed. */
  readonly social?: readonly PolityId[]
}

const polity = (id: PolityId): Polity => {
  const found = POLITIES.find((p) => p.id === id)
  if (found === undefined) throw new Error(`Unknown country ${id}`)
  return found
}

/**
 * What one country gives up when another joins (part 2, the 2004 stop:
 * widen or deepen first): its share of the budget, and free movement.
 */
export function enlargementCost(state: PolityState, incumbent: PolityId, newcomer: PolityId): number {
  const inc = polity(incumbent)
  const share = polity(newcomer).population / (weightOf(state.members) + polity(newcomer).population)
  const budget = Math.abs(inc.payer) * Math.max(0, -polity(newcomer).payer)
  return SUPPORT.enlargement * share * (budget + Math.max(0, inc.temperament)) / 2
}

/** The countries in the euro this year: members of the union, the currency in force, no opt-out, admitted. */
export function euroMembers(state: PolityState, architecture: Architecture, year: AreaYear | undefined): PolityId[] {
  if (architecture.nationalCurrency === 1 || year === undefined) return []
  return state.members.filter((id) => {
    if (hasOptOut(state, id, 'nationalCurrency')) return false
    const economy = polity(id).economy
    if (economy === null) return false
    return year.members.find((m) => m.id === economy)?.inArea ?? false
  })
}

/** Where a people's support settles under a union that asks nothing of it. */
export function baseSupport(id: PolityId): number {
  return SUPPORT.base - SUPPORT.temperamentWeight * polity(id).temperament
}

/** The union on 1 January of `year`, before anyone has proposed anything. */
export function initialPolity(year: number, refusedEntry: readonly PolityId[] = []): PolityState {
  const members = POLITIES.filter((p) => p.joins <= year && !refusedEntry.includes(p.id)).map((p) => p.id)
  return {
    year,
    support: Object.fromEntries(members.map((id) => [id, baseSupport(id)])),
    members,
    left: [],
    optOuts: [],
    qualifiedMajority: false,
    lowYears: {},
    exitVoted: {},
  }
}

export function hasOptOut(state: PolityState, id: PolityId, lever: Lever): boolean {
  return state.optOuts.some((o) => o.polity === id && o.lever === lever)
}

/** Whether a country takes part in a lever: euro-area levers are for the euro's members. */
export function takesPart(state: PolityState, id: PolityId, lever: Lever, architecture: Architecture): boolean {
  if (!state.members.includes(id) || hasOptOut(state, id, lever)) return false
  if (UNION_LEVERS.includes(lever) || architecture.nationalCurrency === 1) return true
  return !hasOptOut(state, id, 'nationalCurrency')
}

/** Sovereignty one step of a lever costs, in tenths (`architecture.ts` is the price list). */
export function tenthsOf(lever: Lever, level: number): number {
  if (lever === 'nationalCurrency') return SUPPORT.euroTenths
  const at = (l: number) => sovereigntyCost({ ...NO_ARCHITECTURE, [lever]: l })
  return at(level) - at(level - 1)
}

/** How far the union has come, 0 to 1, on Balassa's ladder. */
export function depthOf(architecture: Architecture): number {
  return Math.min(1, Math.max(0, ladderPosition(architecture) / 5))
}

/** What a political union asks, by how much has already been built (Monnet, Haas). */
function eraFactor(architecture: Architecture): number {
  return 1.5 - depthOf(architecture)
}

const answers = (lever: Lever, window: CrisisWindow): boolean =>
  ANSWERS[lever].some((kind) => window.kinds.includes(kind))

export interface CostContext {
  readonly window: CrisisWindow
  /** Countries in the union. */
  readonly size: number
  /** Guarantees given before a second vote. */
  readonly guaranteed?: boolean
}

/**
 * The support a country gives up for one move, in points (negative: it
 * gains). Steps up cost; steps back return half; adopting majority voting
 * costs its sovereignty.
 */
export function reformCost(
  state: PolityState,
  id: PolityId,
  from: Architecture,
  to: Architecture,
  context: CostContext,
  adoptsMajority = false,
): number {
  const p = polity(id)
  const feel = 1 + SUPPORT.sovereignFeel * p.temperament
  const size = 1 + SUPPORT.sizeCost * Math.max(0, context.size - 6)
  let total = 0
  for (const lever of LEVERS) {
    if (!takesPart(state, id, lever, to)) continue
    // The euro is the step down from 1 to 0 on `nationalCurrency`.
    const before = lever === 'nationalCurrency' ? 1 - from[lever] : from[lever]
    const after = lever === 'nationalCurrency' ? 1 - to[lever] : to[lever]
    const [low, high] = after > before ? [before, after] : [after, before]
    for (let level = low + 1; level <= high; level += 1) {
      let sovereignty = SUPPORT.pointsPerTenth * tenthsOf(lever, level) * feel * size
      if (lever === 'politicalUnion') sovereignty *= eraFactor(from)
      let money = (MONEY[lever]?.(level) ?? 0) * p.payer
      if (answers(lever, context.window)) {
        const pooled = (MONEY[lever]?.(level) ?? 0) > 0
        if (context.window.blamed && pooled) {
          // A crisis blamed on some: the purse stays shut, and opening it
          // looks like paying for them.
          money *= money > 0 ? 2 : 1
        } else {
          const relief = lever === 'politicalUnion' ? 0.75 : SUPPORT.window
          sovereignty *= relief
          money *= relief
        }
      }
      const step = sovereignty + money
      total += after > before ? step : -0.5 * step
    }
  }
  if (adoptsMajority && !state.qualifiedMajority) {
    total += SUPPORT.pointsPerTenth * SUPPORT.majorityTenths * feel * size
  }
  return context.guaranteed === true ? total * SUPPORT.guarantees : total
}

/**
 * A constitutional treaty: one that touches the currency, a government above
 * the nations, majority voting or a federal budget. Only these go to the
 * peoples; every other treaty goes through the parliaments (the 2020 recovery
 * fund did, everywhere).
 */
export function isConstitutional(from: Architecture, to: Architecture, adoptsMajority = false): boolean {
  return (
    adoptsMajority ||
    from.nationalCurrency !== to.nationalCurrency ||
    from.politicalUnion !== to.politicalUnion ||
    to.federalBudget > from.federalBudget
  )
}

/** A big treaty goes to every country; an ordinary law to the Council. */
export function isTreaty(from: Architecture, to: Architecture, adoptsMajority = false): boolean {
  if (adoptsMajority) return true
  if (from.nationalCurrency !== to.nationalCurrency || from.politicalUnion !== to.politicalUnion) return true
  if (to.federalBudget > from.federalBudget) return true
  return sovereigntyCost(to) - sovereigntyCost(from) >= 4
}

/** Who has a say on a move: everyone for the union's levers, the euro's members for its own. */
export function participants(state: PolityState, from: Architecture, to: Architecture, adoptsMajority = false, social: SocialMove | null = null): PolityId[] {
  const moved = LEVERS.filter((lever) => from[lever] !== to[lever])
  const unionWide = adoptsMajority || social !== null || moved.some((lever) => UNION_LEVERS.includes(lever)) || to.nationalCurrency === 1
  return state.members.filter((id) => unionWide || !hasOptOut(state, id, 'nationalCurrency'))
}

export type Method = 'parliament' | 'referendum' | 'council'

export interface CountryOdds {
  readonly polity: PolityId
  readonly method: Method
  readonly cost: number
  readonly supportAfter: number
  /** Chance of a yes. A Council vote is known in advance: 0 or 1. */
  readonly odds: number
}

const logistic = (x: number) => 1 / (1 + Math.exp(-x))

/** The real chances, country by country (shown on medium; CAMPAGNE-EUROPE part 7). */
export function ratificationOdds(
  state: PolityState,
  from: Architecture,
  to: Architecture,
  window: CrisisWindow,
  adoptsMajority = false,
  guaranteed: readonly PolityId[] = [],
  parliamentary = false,
  social: SocialMove | null = null,
): CountryOdds[] {
  const kind: VoteKind = { treaty: isTreaty(from, to, adoptsMajority), constitutional: isConstitutional(from, to, adoptsMajority), parliamentary }
  const who = participants(state, from, to, adoptsMajority, social)
  return oddsFor(
    state,
    who.map((id) => ({
      polity: id,
      cost:
        reformCost(state, id, from, to, { window, size: state.members.length, guaranteed: guaranteed.includes(id) }, adoptsMajority) +
        (social === null ? 0 : socialCost(state, id, social) * (guaranteed.includes(id) ? SUPPORT.guarantees : 1)),
    })),
    kind,
  )
}

/** What kind of vote a move goes to. */
export interface VoteKind {
  /** A treaty goes to every country; otherwise the Council votes. */
  readonly treaty: boolean
  /** A constitutional treaty may go to the peoples. */
  readonly constitutional: boolean
  /** A modest treaty: governments that may choose ratify through parliament. */
  readonly parliamentary: boolean
}

/** The chances of a yes, country by country, for any move whose cost to each is known. */
export function oddsFor(state: PolityState, costs: ReadonlyArray<{ readonly polity: PolityId; readonly cost: number }>, kind: VoteKind): CountryOdds[] {
  const { treaty, constitutional, parliamentary } = kind
  return costs.map(({ polity: id, cost }) => {
    const supportAfter = (state.support[id] ?? 0) - cost
    if (!treaty) {
      // A government votes its interest: what costs it nothing it does not
      // block, however sour its people are; the rest needs their support.
      const yes = cost <= 0 || supportAfter >= SUPPORT.council
      return { polity: id, method: 'council', cost, supportAfter, odds: yes ? 1 : 0 }
    }
    const asks = polity(id).referendum
    const method: Method =
      constitutional && (asks === 'always' || (asks === 'by choice' && !parliamentary)) ? 'referendum' : 'parliament'
    const rule = method === 'referendum' ? SUPPORT.referendum : SUPPORT.parliament
    const odds = logistic((supportAfter - rule.threshold) / rule.spread)
    // A government whips its majority for a treaty that pays its country.
    return { polity: id, method, cost, supportAfter, odds: method === 'parliament' && cost <= 0 ? Math.max(odds, 0.95) : odds }
  })
}

export interface Ratification {
  readonly year: number
  readonly treaty: boolean
  readonly votes: ReadonlyArray<CountryOdds & { readonly yes: boolean }>
  /** Countries whose no blocks it (none under majority voting for a law that has its majority). */
  readonly blockers: readonly PolityId[]
  readonly passed: boolean
}

const weightOf = (ids: readonly PolityId[]) => ids.reduce((sum, id) => sum + polity(id).population, 0)

/** Puts a move to the vote. `attempt` separates a second vote's draws from the first's. */
export function ratify(
  state: PolityState,
  from: Architecture,
  to: Architecture,
  window: CrisisWindow,
  seed: string,
  options: {
    readonly adoptsMajority?: boolean
    readonly attempt?: number
    readonly guaranteed?: readonly PolityId[]
    /** A modest treaty: governments that may choose ratify through parliament. */
    readonly parliamentary?: boolean
    /** A social chapter in the package. */
    readonly social?: SocialMove | null
  } = {},
): Ratification {
  const adoptsMajority = options.adoptsMajority ?? false
  const treaty = isTreaty(from, to, adoptsMajority)
  const odds = ratificationOdds(state, from, to, window, adoptsMajority, options.guaranteed ?? [], options.parliamentary ?? false, options.social ?? null)
  return voteOn(state, odds, treaty, seed, options.attempt ?? 0)
}

/** The share of the votes a law needs under majority voting. */
export const QUALIFIED_SHARE = 0.65

/** Draws the votes on chances already computed (seeded), and counts them. */
export function voteOn(state: PolityState, odds: readonly CountryOdds[], treaty: boolean, seed: string, attempt = 0): Ratification {
  const options = { attempt }
  const votes = odds.map((o) => ({
    ...o,
    yes: o.method === 'council' ? o.odds === 1 : hashUnit(seed, 'ratify', state.year, options.attempt ?? 0, o.polity) < o.odds,
  }))
  const noes = votes.filter((v) => !v.yes).map((v) => v.polity)
  if (!treaty && state.qualifiedMajority) {
    const yesWeight = weightOf(votes.filter((v) => v.yes).map((v) => v.polity))
    const passed = yesWeight >= QUALIFIED_SHARE * weightOf(votes.map((v) => v.polity)) - 1e-9
    return { year: state.year, treaty, votes, blockers: passed ? [] : noes, passed }
  }
  return { year: state.year, treaty, votes, blockers: noes, passed: noes.length === 0 }
}

/** Whether a country is small enough to be left out of a treaty rather than sink it. */
export function canOptOut(state: PolityState, id: PolityId): boolean {
  return polity(id).population <= SUPPORT.optOutCeiling * weightOf(state.members) + 1e-9
}

/** The levers a country stays out of when it is granted an opt-out from this move. */
export function optOutLevers(from: Architecture, to: Architecture): Lever[] {
  return LEVERS.filter((lever) => (lever === 'nationalCurrency' ? to[lever] < from[lever] : to[lever] > from[lever]))
}

/**
 * Signs a move that passed: every participant pays its cost (an opt-out pays
 * nothing, it stays out); a country outvoted under majority voting resents
 * it. Returns the new state.
 */
export function signMove(
  state: PolityState,
  from: Architecture,
  to: Architecture,
  window: CrisisWindow,
  result: Ratification,
  grantOptOuts: readonly PolityId[] = [],
  adoptsMajority = false,
  social: SocialMove | null = null,
): PolityState {
  const levers = optOutLevers(from, to)
  const optOuts = [
    ...state.optOuts,
    ...grantOptOuts.flatMap((id) => levers.map((lever) => ({ polity: id, lever }))),
  ]
  const withOptOuts: PolityState = { ...state, optOuts }
  const support = { ...state.support }
  for (const vote of result.votes) {
    if (grantOptOuts.includes(vote.polity)) continue
    // A country granted an opt-out after its no stays out of the social chapter too.
    const chapter = social === null ? null : { out: [...social.out, ...grantOptOuts] }
    const cost = reformCost(withOptOuts, vote.polity, from, to, { window, size: state.members.length }, adoptsMajority) +
      (chapter === null ? 0 : socialCost(withOptOuts, vote.polity, chapter))
    support[vote.polity] = clamp((support[vote.polity] ?? 0) - cost - (vote.yes ? 0 : SUPPORT.outvoted))
  }
  // A government above the nations decides by majority: political union brings it (QUESTIONS #55).
  const federates = to.politicalUnion > from.politicalUnion
  const bound = social === null ? {} : { social: socialParticipants(state, { out: [...social.out, ...grantOptOuts] }) }
  return { ...withOptOuts, ...bound, support, qualifiedMajority: state.qualifiedMajority || adoptsMajority || federates }
}

const clamp = (value: number) => Math.max(0, Math.min(100, value))

/**
 * Sovereignty standing over a country, in support points: what it has given
 * up and still feels (federalists feel little of it).
 */
export function standingWeight(state: PolityState, id: PolityId, architecture: Architecture): number {
  const p = polity(id)
  let tenths = state.qualifiedMajority ? SUPPORT.majorityTenths : 0
  for (const lever of LEVERS) {
    if (!takesPart(state, id, lever, architecture)) continue
    const level = lever === 'nationalCurrency' ? 1 - architecture[lever] : architecture[lever]
    for (let l = 1; l <= level; l += 1) tenths += tenthsOf(lever, l)
  }
  return SUPPORT.pointsPerTenth * tenths * Math.max(0, 0.4 + p.temperament)
}

/** Where a country's support settles under the union standing today. */
export function settlesAt(state: PolityState, id: PolityId, architecture: Architecture): number {
  return baseSupport(id) - SUPPORT.standingDrag * standingWeight(state, id, architecture)
}

/** One country's year in the economy, as its people live it. */
export interface LivedYear {
  readonly gap: number
  /** This year's gap less last year's. */
  readonly turn: number
  readonly newJobless: number
  readonly programme: boolean
  readonly austerity: boolean
  /** Transfer received (+) or paid (-), output-gap points. */
  readonly transfer: number
}

function areaGapOf(year: AreaYear): number {
  const weights = new Map(HISTORY_MEMBERS.map((m) => [m.id, m.weight]))
  const members = year.members.filter((m) => m.inArea)
  const total = members.reduce((s, m) => s + (weights.get(m.id) ?? 0), 0) || 1
  return members.reduce((s, m) => s + (weights.get(m.id) ?? 0) * m.outputGap, 0) / total
}

function livedYear(
  id: PolityId,
  year: AreaYear,
  previous: AreaYear | undefined,
  architecture: Architecture,
  state: PolityState,
): LivedYear {
  const p = polity(id)
  const weights = new Map(HISTORY_MEMBERS.map((m) => [m.id, m.weight]))
  const inArea = year.members.filter((m) => m.inArea)
  const total = inArea.reduce((s, m) => s + (weights.get(m.id) ?? 0), 0) || 1
  const areaGap = inArea.reduce((s, m) => s + (weights.get(m.id) ?? 0) * m.outputGap, 0) / total
  const areaJobless = (y: AreaYear) => {
    const members = y.members.filter((m) => m.inArea)
    const w = members.reduce((s, m) => s + (weights.get(m.id) ?? 0), 0) || 1
    return members.reduce((s, m) => s + (weights.get(m.id) ?? 0) * m.unemployment, 0) / w
  }
  const own = p.economy === null ? undefined : year.members.find((m) => m.id === p.economy)
  const before = p.economy === null ? undefined : previous?.members.find((m) => m.id === p.economy)
  if (own === undefined || (!own.inArea && !own.exited && !hasOptOut(state, id, 'nationalCurrency'))) {
    // Outside the currency model: the European cycle reaches it all the same.
    const previousGap = previous === undefined ? areaGap : areaGapOf(previous)
    return {
      gap: areaGap,
      turn: areaGap - previousGap,
      newJobless: previous === undefined ? 0 : areaJobless(year) - areaJobless(previous),
      programme: false,
      austerity: false,
      transfer: 0,
    }
  }
  const inEuro = own.inArea && year.currency === 'euro'
  const programme = inEuro && own.spread > 450 && architecture.lastResort === 1
  const austerity = (inEuro && own.spread > 520 && architecture.lastResort === 0) ||
    (architecture.fiscalRules > 0 && own.outputGap < -1.5 && own.deficit > 3)
  const flow = own.inArea
    ? (0.16 * architecture.federalBudget + (own.outputGap < -1 || areaGap < -1 ? 0.12 * architecture.unemploymentReinsurance : 0)) *
        (areaGap - own.outputGap) +
      0.35 * architecture.commonDebt * Math.max(0, -areaGap) * -p.payer * 0.5
    : 0
  return {
    gap: own.outputGap,
    turn: before === undefined ? 0 : own.outputGap - before.outputGap,
    newJobless: before === undefined ? 0 : own.unemployment - before.unemployment,
    programme,
    austerity,
    transfer: takesPart(state, id, 'federalBudget', architecture) ? flow : 0,
  }
}

/** One year of support: it settles, and results, austerity and transfers move it. */
export function liveYear(
  state: PolityState,
  architecture: Architecture,
  economy: { readonly year: AreaYear; readonly previous?: AreaYear } | null,
  inEuro: readonly PolityId[] = [],
): PolityState {
  const support: Partial<Record<PolityId, number>> = {}
  for (const id of state.members) {
    const current = state.support[id] ?? baseSupport(id)
    let next = current + SUPPORT.reversion * (settlesAt(state, id, architecture) - current)
    if (economy !== null) {
      const lived = livedYear(id, economy.year, economy.previous, architecture, state)
      next += Math.max(-4, Math.min(2, SUPPORT.gapFeel * lived.gap + SUPPORT.turnFeel * lived.turn))
      next -= SUPPORT.joblessFeel * Math.max(0, lived.newJobless)
      if (lived.programme) next -= SUPPORT.programme
      else if (lived.austerity) next -= SUPPORT.austerity
      next += lived.transfer >= 0 ? SUPPORT.receivedFeel * lived.transfer : SUPPORT.paidFeel * lived.transfer
    }
    support[id] = clamp(next)
  }
  const lowYears: Partial<Record<PolityId, number>> = {}
  for (const id of state.members) {
    const lock = inEuro.includes(id) ? SUPPORT.euroLock : 0
    lowYears[id] = (support[id] ?? 100) + lock < SUPPORT.exitTrigger ? (state.lowYears[id] ?? 0) + 1 : 0
  }
  return { ...state, year: state.year + 1, support, lowYears }
}

export interface ExitVote {
  readonly year: number
  readonly polity: PolityId
  /** Chance that leaving wins. */
  readonly odds: number
  readonly leaves: boolean
}

/** The exit referendums due this year: a support under the trigger for two years. */
export function exitVotes(state: PolityState, seed: string, inEuro: readonly PolityId[] = []): ExitVote[] {
  return state.members
    .filter((id) => (state.lowYears[id] ?? 0) >= 2 && state.year - (state.exitVoted[id] ?? -Infinity) >= SUPPORT.exitInterval)
    .map((id) => {
      const lock = inEuro.includes(id) ? SUPPORT.euroLock : 0
      const odds = logistic((SUPPORT.exitEven - (state.support[id] ?? 0) - lock) / SUPPORT.exitSpread)
      return { year: state.year, polity: id, odds, leaves: hashUnit(seed, 'exit', state.year, id) < odds }
    })
}

/** Removes the countries that voted to leave; the others start counting again. */
export function applyExits(state: PolityState, votes: readonly ExitVote[]): PolityState {
  const leaving = votes.filter((v) => v.leaves).map((v) => v.polity)
  const lowYears = { ...state.lowYears }
  const exitVoted = { ...state.exitVoted }
  for (const v of votes) {
    lowYears[v.polity] = 0
    exitVoted[v.polity] = v.year
  }
  const support = { ...state.support }
  for (const id of leaving) delete support[id]
  return {
    ...state,
    members: state.members.filter((id) => !leaving.includes(id)),
    left: [...state.left, ...leaving],
    support,
    lowYears,
    exitVoted,
  }
}

/** The crises *your* Europe lived in `year` and the year before. */
export function crisisWindow(outcome: HistoryOutcome | null, year: number): CrisisWindow {
  const early = EARLY_CRISES[year]
  if (early !== undefined) return early
  if (outcome === null) return NO_CRISIS
  const weights = new Map(HISTORY_MEMBERS.map((m) => [m.id, m.weight]))
  const kindsOf = (y: AreaYear | undefined): Set<CrisisKind> => {
    const kinds = new Set<CrisisKind>()
    if (y === undefined) return kinds
    const members = y.members.filter((m) => m.inArea)
    const total = members.reduce((s, m) => s + (weights.get(m.id) ?? 0), 0) || 1
    const gap = members.reduce((s, m) => s + (weights.get(m.id) ?? 0) * m.outputGap, 0) / total
    const inflation = members.reduce((s, m) => s + (weights.get(m.id) ?? 0) * m.inflation, 0) / total
    if (members.some((m) => m.bankStress > 0.25)) kinds.add('banking')
    // Out of the euro, a debt in trouble is a currency in trouble: the
    // spread is a devaluation premium, and the crisis a currency crisis.
    if (members.some((m) => m.spread > 400)) kinds.add(y.currency === 'euro' ? 'sovereign' : 'currency')
    if (gap < -2.5) kinds.add('recession')
    if (inflation > 4) kinds.add('inflation')
    return kinds
  }
  const lastYear = outcome.years.find((y) => y.year === year - 1)
  const thisYear = outcome.years.find((y) => y.year === year)
  const before = kindsOf(lastYear)
  const now = kindsOf(thisYear)
  const list = [...new Set([...before, ...now])]
  const troubled = list.includes('banking') || list.includes('sovereign')
  // Fate is a new slump that hits every member at once with no bank failing
  // first (2020). A crisis that grew out of some members' banks or debts is
  // blamed on them (2008–12), whatever it later does to the others.
  const inArea = thisYear?.members.filter((m) => m.inArea) ?? []
  const everyone = inArea.length > 0 && inArea.every((m) => m.outputGap < -2)
  const banksFailing = inArea.some((m) => {
    const was = lastYear?.members.find((p) => p.id === m.id)?.bankStress ?? 0
    return m.bankStress - was > 0.15
  })
  const fate = now.has('recession') && !before.has('recession') && everyone && !banksFailing
  return { kinds: list, blamed: !fate && troubled }
}

// ---------------------------------------------------------------------------
// A whole road: proposals put at their stops, the economy and the support
// running between them. What the roads of part 6 are measured with.
// ---------------------------------------------------------------------------

export type OnRefusal = 'abandon' | 'optOut' | 'revote'

export interface Proposal {
  /** The stop where it is put. */
  readonly year: number
  /** The architecture it would leave standing. */
  readonly architecture: Architecture
  /**
   * Or the move, from whatever stands when it is put: a stop's reform cards
   * add to what earlier ratifications actually left (`europe.ts`).
   */
  readonly move?: (standing: Architecture) => Architecture
  /** When it takes effect (Maastricht's currency: 1999). Defaults to `year`. */
  readonly effective?: number
  readonly adoptsMajority?: boolean
  /** A modest treaty, ratified by parliament where the constitution allows. */
  readonly parliamentary?: boolean
  /** Opt-outs negotiated before the vote (the United Kingdom at Maastricht). */
  readonly optOuts?: readonly PolityId[]
  /** A social chapter in the package, and who stays out of it in advance. */
  readonly social?: SocialMove
  /** What to do if a country says no. */
  readonly onRefusal?: OnRefusal
}

/** What happened at one proposal: the state before, the vote, the state after. */
export interface RoadStep {
  readonly index: number
  readonly year: number
  readonly attempt: number
  readonly before: PolityState
  readonly from: Architecture
  readonly to: Architecture
  readonly window: CrisisWindow
  readonly result: Ratification
  readonly granted: readonly PolityId[]
  readonly passed: boolean
  readonly after: PolityState
}

export interface RoadResult {
  readonly steps: readonly RoadStep[]
  readonly choices: HistoryChoices
  readonly outcome: HistoryOutcome
  readonly ratifications: readonly Ratification[]
  readonly exitVotes: readonly ExitVote[]
  /** Support by year (1 January of the year after the one lived). */
  readonly support: ReadonlyArray<{ readonly year: number; readonly support: Readonly<Partial<Record<PolityId, number>>> }>
  readonly final: PolityState
}

/** The architecture standing before Maastricht: a common market, national currencies. */
export const BEFORE_MAASTRICHT: Architecture = { ...NO_ARCHITECTURE, nationalCurrency: 1 }

/** Members of the currency model that a country carries (for opt-outs and exits). */
const economyOf = (id: PolityId): HistoryMemberId | null => {
  const economy = polity(id).economy
  // 'rest' is shared by five countries: one of them leaving does not take it out.
  return economy === 'rest' ? null : economy
}

/**
 * Plays proposals from `start` (1 January) to `lastYear`. Deterministic for a
 * seed. The economy is rerun from 1999 on what has passed so far, so a crisis
 * is the one *your* Europe lives.
 */
export function playRoad(
  proposals: readonly Proposal[],
  seed: string,
  options: {
    readonly start?: number
    readonly startArchitecture?: Architecture
    readonly lastYear?: number
    readonly shocks?: ShockHistory
    readonly refusedEntry?: readonly PolityId[]
    readonly refusedEuro?: readonly HistoryMemberId[]
    /** Members pushed out at a stop (a Grexit), whatever their people say. */
    readonly departures?: ReadonlyArray<{ readonly member: HistoryMemberId; readonly year: number }>
    /** The union as the founding decades left it (`foundingRoad.ts`), instead of the record's. */
    readonly initialState?: PolityState
  } = {},
): RoadResult {
  const start = options.start ?? 1991
  const lastYear = options.lastYear ?? LAST_YEAR
  const shocks = options.shocks ?? HISTORICAL_SHOCKS
  const refusedEntry = options.refusedEntry ?? []
  let state = options.initialState === undefined ? initialPolity(start, refusedEntry) : { ...options.initialState, year: start }
  let standing = options.startArchitecture ?? BEFORE_MAASTRICHT
  let timeline: Array<{ from: number; architecture: Architecture }> = [{ from: start, architecture: standing }]
  const refused = new Set<HistoryMemberId>(options.refusedEuro ?? [])
  const departures: Array<{ member: HistoryMemberId; year: number }> = [...(options.departures ?? [])]
  const steps: RoadStep[] = []
  const ratifications: Ratification[] = []
  const exits: ExitVote[] = []
  const support: Array<{ year: number; support: Partial<Record<PolityId, number>> }> = []
  const pending = proposals.map((proposal, index) => ({ proposal, index })).sort((a, b) => a.proposal.year - b.proposal.year)
  const revotes: Array<{ proposal: Proposal; index: number; guaranteed: PolityId[] }> = []

  const choices = (): HistoryChoices => ({
    refused: [...refused],
    departures: [...departures],
    timeline: normalise(timeline),
  })
  const economyThrough = (year: number): HistoryOutcome | null =>
    year < FIRST_YEAR ? null : runHistory(choices(), shocks, year)

  for (let year = start; year <= lastYear; year += 1) {
    // Entries by the record, unless refused.
    for (const p of POLITIES) {
      if (p.joins === year && !refusedEntry.includes(p.id) && !state.members.includes(p.id) && !state.left.includes(p.id)) {
        const support: Partial<Record<PolityId, number>> = { ...state.support }
        for (const id of state.members) support[id] = clamp((support[id] ?? 0) - enlargementCost(state, id, p.id))
        state = { ...state, members: [...state.members, p.id], support: { ...support, [p.id]: baseSupport(p.id) } }
      }
    }
    state = { ...state, year }

    const due = [
      ...revotes.splice(0).map((r) => ({ ...r, attempt: 1 })),
      ...pending.filter((p) => p.proposal.year === year).map(({ proposal, index }) => ({ proposal, index, guaranteed: [] as PolityId[], attempt: 0 })),
    ]
    if (due.length > 0) {
      // What this year's crisis does to your Europe, before the answer.
      const window = crisisWindow(economyThrough(year), year)
      for (const { proposal, index, guaranteed, attempt } of due) {
        const from = standing
        const to = proposal.move?.(from) ?? proposal.architecture
        const adoptsMajority = proposal.adoptsMajority ?? false
        // Opt-outs negotiated in advance take effect before the vote.
        const opened = state
        const advance = proposal.optOuts ?? []
        const withAdvance: PolityState = {
          ...state,
          optOuts: [...state.optOuts, ...advance.flatMap((id) => optOutLevers(from, to).map((lever) => ({ polity: id, lever })))],
        }
        const result = ratify(withAdvance, from, to, window, seed, {
          adoptsMajority,
          attempt,
          guaranteed,
          parliamentary: proposal.parliamentary ?? false,
          social: proposal.social ?? null,
        })
        ratifications.push(result)
        let granted: PolityId[] = []
        let passes = result.passed
        // An opt-out asked for, or the guarantees of a second vote (Edinburgh,
        // 1992: Denmark's were opt-outs) for countries small enough to stay out.
        const smallBlockers = result.blockers.length > 0 && result.blockers.every((id) => canOptOut(withAdvance, id))
        if (!passes && smallBlockers && (proposal.onRefusal === 'optOut' || attempt === 1)) {
          granted = [...result.blockers]
          passes = true
        } else if (!passes && (proposal.onRefusal === 'revote' || proposal.onRefusal === 'optOut') && attempt === 0) {
          // A second vote; also what an opt-out falls back to when a blocker
          // is too big to be left out (the screen only offers what is allowed).
          revotes.push({ proposal: { ...proposal, year: year + 1 }, index, guaranteed: [...result.blockers] })
        }
        if (passes) {
          state = signMove(withAdvance, from, to, window, result, granted, adoptsMajority, proposal.social ?? null)
          standing = to
          // Never before what was signed earlier takes effect: a later
          // signature is never undone by an earlier one coming into force.
          const latest = Math.max(...timeline.map((entry) => entry.from))
          timeline = [...timeline, { from: Math.max(proposal.effective ?? year, year, latest), architecture: to }]
          for (const id of [...advance, ...granted]) {
            const member = economyOf(id)
            if (member !== null && from.nationalCurrency === 1 && to.nationalCurrency === 0) refused.add(member)
          }
        }
        steps.push({ index, year, attempt, before: opened, from, to, window, result, granted, passed: passes, after: state })
      }
    }

    // The year is lived.
    const outcome = economyThrough(year)
    const lived = outcome?.years.find((y) => y.year === year)
    const previous = outcome?.years.find((y) => y.year === year - 1)
    const inForce = architectureAt(timeline, year)
    const inEuro = euroMembers(state, inForce, lived)
    state = liveYear(state, inForce, lived === undefined ? null : { year: lived, previous }, inEuro)
    const votes = exitVotes(state, seed, inEuro)
    exits.push(...votes)
    for (const v of votes.filter((vote) => vote.leaves)) {
      const member = economyOf(v.polity)
      if (member !== null) departures.push({ member, year: year + 1 })
    }
    state = applyExits(state, votes)
    support.push({ year: year + 1, support: { ...state.support } })
  }

  const final = choices()
  return {
    steps,
    choices: final,
    outcome: runHistory(final, shocks, lastYear),
    ratifications,
    exitVotes: exits,
    support,
    final: state,
  }
}

function architectureAt(timeline: ArchitectureTimeline, year: number): Architecture {
  let current = timeline[0]?.architecture ?? BEFORE_MAASTRICHT
  for (const entry of timeline) if (entry.from <= year) current = entry.architecture
  return current
}

/** Sorted by the year each takes effect, the latest signature winning a tie. */
function normalise(timeline: ReadonlyArray<{ from: number; architecture: Architecture }>): ArchitectureTimeline {
  return timeline
    .map((entry, index) => ({ ...entry, index }))
    .sort((a, b) => a.from - b.from || a.index - b.index)
    .map(({ from, architecture }) => ({ from, architecture }))
}

/**
 * The road's verdict (lower is better): the campaign's, plus an exit for each
 * country that voted itself out and whose economy the currency model does
 * not carry (the United Kingdom, Denmark, a country of the "rest"): the
 * others' exits are already in the economy.
 */
export function roadVerdict(result: RoadResult): number {
  const unseen = result.final.left.filter((id) => economyOf(id) === null).length
  return verdict(result.outcome, result.choices) + VERDICT_PRICES.exit * unseen
}
