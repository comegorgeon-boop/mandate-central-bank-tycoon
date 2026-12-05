/**
 * "Build Europe" from Maastricht to 2024 (CAMPAGNE-EUROPE parts 2, 3 and 9,
 * step 1d): the stops, the reform cards each one puts on the table, and the
 * replay of a run through the support model (`support.ts`).
 *
 * At every stop the player may sign several cards; the package goes to the
 * peoples or the Council as `support.ts` decides, and what passes is what the
 * economy runs on. Two cards are always there: "Propose political union" and
 * "Propose nothing". The mark of history is a landmark, never an order.
 *
 * Pure data and pure functions. No React, no network; the draws are seeded.
 */

import type { Architecture, Lever } from './architecture.ts'
import { LEVERS } from './architecture.ts'
import { HISTORICAL_SHOCKS, LAST_YEAR, runHistory, type HistoryMemberId } from './history.ts'
import {
  BEFORE_MAASTRICHT,
  SUPPORT,
  canOptOut,
  crisisWindow,
  isTreaty,
  optOutLevers,
  playRoad,
  ratificationOdds,
  roadVerdict,
  type CountryOdds,
  type CrisisWindow,
  type OnRefusal,
  type PolityId,
  type PolityState,
  type Proposal,
  type RoadResult,
  type RoadStep,
} from './support.ts'

export interface ReformCard {
  readonly id: string
  readonly label: string
  /** What it brings, in words. */
  readonly brings: string
  /** What it costs, in words. */
  readonly costs: string
  /** What history chose at this stop. */
  readonly history?: true
  /** Levers raised to at least these levels. */
  readonly raise?: Partial<Record<Lever, number>>
  /** Levers brought down to at most these levels (the euro is `nationalCurrency: 0`). */
  readonly cap?: Partial<Record<Lever, number>>
  readonly adoptsMajority?: true
  /** A modest treaty: ratified by parliament where the constitution allows. */
  readonly parliamentary?: true
  /** Opt-outs negotiated before the vote. */
  readonly optOuts?: readonly PolityId[]
  /** Members kept out of the currency. */
  readonly refuseEuro?: readonly HistoryMemberId[]
  /** Countries kept out of the union. */
  readonly refuseEntry?: readonly PolityId[]
  /** A member pushed out of the currency at this stop. */
  readonly depart?: HistoryMemberId
  /** Cards of one group exclude each other. */
  readonly group?: string
  readonly kind?: 'union' | 'nothing'
}

export type EraId = 'maastricht' | 'euro' | 'future'

export const ERAS: Readonly<Record<EraId, { readonly from: number; readonly to: number; readonly title: string }>> = {
  maastricht: { from: 1991, to: 1998, title: 'From Maastricht to the euro' },
  euro: { from: 1999, to: 2019, title: 'The euro’s first twenty years' },
  future: { from: 2020, to: LAST_YEAR, title: 'Pandemic, war, and the next rules' },
}

export interface EuropeStop {
  readonly id: string
  readonly year: number
  readonly title: string
  /** One sentence: what is happening. */
  readonly moment: string
  /** One sentence: what history did here. */
  readonly record: string
  readonly era: EraId
  readonly crisis: boolean
  /** When what is signed here takes effect (Maastricht's currency: 1999). */
  readonly effective?: number
  /** Only if the euro has been signed. */
  readonly requiresEuro?: true
  /** Only if British support has collapsed (part 2, the 2016 stop). */
  readonly ukStrained?: true
  readonly cards: readonly ReformCard[]
  /** Easy's adviser: what to sign here (part 7). */
  readonly adviser: readonly string[]
}

const UNION: ReformCard = {
  id: 'union',
  label: 'Propose political union',
  brings: 'A European government, a real budget, a federal debt.',
  costs: 'The most sovereignty of all, asked of every people.',
  raise: { politicalUnion: 1 },
  kind: 'union',
}

const NOTHING: ReformCard = {
  id: 'nothing',
  label: 'Propose nothing',
  brings: 'No sovereignty given up, no vote to lose.',
  costs: 'Europe meets what comes with what it has.',
  kind: 'nothing',
}

