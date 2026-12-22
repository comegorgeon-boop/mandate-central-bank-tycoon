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
 *   - A treaty passes in two stages: every government signs in the Council
 *     (each weighs every part, so a package is never likelier than its
 *     least acceptable part), then each country ratifies, by parliament or
 *     by referendum. A law is the Council alone, by unanimity or by
 *     qualified majority. When one says no: give up, grant an opt-out
 *     (Denmark, the United Kingdom) — the treaty passes and that country
 *     stays out of it; a big country cannot be left out — or, only where
 *     something changed, vote again. A defeat costs support, and a refused
 *     measure waits five years unless a concession, an opt-out, a crisis or
 *     risen support reopens it (QUESTIONS #59).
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
   * it (Ireland: every treaty change since the Crotty judgment of 1987),
   * 'by choice' where governments have chosen to (France in 1992 and 2005,
   * the Netherlands in 2005) — and may choose not to for a modest treaty
   * (Lisbon went through their parliaments). Denmark is 'by choice' too
   * (QUESTIONS #59): its constitution (§20) asks the people only when a
   * transfer of sovereignty does not find five-sixths of the Folketing, so
   * Maastricht went to the people and Nice (2001) and Lisbon (2008) did not.
   */
  readonly referendum: 'always' | 'by choice' | 'never'
  /**
   * The first year a European treaty can go to this people (tester round 5,
   * QUESTIONS #63): France's Fourth Republic had no such referendum, the EDC
   * died in the National Assembly in 1954, and article 11 of the 1958
   * constitution opened the way (Pompidou's of 1972 on enlargement); the
   * Netherlands held its first national referendum in 2005, under the
   * temporary act passed for the constitutional treaty.
   */
  readonly referendumFrom?: number
  /**
   * Before `referendumFrom`, its parliament weighs a treaty that gives up
   * sovereignty as its people would: the Fourth Republic's shifting
   * coalitions split on the EDC and the Assembly rejected it, 319 to 264, on
   * 30 August 1954, the one European treaty a parliament killed for good.
   */
  readonly swayedParliament?: boolean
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
  { id: 'fr', name: 'France', population: 60, joins: 1957, economy: 'fr', temperament: 0.35, referendum: 'by choice', referendumFrom: 1958, swayedParliament: true, payer: 0.4 },
  { id: 'it', name: 'Italy', population: 57, joins: 1957, economy: 'it', temperament: -0.6, referendum: 'never', payer: 0.1 },
  { id: 'nl', name: 'the Netherlands', population: 16, joins: 1957, economy: 'nl', temperament: -0.1, referendum: 'by choice', referendumFrom: 2005, payer: 0.9 },
  { id: 'be', name: 'Belgium', population: 10, joins: 1957, economy: 'rest', temperament: -0.7, referendum: 'never', payer: 0.3 },
  { id: 'uk', name: 'Britain', population: 59, joins: 1973, economy: null, temperament: 1, referendum: 'never', payer: 0.6 },
  { id: 'dk', name: 'Denmark', population: 5, joins: 1973, economy: null, temperament: 0.8, referendum: 'by choice', payer: 0.5 },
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
   * its spread. Low: one European treaty only was lost in a national
   * parliament for good, the EDC in France's Fourth Republic (`swayedParliament`)
   * — it is referendums that sink treaties.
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
  /**
   * The political price of a defeat (QUESTIONS #59), in support points, paid
   * the year a vote fails and no opt-out saves it. Where the no won, it
   * becomes a cause its parties defend (from permissive consensus to
   * constraining dissensus: Hooghe and Marks 2009); everywhere else, a union
   * seen to fail loses a little of the trust its results earn (Scharpf's
   * output legitimacy). Chosen, not estimated: a no at home weighs a little
   * more than being outvoted in Brussels (`outvoted`, 3).
   */
  defeat: { refusers: 4, everyone: 1 },
  /**
   * A refused measure waits this many years before it can be put again,
   * unless something changed: one electoral cycle (parliaments sit four or
   * five years in the members), so that a government elected after the no
   * can reopen what the last one lost.
   */
  cooldown: 5,
  /**
   * Support risen this far in every country that said no, against the day of
   * its no, reopens the measure early: more than one referendum spread
   * (`referendum.spread`, 4), so a coin toss has become a likely yes, and the
   * defeat's own price has been earned back first.
   */
  reopening: 5,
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
  /** Measures refused, most recent last: what a second vote must answer (QUESTIONS #59). */
  readonly refusals?: readonly Refusal[]
  /**
   * What each country's votes have revealed of its mind on a question: its
   * hidden lean lies in [lo, hi) (`leanOf`). A no at given odds says the lean
   * was above them, so the same question at the same odds gets the same no.
   */
  readonly revealed?: Readonly<Partial<Record<PolityId, Readonly<Record<string, readonly [number, number]>>>>>
  /**
   * Members kept out of the single currency by the player ("Keep Greece out",
   * "A smaller core"): like an opt-out, they neither vote on nor pay for the
   * euro area's own measures. Greece kept out in 2001 used to vote on the
   * 2010 loans and the 2012 banking union (tester round 5, QUESTIONS #63).
   */
  readonly outsideEuro?: readonly PolityId[]
}

/**
 * What a package asks, by measure: a lever (or 'majority', 'social', a
 * founding policy) and how many steps it moves. Two packages share a measure
 * when they share a key; one asks less when it asks no more of any key and
 * strictly less of one.
 */
export type Asks = Readonly<Record<string, number>>

/** A vote that failed, kept so that a second vote must answer it (QUESTIONS #59). */
export interface Refusal {
  readonly year: number
  readonly asks: Asks
  /** It went through the parliaments only (a modest treaty). */
  readonly parliamentary: boolean
  /** The countries whose government or people said no. */
  readonly refusers: readonly PolityId[]
  /** Each refuser's support the day of the vote, before the defeat's price. */
  readonly supportBefore: Readonly<Partial<Record<PolityId, number>>>
  /** The crises open that year. */
  readonly crisis: readonly CrisisKind[]
  /**
   * What the countries saying no objected to: the part that cost them the
   * most (`objectionOf`). A smaller package is a concession only if it drops
   * this, or asks less of it: putting the refused part alone again is not.
   */
  readonly objection: Asks
}

/** The part of a refused package its refusers objected to most: the one that cost them the most, together. */
export function objectionOf(result: Ratification, partAsks: readonly Asks[]): Asks {
  const noes = result.votes.filter((v) => result.blockers.includes(v.polity))
  if (partAsks.length === 0) return {}
  if (partAsks.length === 1 || noes.length === 0) return partAsks[0] ?? {}
  const weight = partAsks.map((_, i) => noes.reduce((sum, v) => sum + Math.max(0, v.partCosts[i] ?? 0), 0))
  return partAsks[weight.indexOf(Math.max(...weight))] ?? {}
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
  return !hasOptOut(state, id, 'nationalCurrency') && !(state.outsideEuro ?? []).includes(id)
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
  return reformCosts(state, id, from, to, context, adoptsMajority).total
}

/**
 * The same, with the money it moves on its own (negative: the country gains):
 * what a government weighs in the Council, beside its people's mood
 * (`oddsFor`, QUESTIONS #59).
 */
export function reformCosts(
  state: PolityState,
  id: PolityId,
  from: Architecture,
  to: Architecture,
  context: CostContext,
  adoptsMajority = false,
): { readonly total: number; readonly money: number } {
  const p = polity(id)
  const feel = 1 + SUPPORT.sovereignFeel * p.temperament
  const size = 1 + SUPPORT.sizeCost * Math.max(0, context.size - 6)
  let total = 0
  let moneyTotal = 0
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
      moneyTotal += after > before ? money : -0.5 * money
    }
  }
  if (adoptsMajority && !state.qualifiedMajority) {
    total += SUPPORT.pointsPerTenth * SUPPORT.majorityTenths * feel * size
  }
  return { total, money: moneyTotal }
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
  return state.members.filter((id) => unionWide || (!hasOptOut(state, id, 'nationalCurrency') && !(state.outsideEuro ?? []).includes(id)))
}