export const STOPS: readonly EuropeStop[] = [
  {
    id: 'maastricht',
    year: 1992,
    title: 'Maastricht',
    moment: 'Germany is reunited. Twelve governments decide what Europe becomes.',
    record: 'History chose a single currency, an independent central bank and entry criteria.',
    era: 'maastricht',
    crisis: false,
    effective: 1999,
    cards: [
      { id: 'euro', label: 'A single currency', brings: 'No more devaluations inside the market; one money, one rate.', costs: 'Each country gives up its own currency and its own rate.', history: true, cap: { nationalCurrency: 0 } },
      { id: 'opt-outs', label: 'Opt-outs for London and Copenhagen', brings: 'The two most sceptical peoples keep their currencies.', costs: 'A union with two speeds from the start.', history: true, optOuts: ['uk', 'dk'] },
      { id: 'cohesion', label: 'Cohesion funds', brings: 'Roads, schools and firms where incomes are lowest.', costs: 'A standing bill for the richer members.', history: true, raise: { structuralFunds: 1 } },
      { id: 'budget', label: 'A federal budget', brings: 'Money flows to the member in a slump.', costs: 'The payers’ voters notice; a tax power in Brussels.', raise: { federalBudget: 1 } },
      { id: 'resort', label: 'A lender of last resort', brings: 'A panic cannot push a solvent state out.', costs: 'Governments may borrow more, counting on rescue.', raise: { lastResort: 1 } },
      { id: 'majority', label: 'Majority voting', brings: 'Ordinary laws pass without unanimity.', costs: 'A country can be outvoted on what it cares about.', adoptsMajority: true },
    ],
    adviser: ['euro', 'opt-outs', 'cohesion'],
  },
  {
    id: 'ems',
    year: 1993,
    title: 'The EMS crisis',
    moment: 'The pound and the lira are forced out of the band. Speculators test the franc.',
    record: 'History widened the bands to ±15 % and kept the single currency for 1999.',
    era: 'maastricht',
    crisis: true,
    effective: 1999,
    cards: [
      { id: 'bands', label: 'Widen the bands', brings: 'Speculators have nothing left to attack.', costs: 'The fixed rates are fixed in name only.', history: true },
      { id: 'euro-now', label: 'Sign the single currency now', brings: 'The crisis shows what fixed rates without one money cost.', costs: 'Each country gives up its currency.', cap: { nationalCurrency: 0 } },
      { id: 'give-up', label: 'Give up the single currency', brings: 'Each country keeps its money and its rate.', costs: 'Devaluations go on dividing the market.', raise: { nationalCurrency: 1 } },
    ],
    adviser: ['bands'],
  },
  {
    id: 'pact',
    year: 1997,
    title: 'The Stability Pact',
    moment: 'Germany wants guarantees before giving up the mark.',
    record: 'History chose the Pact: deficits under 3 %, debts under 60 %.',
    era: 'maastricht',
    crisis: false,
    effective: 1999,
    cards: [
      { id: 'pact', label: 'The Pact', brings: 'A ceiling on deficits that everyone signs.', costs: 'A member in a slump must cut when it needs to spend.', history: true, raise: { fiscalRules: 1 }, group: 'rules' },
      { id: 'strict', label: 'Rules with automatic fines', brings: 'Markets believe the rules will bite.', costs: 'Budgets tighten in every recession at once.', raise: { fiscalRules: 2 }, group: 'rules' },
      { id: 'mobility', label: 'Portable social rights', brings: 'Workers can follow the jobs across borders.', costs: 'Pensions and benefits answer to common rules.', raise: { mobility: 1 } },
    ],
    adviser: ['pact'],
  },
  {
    id: 'entry',
    year: 1998,
    title: 'Who enters the euro?',
    moment: 'Eleven countries meet the criteria, some on paper only.',
    record: 'History let all eleven in, Italy and Spain included.',
    era: 'maastricht',
    crisis: false,
    requiresEuro: true,
    cards: [
      { id: 'eleven', label: 'All eleven', brings: 'A large market with one money.', costs: 'Very different economies on one rate.', history: true, group: 'entry' },
      { id: 'core', label: 'A smaller core', brings: 'One rate for economies that move together.', costs: 'Italy and Spain stay out, and their trade too.', refuseEuro: ['it', 'es'], group: 'entry' },
    ],
    adviser: ['eleven'],
  },
  {
    id: 'greece',
    year: 2001,
    title: 'Greece asks to join',
    moment: 'Its debt is far over the line; its deficit, it says, is under it.',
    record: 'History admitted Greece.',
    era: 'euro',
    crisis: false,
    requiresEuro: true,
    cards: [
      { id: 'admit', label: 'Admit Greece', brings: 'A wider market: Greece trades more with the rest.', costs: 'A debt nobody can see clearly becomes everyone’s.', history: true, group: 'greece' },
      { id: 'refuse', label: 'Keep Greece out', brings: 'The area keeps out a debt it cannot measure.', costs: 'Greece stays outside, and so does its trade.', refuseEuro: ['gr'], group: 'greece' },
      { id: 'mobility', label: 'Portable social rights', brings: 'Workers can follow the jobs across borders.', costs: 'Pensions and benefits answer to common rules.', raise: { mobility: 1 } },
    ],
    adviser: ['admit', 'mobility'],
  },
  {
    id: 'east',
    year: 2003,
    title: 'The East asks to join',
    moment: 'Ten countries knock at the door, poorer and eager.',
    record: 'History let ten in at once in 2004, two more in 2007.',
    era: 'euro',
    crisis: false,
    cards: [
      { id: 'widen', label: 'Admit them in 2004', brings: 'A market of 450 million; peace and democracy anchored.', costs: 'The budget shared with poorer members; free movement.', history: true, group: 'east' },
      { id: 'deepen', label: 'Deepen first', brings: 'Fewer members agree more easily.', costs: 'The East stays outside, and so does its growth.', refuseEntry: ['east'], refuseEuro: ['east'], group: 'east' },
      { id: 'funds', label: 'Double the cohesion funds', brings: 'The newcomers catch up faster.', costs: 'A bigger bill for the payers.', raise: { structuralFunds: 2 } },
      { id: 'mobility', label: 'Full portability of rights', brings: 'Labour moves to where the jobs are.', costs: 'More social rules made in common.', raise: { mobility: 2 } },
    ],
    adviser: ['widen', 'mobility'],
  },
  {
    id: 'constitution',
    year: 2005,
    title: 'A Constitution for Europe',
    moment: 'Twenty-five members need new rules to decide anything.',
    record: 'History put a Constitution to the peoples; France and the Netherlands said no; Lisbon followed.',
    era: 'euro',
    crisis: false,
    cards: [
      { id: 'constitution', label: 'The Constitution', brings: 'Majority voting, a president, a foreign minister.', costs: 'It goes to the peoples, who may say no.', history: true, adoptsMajority: true, group: 'treaty' },
      { id: 'modest', label: 'A modest treaty', brings: 'The same voting rules, through the parliaments.', costs: 'Decided over the peoples’ heads.', adoptsMajority: true, parliamentary: true, group: 'treaty' },
    ],
    adviser: ['modest'],
  },
  {
    id: 'crash',
    year: 2008,
    title: 'The financial crisis',
    moment: 'Banks fail across the Atlantic. Housing booms turn to busts.',
    record: 'History rescued its banks country by country.',
    era: 'euro',
    crisis: true,
    cards: [
      { id: 'national', label: 'National rescues', brings: 'Each state saves its own banks, fast.', costs: 'The bank’s losses land on its own state.', history: true },
      { id: 'supervisor', label: 'A common supervisor', brings: 'One watcher for the big banks.', costs: 'National banks answer to Frankfurt.', raise: { bankingUnion: 1 } },
      { id: 'banking', label: 'Banking union now', brings: 'Supervision and a common fund to wind banks down.', costs: 'Every member answers for the others’ banks.', raise: { bankingUnion: 2 } },
      { id: 'stimulus', label: 'A common stimulus', brings: 'Money borrowed together, spent where the slump is.', costs: 'The payers fund a crisis blamed on others’ banks.', raise: { commonDebt: 1 } },
    ],
    adviser: ['supervisor'],
  },
  {
    id: 'debt',
    year: 2010,
    title: 'The debt crisis',
    moment: 'A deficit is revised. Markets ask who is next.',
    record: 'History lent under conditions: the EFSF, then the ESM.',
    era: 'euro',
    crisis: true,
    cards: [
      { id: 'esm', label: 'Loans with conditions', brings: 'A member that loses its market can still borrow.', costs: 'The loans come with cuts the lenders write.', history: true, raise: { lastResort: 1 } },
      { id: 'eurobonds', label: 'Eurobonds', brings: 'Every member borrows at the same safe rate.', costs: 'Each answers for the others’ debts — in a crisis blamed on some.', raise: { commonDebt: 2 } },
      { id: 'ecb', label: 'The ECB buys the debt', brings: 'No panic can force a member out.', costs: 'The central bank carries governments’ risk.', raise: { lastResort: 2 } },
      { id: 'reinsurance', label: 'Unemployment reinsurance', brings: 'The jobless are paid even where the budget is broke.', costs: 'Money flows from the North to the South.', raise: { unemploymentReinsurance: 1 } },
      { id: 'banking', label: 'Banking union', brings: 'Failing banks no longer drag their state down.', costs: 'Every member answers for the others’ banks.', raise: { bankingUnion: 2 } },
    ],
    adviser: ['esm', 'banking'],
  },
  {
    id: 'whatever',
    year: 2012,
    title: 'Whatever it takes?',
    moment: 'Spreads at records. The currency itself is in question.',
    record: 'History tightened the rules, started the banking union, and the ECB promised “whatever it takes”.',
    era: 'euro',
    crisis: true,
    cards: [
      { id: 'rules', label: 'Tighter rules', brings: 'Creditors trust the debtors again.', costs: 'Austerity everywhere at once, in a slump.', history: true, raise: { fiscalRules: 2 } },
      { id: 'banking', label: 'Banking union', brings: 'Supervision and resolution in common.', costs: 'National banks lose their national shield.', history: true, raise: { bankingUnion: 2 } },
      { id: 'backstop', label: 'A conditional backstop', brings: '“Whatever it takes”: the ECB stands behind a state in a programme.', costs: 'Governments may lean on the promise.', history: true, raise: { lastResort: 1 } },
      { id: 'deposits', label: 'Common deposit insurance', brings: 'A euro in a bank is safe everywhere.', costs: 'Savers in the North insure banks in the South.', raise: { bankingUnion: 3 } },
      { id: 'reinsurance', label: 'Unemployment reinsurance', brings: 'The jobless are paid even where the budget is broke.', costs: 'Money flows from the North to the South.', raise: { unemploymentReinsurance: 1 } },
      { id: 'fiscal', label: 'A fiscal union', brings: 'A federal budget that pays out in a slump.', costs: 'A tax power in Brussels, asked of the peoples.', raise: { federalBudget: 1 } },
    ],
    adviser: ['reinsurance'],
  },
  {
    id: 'greece-again',
    year: 2015,
    title: 'Greece, again',
    moment: 'Greece refuses the cuts in a referendum. Banks close.',
    record: 'History agreed a third programme; Greece stayed.',
    era: 'euro',
    crisis: true,
    requiresEuro: true,
    cards: [
      { id: 'programme', label: 'A third programme', brings: 'Greece keeps the euro.', costs: 'More cuts, written by its creditors.', history: true, group: 'greece' },
      { id: 'grexit', label: 'Greece leaves the euro', brings: 'Its new currency falls; it can compete again.', costs: 'Its debt in euros soars; markets ask who is next.', depart: 'gr', group: 'greece' },
    ],
    adviser: ['programme'],
  },
  {
    id: 'brexit',
    year: 2016,
    title: 'The British question',
    moment: 'British support for the union has collapsed. London calls a referendum.',
    record: 'History: the United Kingdom voted to leave, by 52 to 48.',
    era: 'euro',
    crisis: false,
    ukStrained: true,
    cards: [
      { id: 'wait', label: 'Let the British decide', brings: 'No new demand on a sceptical people.', costs: 'The vote may go either way.', history: true },
    ],
    adviser: ['wait'],
  },
  {
    id: 'pandemic',
    year: 2020,
    title: 'The pandemic',
    moment: 'Everyone is hit at once, and the hardest-hit owe the most.',
    record: 'History lent for jobs (SURE) and borrowed together (NextGenerationEU).',
    era: 'future',
    crisis: true,
    cards: [
      { id: 'sure', label: 'Loans for jobs', brings: 'Workers stay on the payroll everywhere.', costs: 'The loans still add to each member’s debt.', history: true, raise: { unemploymentReinsurance: 1 } },
      { id: 'ngeu', label: 'A recovery fund', brings: 'Common borrowing, spent where the damage is worst.', costs: 'The first common debt: a precedent the North fears.', history: true, raise: { commonDebt: 1 } },
      { id: 'eurobonds', label: 'Permanent common debt', brings: 'A safe European bond for good.', costs: 'Each answers for the others’ debts, for good.', raise: { commonDebt: 2 } },
      { id: 'budget', label: 'A federal budget', brings: 'Money flows to the next slump on its own.', costs: 'A tax power in Brussels, asked of the peoples.', raise: { federalBudget: 1 } },
    ],
    adviser: ['sure', 'ngeu'],
  },
  {
    id: 'energy',
    year: 2022,
    title: 'Energy and war',
    moment: 'Gas prices multiply. The ECB must raise rates.',
    record: 'History gave the ECB a spread shield (TPI) and set a minimum-wage framework.',
    era: 'future',
    crisis: true,
    cards: [
      { id: 'tpi', label: 'A spread shield', brings: 'Rates can rise without one member’s spread exploding.', costs: 'Another promise that the central bank stands behind states.', history: true, raise: { lastResort: 2 } },
      { id: 'wage', label: 'A European minimum wage', brings: 'Low wages rise with prices everywhere.', costs: 'Wages can no longer fall where a member must catch up.', history: true, raise: { wageFloor: 1 } },
      { id: 'reinsurance', label: 'Permanent unemployment reinsurance', brings: 'The next slump is cushioned automatically.', costs: 'A standing transfer from North to South.', raise: { unemploymentReinsurance: 2 } },
    ],
    adviser: [],
  },
  {
    id: 'draghi',
    year: 2024,
    title: 'The Draghi report',
    moment: 'Europe falls behind in technology and must rearm.',
    record: 'History rewrote the budget rules; the common investment the report asked for did not come.',
    era: 'future',
    crisis: false,
    cards: [
      { id: 'new-rules', label: 'New budget rules', brings: 'Each country gets its own path to lower debt.', costs: 'Rules bent to each case bite less.', history: true, cap: { fiscalRules: 1 } },
      { id: 'invest', label: 'Common investment', brings: 'The 800 billion a year the report asked for, borrowed together.', costs: 'Permanent common debt.', raise: { commonDebt: 2 } },
      { id: 'budget', label: 'A federal budget', brings: 'A budget to invest and to stabilise.', costs: 'A tax power in Brussels, asked of the peoples.', raise: { federalBudget: 1 } },
    ],
    adviser: [],
  },
]

/** The cards on the table at a stop: its own, then the two that are always there. */
export function cardsOf(stop: EuropeStop): readonly ReformCard[] {
  return [...stop.cards, UNION, NOTHING]
}

/** Whether a card would change anything on what stands. */
export function cardAvailable(card: ReformCard, standing: Architecture): boolean {
  if (card.raise !== undefined) {
    return Object.entries(card.raise).some(([lever, level]) => standing[lever as Lever] < (level ?? 0))
  }
  if (card.cap !== undefined) {
    return Object.entries(card.cap).some(([lever, level]) => standing[lever as Lever] > (level ?? 0))
  }
  return true
}

/** What the signed cards leave standing. */
export function applyCards(standing: Architecture, cards: readonly ReformCard[]): Architecture {
  const next: Record<Lever, number> = { ...standing }
  for (const card of cards) {
    for (const [lever, level] of Object.entries(card.raise ?? {})) {
      next[lever as Lever] = Math.max(next[lever as Lever], level ?? 0)
    }
    for (const [lever, level] of Object.entries(card.cap ?? {})) {
      next[lever as Lever] = Math.min(next[lever as Lever], level ?? 0)
    }
  }
  return next
}

/** Toggles a card in a selection: groups exclude each other; "nothing" clears the rest. */
export function toggleCard(stop: EuropeStop, selected: readonly string[], id: string): string[] {
  const card = cardsOf(stop).find((c) => c.id === id)
  if (card === undefined) return [...selected]
  if (selected.includes(id)) return selected.filter((s) => s !== id)
  if (card.kind === 'nothing') return [id]
  const others = selected.filter((s) => {
    const other = cardsOf(stop).find((c) => c.id === s)
    return other !== undefined && other.kind !== 'nothing' && (card.group === undefined || other.group !== card.group)
  })
  return [...others, id]
}