export type Method = 'parliament' | 'referendum' | 'council'

/**
 * One part of a package: one reform card. Governments weigh each part as
 * well as the whole, and a people answers on the part that asks most of it
 * (QUESTIONS #59).
 */
export interface PartCost {
  readonly cost: number
  /** The money it moves for the country (negative: a gain), apart from sovereignty. */
  readonly money?: number
  /** The question it puts: its measures and where they end ("politicalUnion@1"). */
  readonly question: string
}

export interface CountryOdds {
  readonly polity: PolityId
  /** How the country ratifies once its government has signed: the Council alone for a law. */
  readonly method: Method
  readonly cost: number
  readonly supportAfter: number
  /** Chance of a yes: the government's word (0 or 1), times the ratification's chance. */
  readonly odds: number
  /**
   * The government's word in the Council, known in advance: the vote itself
   * for a law, the first stage for a treaty (every government signs before
   * any country ratifies).
   */
  readonly government: boolean
  /** The part a government refuses (its index in the package), or null. */
  readonly refusedPart: number | null
  /** Each part's cost to this country, in the package's order. */
  readonly partCosts: readonly number[]
  /** The ratification's chance once the government has signed, after what earlier votes revealed (1 for a law). */
  readonly ratification: number
  /** The same before what earlier votes revealed: what the vote is drawn against (`leanOf`). */
  readonly rawRatification: number
  /** The question this country answers in its ratification (with its method): the part that asks most of it. */
  readonly question: string
  /** Earlier votes on this question told something: the odds are conditioned on them. */
  readonly revealed: boolean
}

const logistic = (x: number) => 1 / (1 + Math.exp(-x))

/** The real chances, country by country (shown on medium; CAMPAGNE-EUROPE part 7). */
export function ratificationOdds(
  state: PolityState,
  from: Architecture,
  to: Architecture,
  window: CrisisWindow,
  adoptsMajority = false,
  parts: readonly ProposalPart[] | null = null,
  parliamentary = false,
  social: SocialMove | null = null,
): CountryOdds[] {
  const kind: VoteKind = { treaty: isTreaty(from, to, adoptsMajority), constitutional: isConstitutional(from, to, adoptsMajority), parliamentary }
  const who = participants(state, from, to, adoptsMajority, social)
  const context = { window, size: state.members.length }
  const whole: ProposalPart = { move: () => to, adoptsMajority, ...(social === null ? {} : { social }) }
  const list = parts === null || parts.length === 0 ? [whole] : parts
  return oddsFor(
    state,
    who.map((id) => {
      const all = reformCosts(state, id, from, to, context, adoptsMajority)
      return {
        polity: id,
        cost: all.total + (social === null ? 0 : socialCost(state, id, social)),
        money: all.money,
        parts: list.map((part) => {
          const after = part.move(from)
          const own = reformCosts(state, id, from, after, context, part.adoptsMajority ?? false)
          return {
            cost: own.total + (part.social === undefined ? 0 : socialCost(state, id, part.social)),
            money: own.money,
            question: questionOf(from, after, part.adoptsMajority ?? false, part.social !== undefined),
          }
        }),
      }
    }),
    kind,
  )
}