export interface EuropeDecision {
  readonly stop: string
  readonly cards: readonly string[]
  /** What the player chose when a country said no. */
  readonly onRefusal?: OnRefusal
}

export interface EuropeRun {
  readonly seed: string
  readonly decisions: readonly EuropeDecision[]
}

const stopById = (id: string): EuropeStop | undefined => STOPS.find((s) => s.id === id)
const picked = (stop: EuropeStop, ids: readonly string[]): ReformCard[] =>
  cardsOf(stop).filter((c) => ids.includes(c.id))

/** The proposals and the standing choices a run's decisions make. */
export function proposalsOf(decisions: readonly EuropeDecision[]): {
  readonly proposals: Proposal[]
  readonly refusedEuro: HistoryMemberId[]
  readonly refusedEntry: PolityId[]
  readonly departures: Array<{ member: HistoryMemberId; year: number }>
  /** For each decision, the index of its proposal (or -1 if it proposed nothing). */
  readonly proposalOf: number[]
} {
  const proposals: Proposal[] = []
  const refusedEuro: HistoryMemberId[] = []
  const refusedEntry: PolityId[] = []
  const departures: Array<{ member: HistoryMemberId; year: number }> = []
  const proposalOf: number[] = []
  for (const decision of decisions) {
    const stop = stopById(decision.stop)
    if (stop === undefined) {
      proposalOf.push(-1)
      continue
    }
    const cards = picked(stop, decision.cards)
    for (const card of cards) {
      refusedEuro.push(...(card.refuseEuro ?? []))
      refusedEntry.push(...(card.refuseEntry ?? []))
      if (card.depart !== undefined) departures.push({ member: card.depart, year: stop.year })
    }
    const moves = cards.some((c) => c.raise !== undefined || c.cap !== undefined || c.adoptsMajority === true)
    if (!moves) {
      proposalOf.push(-1)
      continue
    }
    proposalOf.push(proposals.length)
    proposals.push({
      year: stop.year,
      architecture: BEFORE_MAASTRICHT,
      move: (standing) => applyCards(standing, cards),
      ...(stop.effective === undefined ? {} : { effective: stop.effective }),
      ...(cards.some((c) => c.adoptsMajority === true) ? { adoptsMajority: true } : {}),
      ...(cards.some((c) => c.parliamentary === true) ? { parliamentary: true } : {}),
      optOuts: cards.flatMap((c) => c.optOuts ?? []),
      onRefusal: decision.onRefusal ?? 'abandon',
    })
  }
  return { proposals, refusedEuro, refusedEntry, departures, proposalOf }
}

/** Plays a run's decisions from Maastricht to `lastYear`. */
export function playEurope(run: EuropeRun, lastYear: number = LAST_YEAR): RoadResult {
  const { proposals, refusedEuro, refusedEntry, departures } = proposalsOf(run.decisions)
  return playRoad(proposals, run.seed, { start: 1991, lastYear, refusedEuro, refusedEntry, departures })
}

/** What stands at the end of a road: the last architecture signed. */
export function standingOf(result: RoadResult): Architecture {
  return result.choices.timeline[result.choices.timeline.length - 1]?.architecture ?? BEFORE_MAASTRICHT
}

/** What the player sees when a stop opens. */
export interface StopView {
  readonly stop: EuropeStop
  /** The union on 1 January of the stop's year. */
  readonly state: PolityState
  readonly standing: Architecture
  readonly window: CrisisWindow
  /** The road so far, through the year before. */
  readonly road: RoadResult
}

function viewAt(run: EuropeRun, stop: EuropeStop): StopView {
  const road = playEurope(run, stop.year - 1)
  const standing = standingOf(road)
  const window =
    stop.year < 1999
      ? crisisWindow(null, stop.year)
      : crisisWindow(runHistory(road.choices, HISTORICAL_SHOCKS, stop.year), stop.year)
  return { stop, state: road.final, standing, window, road }
}