/** The question a move puts: each measure it moves and where it ends, sorted ("federalBudget@1+majority@1"). */
export function questionOf(from: Architecture, to: Architecture, adoptsMajority = false, social = false): string {
  const keys = LEVERS.filter((lever) => from[lever] !== to[lever]).map((lever) => `${lever}@${to[lever]}`)
  if (adoptsMajority) keys.push('majority@1')
  if (social) keys.push('social@1')
  return keys.sort().join('+') || 'none'
}

/** What a move asks, measure by measure (`Asks`). */
export function asksOf(from: Architecture, to: Architecture, adoptsMajority = false, social = false): Record<string, number> {
  const asks: Record<string, number> = {}
  for (const lever of LEVERS) if (from[lever] !== to[lever]) asks[lever] = Math.abs(to[lever] - from[lever])
  if (adoptsMajority) asks.majority = 1
  if (social) asks.social = 1
  return asks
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

/**
 * A people's hidden lean on a question, uniform in [0, 1), drawn once per
 * seed: it says yes when the odds are above it. The odds are what the model
 * cannot see of a people's mind; once it has voted, the vote has shown it.
 * So asking the same question again at the same odds gets the same answer,
 * and only a real change (support up, a smaller question) can turn a no.
 */
export function leanOf(seed: string, id: PolityId, question: string): number {
  return hashUnit(seed, 'lean', id, question)
}

/** The odds of a yes given what earlier votes on the question revealed: the lean lies in [lo, hi). */
function conditioned(raw: number, bounds: readonly [number, number] | undefined): number {
  if (bounds === undefined) return raw
  const [lo, hi] = bounds
  if (hi - lo <= 1e-9) return raw >= hi ? 1 : 0
  return Math.max(0, Math.min(1, (raw - lo) / (hi - lo)))
}

/**
 * The Council's bar. A government signs what costs it nothing, or what its
 * people's support can carry — and what pays its economy, whatever the
 * sovereignty mood at home: governments bargain on their country's economic
 * interest (Moravcsik 1998, the Single Act Thatcher signed for the market),
 * while peoples vote their identity too (Hooghe and Marks 2009), which is
 * what the ratification stage weighs (QUESTIONS #59).
 */
const acceptable = (support: number, cost: number, money = 0): boolean => cost <= 0 || money < 0 || support - cost >= SUPPORT.council

/**
 * The chances of a yes, country by country, for any move whose cost to each
 * is known. Two stages for a treaty (QUESTIONS #59): every government first
 * says yes in the Council, then each country ratifies, by parliament or by
 * its people. A government votes on the whole and on each part: one that
 * refuses a part refuses the package (unless it is given an opt-out), so a
 * package is never likelier than its least acceptable part (QUESTIONS #55).
 */
export function oddsFor(
  state: PolityState,
  costs: ReadonlyArray<{ readonly polity: PolityId; readonly cost: number; readonly money?: number; readonly parts?: readonly PartCost[] }>,
  kind: VoteKind,
): CountryOdds[] {
  const { treaty, constitutional, parliamentary } = kind
  return costs.map(({ polity: id, cost, money, parts }) => {
    const support = state.support[id] ?? 0
    const supportAfter = support - cost
    const list: readonly PartCost[] = parts === undefined || parts.length === 0 ? [{ cost, ...(money === undefined ? {} : { money }), question: 'whole' }] : parts
    let refusedPart: number | null = null
    list.forEach((part, index) => {
      if (!acceptable(support, part.cost, part.money) && (refusedPart === null || part.cost > list[refusedPart]!.cost)) refusedPart = index
    })
    // A government votes its interest: what costs it nothing, or pays its
    // economy, it does not block, however sour its people are; the rest needs
    // their support.
    const government = refusedPart === null && acceptable(support, cost, money)
    const partCosts = list.map((part) => part.cost)
    // The part that asks most of this country is the question it answers.
    const headline = list.reduce((best, part) => (part.cost > best.cost ? part : best), list[0]!)
    if (!treaty) {
      return { polity: id, method: 'council', cost, supportAfter, odds: government ? 1 : 0, government, refusedPart, partCosts, ratification: 1, rawRatification: 1, question: headline.question, revealed: false }
    }
    const p = polity(id)
    const early = p.referendumFrom !== undefined && state.year < p.referendumFrom
    const asks = early ? 'never' : p.referendum
    // Ireland asks its people on every European treaty (Crotty, 1987: the Single Act, Maastricht, Amsterdam, Nice, Lisbon,
    // the Fiscal Compact all went to referendums). Tester round 11: "Referendum" in 1986, 1992 and 2020, "Parliament"
    // in 2008 (QUESTIONS #76). Reverse: `constitutional &&` back in front of `asks === 'always'`.
    const method: Method =
      asks === 'always' || (constitutional && asks === 'by choice' && !parliamentary) ? 'referendum' : 'parliament'
    // A parliament with no stable majority votes the people's mood, not the government's whip: the
    // Fourth Republic's Assembly, where the EDC died for good in 1954 (`swayedParliament`).
    const swayed = method === 'parliament' && constitutional && early && p.swayedParliament === true
    const rule = method === 'referendum' || swayed ? SUPPORT.referendum : SUPPORT.parliament
    const odds = logistic((supportAfter - rule.threshold) / rule.spread)
    // A government whips its majority for a treaty that pays its country.
    const raw = method === 'parliament' && cost <= 0 ? Math.max(odds, 0.95) : odds
    // A swayed parliament answers the people's question, and its mind is theirs (`leanOf`, `revealed`).
    const question = `${headline.question}#${swayed ? 'referendum' : method}`
    const bounds = state.revealed?.[id]?.[question]
    const ratification = conditioned(raw, bounds)
    return {
      polity: id,
      method,
      cost,
      supportAfter,
      odds: government ? ratification : 0,
      government,
      refusedPart,
      partCosts,
      ratification,
      rawRatification: raw,
      question,
      revealed: bounds !== undefined,
    }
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

/** The same vote, every country saying yes: a preview's "if it passes" (tester round 6). */
export function unanimous(result: Ratification): Ratification {
  return { ...result, votes: result.votes.map((v) => ({ ...v, yes: true })), blockers: [], passed: true }
}

/** Puts a move to the vote. */
export function ratify(
  state: PolityState,
  from: Architecture,
  to: Architecture,
  window: CrisisWindow,
  seed: string,
  options: {
    readonly adoptsMajority?: boolean
    /** The package's parts (one per card); the whole move when absent. */
    readonly parts?: readonly ProposalPart[]
    /** A modest treaty: governments that may choose ratify through parliament. */
    readonly parliamentary?: boolean
    /** A social chapter in the package. */
    readonly social?: SocialMove | null
  } = {},
): Ratification {
  const adoptsMajority = options.adoptsMajority ?? false
  const treaty = isTreaty(from, to, adoptsMajority)
  const odds = ratificationOdds(state, from, to, window, adoptsMajority, options.parts ?? null, options.parliamentary ?? false, options.social ?? null)
  return voteOn(state, odds, treaty, seed)
}

/** The share of the votes a law needs under majority voting. */
export const QUALIFIED_SHARE = 0.65

/**
 * Draws the votes on chances already computed, and counts them. A
 * government's word is known; a ratification is a yes when the country's
 * hidden lean on the question (`leanOf`, seeded) is under the raw odds.
 */
export function voteOn(state: PolityState, odds: readonly CountryOdds[], treaty: boolean, seed: string): Ratification {
  const votes = odds.map((o) => ({
    ...o,
    yes: o.government && (o.method === 'council' || leanOf(seed, o.polity, o.question) < o.rawRatification),
  }))
  const noes = votes.filter((v) => !v.yes).map((v) => v.polity)
  if (!treaty && state.qualifiedMajority) {
    const yesWeight = weightOf(votes.filter((v) => v.yes).map((v) => v.polity))
    const passed = yesWeight >= QUALIFIED_SHARE * weightOf(votes.map((v) => v.polity)) - 1e-9
    return { year: state.year, treaty, votes, blockers: passed ? [] : noes, passed }
  }
  return { year: state.year, treaty, votes, blockers: noes, passed: noes.length === 0 }
}

/** What a vote revealed: each ratification bounds the lean of the country that cast it. */
export function learn(state: PolityState, result: Ratification): PolityState {
  const revealed: Partial<Record<PolityId, Record<string, readonly [number, number]>>> = { ...(state.revealed ?? {}) }
  for (const v of result.votes) {
    if (!v.government || v.method === 'council') continue
    const known = { ...(revealed[v.polity] ?? {}) }
    const [lo, hi] = known[v.question] ?? [0, 1]
    known[v.question] = v.yes ? [lo, Math.min(hi, v.rawRatification)] : [Math.max(lo, v.rawRatification), hi]
    revealed[v.polity] = known
  }
  return { ...state, revealed }
}

/**
 * The political price of a defeat (`SUPPORT.defeat`), and the refusal kept
 * for the second vote to answer (QUESTIONS #59).
 */
export function defeat(state: PolityState, result: Ratification, asks: Asks, parliamentary: boolean, window: CrisisWindow, objection: Asks = asks): PolityState {
  const refusers = result.blockers.filter((id) => state.members.includes(id))
  const support = { ...state.support }
  const supportBefore: Partial<Record<PolityId, number>> = {}
  for (const id of state.members) {
    if (refusers.includes(id)) supportBefore[id] = support[id] ?? 0
    support[id] = clamp((support[id] ?? 0) - (refusers.includes(id) ? SUPPORT.defeat.refusers : SUPPORT.defeat.everyone))
  }
  const refusal: Refusal = { year: state.year, asks, parliamentary, refusers, supportBefore, crisis: window.kinds, objection }
  return { ...state, support, refusals: [...(state.refusals ?? []), refusal] }
}

/** Why a refused measure may be put again before its time (QUESTIONS #59). */
export type Reopening = 'concession' | 'optOut' | 'crisis' | 'support'

export interface Gate {
  /** Whether the package may be put to the vote. */
  readonly open: boolean
  /** The refusal it must answer (the latest that shares a measure with it), or null. */
  readonly refusal: Refusal | null
  /** What changed, when a refusal is answered early. */
  readonly reason: Reopening | null
  /** The year it may be put again with nothing changed. */
  readonly opens: number | null
  /** Each refuser still in the union: the support that would reopen it there, and its support now. */
  readonly needs: ReadonlyArray<{ readonly polity: PolityId; readonly support: number; readonly now: number }>
}

const OPEN: Gate = { open: true, refusal: null, reason: null, opens: null, needs: [] }

/**
 * Whether `asks` is a concession on a refusal: no more of any measure than
 * the refused package, and less of what its refusers objected to (dropped,
 * or a smaller step of it).
 */
export function asksLess(asks: Asks, before: Asks, objection: Asks = before): boolean {
  const keys = Object.keys(asks)
  if (keys.some((k) => before[k] === undefined || asks[k]! > before[k]!)) return false
  const objected = Object.keys(objection)
  return objected.some((k) => asks[k] === undefined || asks[k]! < objection[k]!)
}

/** The measures that answer a crisis, by key: the euro model's levers, and political union before 1991. */
const answersOf = (key: string): readonly CrisisKind[] => (key in ANSWERS ? ANSWERS[key as Lever] : [])

/**
 * Whether a package may be put: a measure refused less than `cooldown` years
 * ago comes back only if something really changed since its no.
 *   - a concession: the package asks less than the refused one, or the same
 *     through the parliaments where peoples said no (Lisbon, 2007);
 *   - an opt-out: every country that said no stays out of it;
 *   - a crisis that the measure answers, not open at the refusal (Ireland's
 *     second vote on Lisbon came after 2008);
 *   - support up `reopening` points in every country that said no.
 */
export function gateOf(
  state: PolityState,
  asks: Asks,
  options: { readonly parliamentary?: boolean; readonly window?: CrisisWindow; readonly outOf?: (id: PolityId) => boolean } = {},
): Gate {
  const keys = Object.keys(asks)
  const live = (state.refusals ?? []).filter((r) => state.year - r.year < SUPPORT.cooldown && keys.some((k) => r.asks[k] !== undefined))
  const refusal = live.at(-1)
  if (refusal === undefined) return OPEN
  const shared = keys.filter((k) => refusal.asks[k] !== undefined)
  const still = refusal.refusers.filter((id) => state.members.includes(id))
  const needs = still.map((id) => ({ polity: id, support: (refusal.supportBefore[id] ?? 0) + SUPPORT.reopening, now: state.support[id] ?? 0 }))
  const window = options.window ?? NO_CRISIS
  const sameAsks = keys.length === Object.keys(refusal.asks).length && keys.every((k) => asks[k] === refusal.asks[k])
  const reason: Reopening | null =
    asksLess(asks, refusal.asks, refusal.objection) || (options.parliamentary === true && !refusal.parliamentary && sameAsks)
      ? 'concession'
      : still.every((id) => options.outOf?.(id) === true)
        ? 'optOut'
        : shared.some((k) => answersOf(k).some((kind) => window.kinds.includes(kind) && !refusal.crisis.includes(kind)))
          ? 'crisis'
          : needs.every((n) => n.now >= n.support - 1e-9)
            ? 'support'
            : null
  if (reason === null) return { open: false, refusal, reason, opens: refusal.year + SUPPORT.cooldown, needs }
  // An earlier refusal of another measure in the package must be answered too.
  const earlier = live.slice(0, -1)
  const rest = earlier.length === 0 ? OPEN : gateOf({ ...state, refusals: earlier }, asks, options)
  if (!rest.open) return rest
  return { open: true, refusal, reason, opens: refusal.year + SUPPORT.cooldown, needs }
}

/** Whether a country is small enough to be left out of a treaty rather than sink it. */
export function canOptOut(state: PolityState, id: PolityId): boolean {
  return polity(id).population <= SUPPORT.optOutCeiling * weightOf(state.members) + 1e-9
}

/**
 * From Maastricht on, whether a country can stay out of a reform instead of sinking it: a small one (`canOptOut`),
 * or one whose economy the currency model does not carry — Britain and Denmark, the two that history let stay out
 * of the euro (1992), and Britain of the social chapter (1992–97) and the Fiscal Compact (2012). Tester round 11: a
 * Britain that stayed in refused every pooled card to 2024, and "Let the British decide" or "Propose nothing" was
 * all that was left. Their staying out changes no economy the model runs; their peoples feel nothing of the reform
 * (QUESTIONS #76). Reverse: use `canOptOut` again in `playRoad`, `remedies` and `reopeningOf`.
 */
export function canStayOut(state: PolityState, id: PolityId): boolean {
  return canOptOut(state, id) || polity(id).economy === null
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
 * A central bank's decision (`ProposalPart.decree`): no one votes, every people that takes part feels what it costs,
 * as it would a law it signed (no "outvoted" price: no government was asked).
 */
export function decide(state: PolityState, from: Architecture, to: Architecture, window: CrisisWindow): PolityState {
  const support = { ...state.support }
  for (const id of participants(state, from, to)) {
    support[id] = clamp((support[id] ?? 0) - reformCost(state, id, from, to, { window, size: state.members.length }))
  }
  return { ...state, support }
}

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

/** Years a people's support must stay under the trigger before it votes on leaving. */
export const EXIT_LOW_YEARS = 2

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
    .filter((id) => (state.lowYears[id] ?? 0) >= EXIT_LOW_YEARS && state.year - (state.exitVoted[id] ?? -Infinity) >= SUPPORT.exitInterval)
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

/** One part of a proposal: one reform card, weighed on its own by every government (QUESTIONS #59). */
export interface ProposalPart {
  /** The card it comes from, to name it on screen. */
  readonly id?: string
  readonly move: (standing: Architecture) => Architecture
  readonly adoptsMajority?: boolean
  readonly social?: SocialMove
  /**
   * A central bank's own decision ("whatever it takes", the spread shield): where the single currency stands, the
   * ECB decides it, and no government or people votes on it (tester round 11, QUESTIONS #76). Each people still
   * feels what it costs. Without one money there is no common central bank, and it goes to the vote as before.
   */
  readonly decree?: boolean
}

export interface Proposal {
  /**
   * Preview only (tester round 6): the vote is held but passes whatever its
   * draw, so a key can say what a card does "if it passes" with the rest of
   * the road's dynamics (support, exits), without telling the draw.
   */
  readonly forced?: boolean
  /** The stop where it is put. */
  readonly year: number
  /** The architecture it would leave standing. */
  readonly architecture: Architecture
  /**
   * Or the move, from whatever stands when it is put: a stop's reform cards
   * add to what earlier ratifications actually left (`europe.ts`).
   */
  readonly move?: (standing: Architecture) => Architecture
  /** Its parts, one per card; the whole move is one part when absent. */
  readonly parts?: readonly ProposalPart[]
  /** When it takes effect (Maastricht's currency: 1999). Defaults to `year`. */
  readonly effective?: number
  readonly adoptsMajority?: boolean
  /** A modest treaty, ratified by parliament where the constitution allows. */
  readonly parliamentary?: boolean
  /**
   * The same reform exists as a modest treaty, through the parliaments: the
   * Constitution's Lisbon (2007). Only then is that a concession after a no.
   */
  readonly modestRoute?: boolean
  /** Opt-outs negotiated before the vote (the United Kingdom at Maastricht). */
  readonly optOuts?: readonly PolityId[]
  /** A social chapter in the package, and who stays out of it in advance. */
  readonly social?: SocialMove
  /** What to do if a country says no. */
  readonly onRefusal?: OnRefusal
}

/**
 * The parts of a proposal: its own (one per card), or, for a proposal given
 * as a whole architecture (`roads.ts`), one per lever it moves, plus majority
 * voting and a social chapter: every government weighs each (QUESTIONS #59).
 */
export function partsOf(proposal: Proposal, from: Architecture): readonly ProposalPart[] {
  if (proposal.parts !== undefined && proposal.parts.length > 0) return proposal.parts
  const target = proposal.move?.(from) ?? proposal.architecture
  const parts: ProposalPart[] = LEVERS.filter((lever) => target[lever] !== from[lever]).map((lever) => ({
    id: lever,
    move: (standing: Architecture) => ({ ...standing, [lever]: target[lever] }),
  }))
  if (proposal.adoptsMajority === true) parts.push({ id: 'majority', move: (standing) => standing, adoptsMajority: true })
  if (proposal.social !== undefined) parts.push({ id: 'social', move: (standing) => standing, social: proposal.social })
  return parts
}

/** What the parts leave standing, from `from`. */
export const composed = (parts: readonly ProposalPart[], from: Architecture): Architecture => parts.reduce((s, part) => part.move(s), from)

/**
 * The second vote a no allows at once, if any (QUESTIONS #59): a concession.
 *   - A smaller package: the part that cost the countries that said no the
 *     most is dropped (governments refuse a part, peoples answer on the part
 *     that asks most of them).
 *   - The same treaty as a modest one, through the parliaments, where the
 *     stop offers that version and every no was a referendum a government
 *     had chosen to hold (Lisbon after 2005). A treaty with no modest
 *     version does not get one by going round its people: the European army
 *     refused by France in 1954 does not pass in its parliament in 1955.
 * A one-part package with no modest version has no concession: it waits
 * (`gateOf`).
 */
export function concessionOf(
  parts: readonly ProposalPart[],
  result: Ratification,
  modestRoute: boolean,
  parliamentary: boolean,
): { readonly drop: number | null; readonly parliamentary: boolean } | null {
  const noes = result.votes.filter((v) => result.blockers.includes(v.polity))
  if (noes.length === 0) return null
  if (parts.length > 1) {
    const weight = parts.map((_, i) => noes.reduce((sum, v) => sum + Math.max(0, v.partCosts[i] ?? 0), 0))
    const drop = weight.indexOf(Math.max(...weight))
    return { drop, parliamentary }
  }
  const byChoice = noes.every((v) => v.government && v.method === 'referendum' && POLITIES.find((p) => p.id === v.polity)?.referendum === 'by choice')
  if (modestRoute && !parliamentary && byChoice) return { drop: null, parliamentary: true }
  return null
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
  /** The parts put to the vote (card ids), in order. */
  readonly parts?: readonly string[]
  /** Parts not put, because a refused measure had not reopened (`gateOf`): the gate that held them. */
  readonly barred?: Gate
  /** The card ids held back by that gate. */
  readonly barredParts?: readonly string[]
  /** The second vote the no led to, next year: what it drops, or that it goes through the parliaments. */
  readonly revote?: { readonly dropped: string | null; readonly parliamentary: boolean }
  /**
   * The parts that stood as laws although the treaty fell (`lawParts`, QUESTIONS #69): every government
   * signed, so the Council had them; only the parts that need a treaty waited for the countries.
   */
  readonly laws?: readonly string[]
  /** The parts the central bank decided, with no vote (`ProposalPart.decree`): they stand whatever the vote did. */
  readonly decreed?: readonly string[]
}

/**
 * The parts of a failed treaty that stand as Council laws (tester round 8: "Most cards need the Council
 * alone", and one British no in 1986 sank the capital, competition and funds cards with the single market).
 * Only where every government signed: a government that refuses a part refuses the package (QUESTIONS #59),
 * so a law stands only with the Council's unanimity, which the first stage of the treaty has shown. A part
 * that is a treaty on its own, and a social chapter (written into the treaty at Amsterdam), wait for the
 * countries.
 */
export function lawParts(result: Ratification, parts: readonly ProposalPart[], from: Architecture): ProposalPart[] {
  if (result.passed || !result.treaty || result.votes.length === 0 || !result.votes.every((v) => v.government)) return []
  const laws = parts.filter((part) => part.social === undefined && !isTreaty(from, part.move(from), part.adoptsMajority === true))
  return laws.length === parts.length ? [] : laws
}

/** A ratification read on a subset of its parts (their indexes): the costs the second vote must answer. */
export function restrictParts(result: Ratification, keep: readonly number[]): Ratification {
  return { ...result, votes: result.votes.map((v) => ({ ...v, partCosts: keep.map((i) => v.partCosts[i] ?? 0) })) }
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

/** What a set of parts asks, from `from`. */
export function asksOfParts(parts: readonly ProposalPart[], from: Architecture): Record<string, number> {
  return asksOf(from, composed(parts, from), parts.some((p) => p.adoptsMajority === true), parts.some((p) => p.social !== undefined))
}

/**
 * The parts of a package that may be put this year (`gateOf`): where a
 * refused measure has not reopened, the parts that ask it are held back.
 */
export function openParts(
  state: PolityState,
  parts: readonly ProposalPart[],
  from: Architecture,
  options: { readonly parliamentary?: boolean; readonly window?: CrisisWindow; readonly advance?: readonly PolityId[] } = {},
): { readonly parts: readonly ProposalPart[]; readonly gate: Gate | null; readonly held: readonly ProposalPart[] } {
  let kept = [...parts]
  let first: Gate | null = null
  const advance = options.advance ?? []
  for (let guard = 0; guard <= parts.length; guard += 1) {
    if (kept.length === 0) break
    const to = composed(kept, from)
    const levers = optOutLevers(from, to)
    const outOf = (id: PolityId): boolean => advance.includes(id) || (levers.length > 0 && levers.every((lever) => hasOptOut(state, id, lever)))
    const gate = gateOf(state, asksOfParts(kept, from), { ...(options.parliamentary === undefined ? {} : { parliamentary: options.parliamentary }), ...(options.window === undefined ? {} : { window: options.window }), outOf })
    if (gate.open) break
    first ??= gate
    const keys = Object.keys(gate.refusal?.asks ?? {})
    const next = kept.filter((part) => !Object.keys(asksOfParts([part], from)).some((k) => keys.includes(k)))
    if (next.length === kept.length) {
      kept = []
      break
    }
    kept = next
  }
  return { parts: kept, gate: first, held: parts.filter((p) => !kept.includes(p)) }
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
    /** What the founding decades hand to 1999, member by member (QUESTIONS #71). */
    readonly inherited?: HistoryChoices['inherited']
    /**
     * Open the year after `lastYear` as a stop sees it on 1 January: its
     * entries made and the second votes due that year held, nothing new put
     * and nothing lived (what the cards screen's odds are read on).
     */
    readonly opening?: boolean
  } = {},
): RoadResult {
  const start = options.start ?? 1991
  const lastYear = options.lastYear ?? LAST_YEAR
  const shocks = options.shocks ?? HISTORICAL_SHOCKS
  const refusedEntry = options.refusedEntry ?? []
  let state = options.initialState === undefined ? initialPolity(start, refusedEntry) : { ...options.initialState, year: start }
  let standing = options.startArchitecture ?? BEFORE_MAASTRICHT
  let timeline: Array<{ from: number; architecture: Architecture }> = [{ from: start, architecture: standing }]
  // A country kept out of the union is out of its currency too (Greece kept waiting in 1979 used to
  // enter the euro model in 2001 all the same, and 2015 asked whether it should leave it).
  const keptOut = refusedEntry.map(economyOf).filter((m): m is HistoryMemberId => m !== null)
  const refused = new Set<HistoryMemberId>([...(options.refusedEuro ?? []), ...keptOut])
  const departures: Array<{ member: HistoryMemberId; year: number }> = [...(options.departures ?? [])]
  const steps: RoadStep[] = []
  const ratifications: Ratification[] = []
  const exits: ExitVote[] = []
  const support: Array<{ year: number; support: Partial<Record<PolityId, number>> }> = []
  const pending = proposals.map((proposal, index) => ({ proposal, index })).sort((a, b) => a.proposal.year - b.proposal.year)
  const revotes: Array<{ proposal: Proposal; index: number }> = []

  const inherited = options.inherited
  const choices = (): HistoryChoices => ({
    refused: [...refused],
    departures: [...departures],
    timeline: normalise(timeline),
    ...(inherited === undefined ? {} : { inherited }),
  })
  const economyThrough = (year: number): HistoryOutcome | null =>
    year < FIRST_YEAR ? null : runHistory(choices(), shocks, year)

  const through = lastYear + (options.opening === true ? 1 : 0)
  for (let year = start; year <= through; year += 1) {
    const opening = year > lastYear
    // Entries by the record, unless refused.
    for (const p of POLITIES) {
      if (p.joins === year && !refusedEntry.includes(p.id) && !state.members.includes(p.id) && !state.left.includes(p.id)) {
        const support: Partial<Record<PolityId, number>> = { ...state.support }
        for (const id of state.members) support[id] = clamp((support[id] ?? 0) - enlargementCost(state, id, p.id))
        state = { ...state, members: [...state.members, p.id], support: { ...support, [p.id]: baseSupport(p.id) } }
      }
    }
    state = { ...state, year }
    // Kept out of the currency once it runs, or gone from it: out of its votes too.
    if ((refused.size > 0 || departures.length > 0) && year >= FIRST_YEAR) {
      const outside = state.members.filter((id) => {
        const economy = polity(id).economy
        return economy !== null && (refused.has(economy) || departures.some((d) => d.member === economy && d.year < year))
      })
      if (outside.join() !== (state.outsideEuro ?? []).join()) state = { ...state, outsideEuro: outside }
    }

    const due = [
      ...revotes.splice(0).map((r) => ({ ...r, attempt: 1 })),
      ...(opening ? [] : pending.filter((p) => p.proposal.year === year).map(({ proposal, index }) => ({ proposal, index, attempt: 0 }))),
    ]
    if (due.length > 0) {
      // What this year's crisis does to your Europe, before the answer.
      const window = crisisWindow(economyThrough(year), year)
      for (const { proposal, index, attempt } of due) {
        const opened = state
        // The central bank's own decisions first, with no vote, where one money stands (QUESTIONS #76).
        const all = partsOf(proposal, standing)
        const decreeParts = standing.nationalCurrency === 0 ? all.filter((p) => p.decree === true) : []
        const decreed = decreeParts.length === 0 ? {} : { decreed: decreeParts.map((p) => p.id ?? 'whole') }
        if (decreeParts.length > 0) {
          const decreeTo = composed(decreeParts, standing)
          state = decide(state, standing, decreeTo, window)
          const latest = Math.max(...timeline.map((entry) => entry.from))
          timeline = [...timeline, { from: Math.max(proposal.effective ?? year, year, latest), architecture: decreeTo }]
          standing = decreeTo
        }
        const from = standing
        const advance = proposal.optOuts ?? []
        const parliamentary = proposal.parliamentary ?? false
        const voted = all.filter((p) => !decreeParts.includes(p))
        if (voted.length === 0) {
          const result: Ratification = { year, treaty: false, votes: [], blockers: [], passed: true }
          steps.push({ index, year, attempt, before: opened, from, to: from, window, result, granted: [], passed: true, after: state, parts: decreeParts.map((p) => p.id ?? 'whole'), ...decreed })
          continue
        }
        // A refused measure comes back only if something changed (QUESTIONS #59).
        const allowed = openParts(state, voted, from, { parliamentary, window, advance })
        const parts = allowed.parts
        const barred = allowed.gate === null ? {} : { barred: allowed.gate, barredParts: allowed.held.map((p) => p.id ?? 'whole') }
        if (parts.length === 0) {
          const result: Ratification = { year, treaty: false, votes: [], blockers: [], passed: false }
          steps.push({ index, year, attempt, before: opened, from, to: from, window, result, granted: [], passed: false, after: state, parts: [], ...barred, ...decreed })
          continue
        }
        const to = composed(parts, from)
        const adoptsMajority = parts.some((p) => p.adoptsMajority === true)
        const social = parts.find((p) => p.social !== undefined)?.social ?? null
        // Opt-outs negotiated in advance take effect before the vote.
        const withAdvance: PolityState = {
          ...state,
          optOuts: [...state.optOuts, ...advance.flatMap((id) => optOutLevers(from, to).map((lever) => ({ polity: id, lever })))],
        }
        const drawn = ratify(withAdvance, from, to, window, seed, { adoptsMajority, parts, parliamentary, social })
        // A preview's "if it passes": every government and people says yes, so no one is outvoted (`Proposal.forced`).
        const result = proposal.forced === true ? unanimous(drawn) : drawn
        ratifications.push(result)
        state = learn(state, result)
        let granted: PolityId[] = []
        let passes = result.passed
        // An opt-out asked for, or the guarantees of a second vote (Edinburgh,
        // 1992: Denmark's were opt-outs) for countries small enough to stay out.
        const smallBlockers = result.blockers.length > 0 && result.blockers.every((id) => canStayOut(withAdvance, id))
        let revote: RoadStep['revote']
        let laws: ProposalPart[] = []
        if (!passes && smallBlockers && (proposal.onRefusal === 'optOut' || attempt === 1)) {
          granted = [...result.blockers]
          passes = true
        } else if (!passes) {
          // The parts that need no treaty stand in the Council; the treaty's own parts fall (QUESTIONS #69).
          laws = lawParts(result, parts, from)
          const kept = parts.map((_, i) => i).filter((i) => !laws.includes(parts[i]!))
          const treatyParts = kept.map((i) => parts[i]!)
          const treatyResult = laws.length === 0 ? result : restrictParts(result, kept)
          // The political price of a defeat, and the refusal a second vote must answer.
          const partAsks = treatyParts.map((part) => asksOf(from, part.move(from), part.adoptsMajority === true, part.social !== undefined))
          const asked = laws.length === 0 ? asksOf(from, to, adoptsMajority, social !== null) : asksOfParts(treatyParts, from)
          state = defeat(state, treatyResult, asked, parliamentary, window, objectionOf(treatyResult, partAsks))
          if (laws.length > 0) {
            // Signed in the Council: what the laws cost each people, as any law does.
            const lawTo = composed(laws, from)
            state = signMove(state, from, lawTo, window, { ...result, votes: result.votes.map((v) => ({ ...v, yes: true })) })
            standing = lawTo
            const latest = Math.max(...timeline.map((entry) => entry.from))
            timeline = [...timeline, { from: Math.max(proposal.effective ?? year, year, latest), architecture: lawTo }]
          }
          const wants = proposal.onRefusal === 'revote' || proposal.onRefusal === 'optOut'
          const concession = wants && attempt === 0 ? concessionOf(treatyParts, treatyResult, proposal.modestRoute === true, parliamentary) : null
          if (concession !== null) {
            const left = concession.drop === null ? treatyParts : treatyParts.filter((_, i) => i !== concession.drop)
            revote = { dropped: concession.drop === null ? null : (treatyParts[concession.drop]?.id ?? null), parliamentary: concession.parliamentary }
            // Nothing left to put once the part refused is dropped: the laws already stand.
            if (left.length > 0) {
              revotes.push({
                proposal: { ...proposal, year: year + 1, parts: left, parliamentary: concession.parliamentary },
                index,
              })
            } else revote = undefined
          }
        }
        if (passes) {
          state = signMove({ ...state, optOuts: withAdvance.optOuts }, from, to, window, result, granted, adoptsMajority, social)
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
        steps.push({
          index,
          year,
          attempt,
          before: opened,
          from,
          to,
          window,
          result,
          granted,
          passed: passes,
          after: state,
          parts: parts.map((p) => p.id ?? 'whole'),
          ...barred,
          ...(revote === undefined ? {} : { revote }),
          ...(laws.length === 0 ? {} : { laws: laws.map((p) => p.id ?? 'whole') }),
          ...decreed,
        })
      }
    }

    if (opening) break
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