/** Whether a stop is played on this road. */
function shown(view: StopView): boolean {
  if (view.stop.requiresEuro === true && view.standing.nationalCurrency === 1) return false
  if (view.stop.ukStrained === true) {
    const uk = view.state.support.uk
    if (uk === undefined || uk >= SUPPORT.exitTrigger + 8) return false
  }
  return true
}

/** The next stop to decide, or null when every stop up to 2024 is behind. */
export function nextStop(run: EuropeRun): StopView | null {
  const decided = new Set(run.decisions.map((d) => d.stop))
  const lastDecided = Math.max(-1, ...run.decisions.map((d) => STOPS.findIndex((s) => s.id === d.stop)))
  for (let index = lastDecided + 1; index < STOPS.length; index += 1) {
    const stop = STOPS[index]!
    if (decided.has(stop.id)) continue
    const view = viewAt(run, stop)
    if (shown(view)) return view
  }
  return null
}

export interface Preview {
  readonly to: Architecture
  readonly treaty: boolean
  readonly odds: readonly CountryOdds[]
  /** Chance that every country says yes. */
  readonly passes: number
}

/** What a selection would ask of each country, before it is put. */
export function previewOf(view: StopView, ids: readonly string[]): Preview {
  const cards = picked(view.stop, ids)
  const to = applyCards(view.standing, cards)
  const adoptsMajority = cards.some((c) => c.adoptsMajority === true)
  const parliamentary = cards.some((c) => c.parliamentary === true)
  const advance = cards.flatMap((c) => c.optOuts ?? [])
  const state: PolityState = {
    ...view.state,
    optOuts: [
      ...view.state.optOuts,
      ...advance.flatMap((id) => optOutLevers(view.standing, to).map((lever) => ({ polity: id, lever }))),
    ],
  }
  const unchanged = LEVERS.every((lever) => to[lever] === view.standing[lever]) && !adoptsMajority
  if (unchanged) return { to, treaty: false, odds: [], passes: 1 }
  const odds = ratificationOdds(state, view.standing, to, view.window, adoptsMajority, [], parliamentary)
  const treaty = isTreaty(view.standing, to, adoptsMajority)
  const passes = treaty || !state.qualifiedMajority ? odds.reduce((p, o) => p * o.odds, 1) : 1
  return { to, treaty, odds, passes }
}

/** The vote at a stop just decided, if anything was put to it. */
export function voteAt(run: EuropeRun, stopId: string): { readonly step: RoadStep; readonly road: RoadResult } | null {
  const stop = stopById(stopId)
  if (stop === undefined) return null
  const index = run.decisions.findIndex((d) => d.stop === stopId)
  const { proposalOf } = proposalsOf(run.decisions)
  const proposal = proposalOf[index] ?? -1
  if (proposal === -1) return null
  const road = playEurope(run, stop.year)
  const step = road.steps.find((s) => s.index === proposal && s.attempt === 0)
  return step === undefined ? null : { step, road }
}

/** The ways out of a no (part 3): an opt-out only where every blocker is small enough. */
export function remedies(step: RoadStep): readonly OnRefusal[] {
  const optOut = step.result.blockers.length > 0 && step.result.blockers.every((id) => canOptOut(step.before, id))
  return optOut ? ['abandon', 'revote', 'optOut'] : ['abandon', 'revote']
}

/** History's card at each stop, and how history answered a no. */
export function historyDecision(stop: EuropeStop): EuropeDecision {
  const cards = stop.cards.filter((c) => c.history === true).map((c) => c.id)
  return { stop: stop.id, cards: cards.length === 0 ? ['nothing'] : cards, onRefusal: stop.id === 'maastricht' ? 'optOut' : 'revote' }
}

/** Easy's adviser at each stop, answering a no with a second vote or an opt-out. */
export function adviserDecision(view: StopView): EuropeDecision {
  const available = cardsOf(view.stop).filter((c) => cardAvailable(c, view.standing)).map((c) => c.id)
  const cards = view.stop.adviser.filter((id) => available.includes(id))
  return { stop: view.stop.id, cards: cards.length === 0 ? ['nothing'] : cards, onRefusal: 'optOut' }
}

/** Plays a whole road by a rule, one stop at a time (for tests and the roads). */
export function playBy(seed: string, decide: (view: StopView) => EuropeDecision): EuropeRun {
  let run: EuropeRun = { seed, decisions: [] }
  for (let guard = 0; guard < STOPS.length; guard += 1) {
    const view = nextStop(run)
    if (view === null) break
    run = { ...run, decisions: [...run.decisions, decide(view)] }
  }
  return run
}

/** History's road on a seed: the comparison every run is held against. */
export function historyRun(seed: string): EuropeRun {
  return playBy(seed, (view) => historyDecision(view.stop))
}

/** The run's score, lower is better (`roadVerdict`). */
export function scoreOfRun(run: EuropeRun): number {
  return roadVerdict(playEurope(run))
}
