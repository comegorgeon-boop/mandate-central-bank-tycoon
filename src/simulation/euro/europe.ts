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
import {
  applyMove,
  foundingCosts,
  foundingDepth,
  foundingKind,
  foundingQuestion,
  openFoundingParts,
  playFounding,
  type FoundingMove,
  type FoundingProposal,
  type FoundingRoad,
  type FoundingStanding,
} from './foundingRoad.ts'
import { LEVERS } from './architecture.ts'
import type { MoneyRegime } from './founding.ts'
import { HISTORY_1990 } from './foundingRoad.ts'
import { admitted } from './strategies.ts'
import { HISTORICAL_SHOCKS, LAST_YEAR, inForce, runHistory, type HistoryChoices, type HistoryMemberId, type HistoryOutcome, type Inheritance } from './history.ts'
import { HISTORICAL_FOUNDING, handoverOf, runFounding, type FoundingEndState, type FoundingId, type FoundingOutcome } from './founding.ts'
import { HISTORICAL_CHOICES } from './record.ts'
import { readFuture, type FutureReading } from './future.ts'
import {
  BEFORE_MAASTRICHT,
  NO_CRISIS,
  POLITIES,
  QUALIFIED_SHARE,
  SUPPORT,
  EXIT_LOW_YEARS,
  oddsFor,
  canOptOut,
  canStayOut,
  concessionOf,
  restrictParts,
  crisisWindow,
  isTreaty,
  optOutLevers,
  playRoad,
  ratificationOdds,
  roadVerdict,
  openParts,
  type CountryOdds,
  type CrisisWindow,
  type Gate,
  type ProposalPart,
  type OnRefusal,
  type PolityId,
  type PolityState,
  type Proposal,
  type RoadResult,
  type RoadStep,
  type SocialMove,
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
  /**
   * History proposed it and it failed (the defence community, 1954): the
   * record still plays it, but the screen must not mark it as what history
   * signed (QUESTIONS #58).
   */
  readonly failed?: true
  /** Levers raised to at least these levels. */
  readonly raise?: Partial<Record<Lever, number>>
  /** Levers brought down to at most these levels (the euro is `nationalCurrency: 0`). */
  readonly cap?: Partial<Record<Lever, number>>
  readonly adoptsMajority?: true
  /** A modest treaty: ratified by parliament where the constitution allows. */
  readonly parliamentary?: true
  /**
   * The card that is this reform as a modest treaty (the Constitution's Lisbon): a concession after a no. The single
   * currency has one too, 'parliaments': where every no was a referendum a government chose to hold (France, the
   * Netherlands, Denmark), the same treaty can go through the parliaments the year after, as Lisbon did in 2007
   * (tester round 11: France's no to Maastricht offered only "Drop the treaty", QUESTIONS #76).
   */
  readonly modest?: string
  /** Opt-outs negotiated before the vote. */
  readonly optOuts?: readonly PolityId[]
  /** Members kept out of the currency. */
  readonly refuseEuro?: readonly HistoryMemberId[]
  /** Countries kept out of the union. */
  readonly refuseEntry?: readonly PolityId[]
  /** A social chapter: common minimum standards at work, and who stays out of it (`support.ts`). */
  readonly social?: SocialMove
  /** A member pushed out of the currency at this stop. */
  readonly depart?: HistoryMemberId
  /** Cards of one group exclude each other. */
  readonly group?: string
  /**
   * The central bank's own decision (2010's and 2012's bond buying, 2022's spread shield): where one money stands,
   * no government or people votes on it (`ProposalPart.decree`, QUESTIONS #76).
   */
  readonly centralBank?: true
  readonly kind?: 'union' | 'nothing'
  /** Before 1991: what it changes in the founding union (`foundingRoad.ts`). */
  readonly found?: FoundingMove
  /** Before 1991: when this card's part takes effect, if not with the rest. */
  readonly effective?: number
  /** Countries let in earlier than the record, and when. */
  readonly admitAt?: Readonly<Partial<Record<PolityId, number>>>
  /**
   * The card's words on a road with no single currency: "National banks answer
   * to Frankfurt", "A euro in a bank", "Eurobonds" were read on roads that had
   * kept their national currencies (tester round 5, QUESTIONS #63).
   */
  readonly noEuro?: { readonly label?: string; readonly brings?: string; readonly costs?: string }
  /**
   * The card's words where a lower level of what it raises is already in
   * force: it is offered as what it adds, named so (tester round 8: crisis
   * reinsurance passed in 2010, then "Permanent unemployment reinsurance"
   * offered in 2020 as if nothing stood). Reverse: drop the field and its use
   * in `cardsOn`.
   */
  readonly deepens?: { readonly label: string; readonly brings?: string }
  /**
   * Only on a road where its premise holds: a card that names a country, a
   * band or the ECB is not offered where that country is out, that band
   * floats, or there is no euro.
   */
  readonly when?: (facts: StoryFacts) => boolean
}

/**
 * What the player's earlier choices leave standing when a stop opens: the
 * story's later stops read these, so that a stop never presupposes an outcome
 * the player changed (Greece kept out of the euro, an army that passed,
 * Britain in from 1958, currencies left to float).
 */
export interface StoryFacts {
  /** Members of the union on 1 January of the stop's year. */
  readonly members: readonly PolityId[]
  /** The founding union's money (history's by 1990 for a run from Maastricht). */
  readonly money: MoneyRegime
  /** A government above the nations already signed (the army, or political union). */
  readonly political: boolean
  /** The single currency is signed. */
  readonly euro: boolean
  /** Members inside the currency in the year before the stop. */
  readonly inEuro: readonly HistoryMemberId[]
  /** The cards the player signed at each earlier stop. */
  readonly signed: Readonly<Record<string, readonly string[]>>
  /** Ordinary laws pass by qualified majority (signed, or brought by a government above the nations). */
  readonly majority: boolean
  /** Countries that voted themselves out, and the year of the vote. */
  readonly departed: ReadonlyArray<{ readonly polity: PolityId; readonly year: number }>
  /** The year of the last stop decided, or null at the first. */
  readonly lastStop: number | null
  /**
   * Greece in trouble the year before (borrowing 5 points over Germany, or
   * 15 % jobless): the record's 2015 is a referendum against the cuts and
   * banks closed, which a road where Greece is fine never lived (tester round 6).
   */
  readonly greeceStrained?: boolean
  /** Some member of the currency borrowed 4 points over Germany the year before: the record's 2012 (tester round 6). */
  readonly spreadsHigh?: boolean
  /** Capital moves freely (the founding road's last word; history's from 1990). Optional: true when absent. */
  readonly capitalFree?: boolean
}

export type EraId = 'founding' | 'maastricht' | 'euro' | 'future'

export const ERAS: Readonly<Record<EraId, { readonly from: number; readonly to: number; readonly title: string }>> = {
  founding: { from: 1950, to: 1990, title: 'From coal and steel to the single market' },
  maastricht: { from: 1991, to: 1998, title: 'From Maastricht to the euro' },
  euro: { from: 1999, to: 2019, title: 'The euro’s first twenty years' },
  future: { from: 2020, to: LAST_YEAR, title: 'Pandemic, war, and the next rules' },
}

/** When Maastricht happened, in the one wording the setup and the stop share: negotiated in 1991, signed in 1992. */
export const MAASTRICHT_DATES = 'meet at Maastricht in December 1991 and sign in February 1992'
/** The setup's way in at Maastricht: the same dates as the stop's moment. */
export const MAASTRICHT_START = 'Or start at Maastricht: agreed December 1991, signed February 1992'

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
  /** How history answered a no here (the defence community was dropped). */
  readonly historyRefusal?: OnRefusal
  /** Only on a road where its premise holds (`StoryFacts`). */
  readonly when?: (facts: StoryFacts) => boolean
  /** The moment as this road lives it, where the record's would contradict the player's choices. */
  readonly momentOn?: (facts: StoryFacts) => string
  /** The stop's title as this road lives it ("The EMS crisis" on a road that floated in 1979: tester round 5). */
  readonly titleOn?: (facts: StoryFacts) => string
  /**
   * When the stop is not played on this road, what this road lived instead
   * that year, in one sentence (the years' screen says it), or null to say
   * nothing. A skipped stop's own moment is history's, and false here: the
   * EMS crisis where one money has run since 1972 (QUESTIONS #58).
   */
  readonly skippedOn?: (facts: StoryFacts) => string | null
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

/** Before 1991, political union is the defence and political communities' road. */
const UNION_FOUNDING: ReformCard = { ...UNION_CARD_TEXT(), found: { political: true } }

function UNION_CARD_TEXT(): Omit<ReformCard, 'raise'> {
  return {
    id: 'union',
    label: 'Propose political union',
    brings: 'A European government, a real budget, a federal debt.',
    costs: 'The most sovereignty of all, asked of every people.',
    kind: 'union',
  }
}

const NOTHING: ReformCard = {
  id: 'nothing',
  label: 'Propose nothing',
  brings: 'No sovereignty given up, no vote to lose.',
  costs: 'Europe meets what comes with what it has.',
  kind: 'nothing',
}

const isIn = (f: StoryFacts, id: PolityId): boolean => f.members.includes(id)

/** No single money signed before 1991 (the Werner plan's "one money now" makes it, from 1972). */
const noMoneyYet = (f: StoryFacts): boolean => f.money !== 'single'

/** "Britain, Ireland and Denmark". */
function listed(ids: readonly PolityId[]): string {
  const names = ids.map((id) => POLITIES.find((p) => p.id === id)?.name ?? id)
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

const COUNT_WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen']

/** The governments at the table: one per member, Luxembourg (not modelled) included. */
const governments = (f: StoryFacts): string => COUNT_WORDS[f.members.length + 1] ?? 'The'

/** The first enlargement's candidates: those not already in. */
const firstCandidates = (f: StoryFacts): PolityId[] => (['uk', 'ie', 'dk'] as const).filter((id) => !isIn(f, id))

/** The founding decades (CAMPAGNE part 2; step 2): played when the run starts in 1950. */
export const FOUNDING_STOPS: readonly EuropeStop[] = [
  {
    id: 'schuman',
    year: 1950,
    title: 'The Schuman Declaration',
    moment: 'Five years after the war, France offers to pool coal and steel with Germany.',
    record: 'History chose the Coal and Steel Community, under a High Authority above the governments.',
    era: 'founding',
    crisis: false,
    effective: 1952,
    cards: [
      { id: 'coal', label: 'Pool coal and steel', brings: 'War between France and Germany becomes materially impossible; one market for two industries.', costs: 'A High Authority decides above the governments.', history: true, found: { trade: 1 }, group: 'trade' },
      { id: 'fta', label: 'A free-trade area', brings: 'Tariffs fall between the members, and each keeps its own trade policy.', costs: 'Less trade created than a common market, and no common institutions.', found: { trade: 2 }, group: 'trade' },
    ],
    adviser: ['coal'],
  },
  {
    id: 'edc',
    year: 1954,
    title: 'The Defence Community',
    moment: 'The Korean War: the Americans want Germany rearmed. A European army is proposed instead.',
    record: 'History proposed a European army and a political community; the French Assembly said no.',
    era: 'founding',
    crisis: false,
    historyRefusal: 'abandon',
    // A government above the nations already signed in 1950: no army to propose.
    when: (f) => !f.political,
    skippedOn: (f) => (f.political ? 'A European government already stands: there is no army to vote on.' : null),
    cards: [
      { id: 'army', label: 'A European army and political community', brings: 'One army, one assembly, the start of a European government.', costs: 'The most sovereignty of all, nine years after the war.', history: true, failed: true, found: { political: true }, kind: 'union', group: 'defence' },
      // One or the other (tester round 11: NATO read "No vote", then "Passes: 35 %" with the army ticked beside it).
      { id: 'nato', label: 'Rearm Germany inside NATO', brings: 'Security from the Americans; no sovereignty given to Europe.', costs: 'Europe’s defence stays national, under an American umbrella.', group: 'defence' },
    ],
    adviser: [],
  },
  {
    id: 'rome',
    year: 1957,
    title: 'The Treaties of Rome',
    moment: 'After the army’s failure, the founders try again through the economy.',
    momentOn: (f) =>
      f.political
        ? 'A European government is signed. Now the founders turn to the economy.'
        : f.signed.edc?.includes('army') === true
          ? 'After the army’s failure, the founders try again through the economy.'
          : 'Without a European army, the founders turn to the economy.',
    record: 'History chose a customs union and a common market, from 1958.',
    era: 'founding',
    crisis: false,
    effective: 1958,
    cards: [
      { id: 'common-market', label: 'A customs union and common market', brings: 'Trade created among the members, one external tariff, goods, people and capital moving in time.', costs: 'One trade policy for all; some trade diverted from outsiders.', history: true, found: { trade: 3 }, group: 'trade' },
      { id: 'free-trade', label: 'Free trade only', brings: 'The British choice: tariffs fall, each country keeps its own policy.', costs: 'Smaller gains; no common rules, no common institutions.', found: { trade: 2 }, group: 'trade' },
      { id: 'with-britain', label: 'Bring Britain in now', brings: 'The largest European economy of the time joins the market from the start.', costs: 'London wants free trade, not a union: inside, its veto weighs on every later treaty, and it will want opt-outs.', admitAt: { uk: 1958 } },
    ],
    adviser: ['common-market'],
  },
  {
    id: 'cap',
    year: 1962,
    title: 'The Common Agricultural Policy',
    moment: 'One worker in five in the Community still works the land, and food prices swing.',
    record: 'History chose guaranteed prices.',
    era: 'founding',
    crisis: false,
    cards: [
      { id: 'prices', label: 'Guaranteed prices', brings: 'Stable farm incomes; France’s farmers secured.', costs: 'Surpluses, a large budget, and higher food prices.', history: true, found: { cap: 2 }, group: 'cap' },
      { id: 'aids', label: 'Aids to farm incomes', brings: 'Incomes supported without buying up surpluses.', costs: 'Smaller transfers to the farm countries; France asks more.', found: { cap: 1 }, group: 'cap' },
    ],
    adviser: ['aids'],
  },
  {
    id: 'empty-chair',
    year: 1965,
    title: 'The empty chair',
    moment: 'Under the treaty, majority voting is due from 1966. In history, France left its seat empty rather than accept it.',
    record: 'History kept every country’s veto in practice (the Luxembourg compromise).',
    era: 'founding',
    crisis: true,
    // Majority voting already stands (a government above the nations brings it): no veto left to fight over.
    when: (f) => !f.majority,
    skippedOn: (f) => (f.majority ? 'Majority voting already stands: there is no veto left to fight over.' : null),
    cards: [
      { id: 'veto', label: 'Keep the veto', brings: 'France returns; no country is ever outvoted.', costs: 'Every law needs every government: one no holds up the rest.', history: true, group: 'voting' },
      { id: 'majority', label: 'Vote by majority, from 1966', brings: 'Ordinary laws pass without unanimity.', costs: 'A country can be outvoted on what it cares about.', adoptsMajority: true, found: { adoptsMajority: true }, group: 'voting' },
    ],
    adviser: ['veto'],
  },
  {
    id: 'werner',
    year: 1970,
    title: 'The Werner plan',
    moment: 'The dollar system is cracking. A plan promises one European money by 1980.',
    record: 'History promised the single currency, then let the plan die with Bretton Woods.',
    era: 'founding',
    crisis: true,
    effective: 1972,
    cards: [
      { id: 'currency-now', label: 'One money now', brings: 'No more devaluations among the members.', costs: 'One rate for economies still far apart, and a bank run by governments.', found: { money: 'single' }, group: 'money' },
      { id: 'currency-bank', label: 'One money, with an independent bank', brings: 'The Bundesbank’s credibility for all.', costs: 'More sovereignty still: no government sets the rate.', found: { money: 'single', independent: true }, group: 'money' },
      { id: 'promise', label: 'Promise it for later', brings: 'Each currency keeps its own rate through the storms.', costs: 'No common anchor when Bretton Woods ends.', history: true, group: 'money' },
    ],
    adviser: ['promise'],
  },
  {
    id: 'snake',
    year: 1972,
    title: 'The snake, and the first enlargement',
    moment: 'The currencies float. Britain, Ireland and Denmark ask to join.',
    momentOn: (f) => {
      const money = f.money === 'single' ? 'The dollar floats; the members already share one money.' : 'The currencies float.'
      const ask = firstCandidates(f)
      return ask.length === 0 ? money : `${money} ${listed(ask)} ask${ask.length === 1 ? 's' : ''} to join.`
    },
    record: 'History chose a band between currencies (the snake), let the three in, and created a regional fund (1975).',
    era: 'founding',
    crisis: false,
    effective: 1972,
    cards: [
      { id: 'band', label: 'Tie the currencies in a band', brings: 'Stable rates inside the market; farm prices protected.', costs: 'A country that inflates more must realign, or leave the band.', history: true, found: { money: 'band' }, when: (f) => f.money !== 'single' },
      { id: 'funds', label: 'A regional fund, from 1975', brings: 'Money for the poorest regions.', costs: 'The richer members pay.', history: true, found: { cohesion: 1 }, effective: 1975 },
      { id: 'no-enlargement', label: 'Keep the three out', brings: 'A smaller union that agrees more easily.', costs: 'Their markets stay outside; their trade is diverted.', refuseEntry: ['uk', 'ie', 'dk'], when: (f) => firstCandidates(f).length === 3 },
      // Britain already in (brought in at Rome): only the two others are at the door.
      { id: 'no-enlargement-two', label: 'Keep Ireland and Denmark out', brings: 'A smaller union that agrees more easily.', costs: 'Their markets stay outside; their trade is diverted.', refuseEntry: ['ie', 'dk'], when: (f) => isIn(f, 'uk') && !isIn(f, 'ie') && !isIn(f, 'dk') },
    ],
    adviser: ['band', 'funds'],
  },
  {
    id: 'monetary-system',
    year: 1979,
    title: 'The European Monetary System',
    moment: 'A second oil shock. Inflation is in double digits from Rome to London.',
    // One money with its own central bank: no national inflation runs on its own; Britain may not be in.
    momentOn: (f) =>
      f.money === 'single'
        ? 'A second oil shock: the price of oil doubles, and one central bank answers for every member.'
        : // Not "double digits from Rome to London": that is the record's inflation, and this road's
          // figures, a screen later, may say otherwise (tester round 5). The shock itself is common.
          'A second oil shock: the Iranian revolution doubles the price of oil. Each currency meets it its own way.',
    record: 'History chose a band anchored, in fact, on the German mark, and let Greece in (1981).',
    era: 'founding',
    crisis: true,
    effective: 1979,
    cards: [
      { id: 'anchored', label: 'A system anchored on the mark', brings: 'Germany’s credibility, imported: inflation comes down.', costs: 'The Bundesbank sets the tone, and the disinflation hurts.', history: true, found: { money: 'anchored' }, group: 'money', when: (f) => f.money !== 'single' },
      { id: 'symmetric', label: 'A symmetric system', brings: 'Every currency carries the band together.', costs: 'No anchor: credibility is imported slowly.', found: { money: 'band' }, group: 'money', when: (f) => f.money !== 'single' },
      { id: 'float', label: 'Let them float', brings: 'Each country absorbs the shock its own way.', costs: 'Inflation stays where each central bank leaves it.', found: { money: 'float' }, group: 'money', when: (f) => f.money !== 'single' },
      { id: 'greece-later', label: 'Keep Greece waiting', brings: 'No poorer, less credible member yet.', costs: 'A young democracy left outside.', refuseEntry: ['gr'] },
    ],
    adviser: ['anchored'],
  },
  {
    id: 'single-act',
    year: 1986,
    title: 'The Single Act',
    moment: 'Spain and Portugal are at the door. Delors wants one market, without frontiers, by 1993.',
    // They join on 1 January 1986, before the vote: "at the door" over their own rows read wrong (tester round 6).
    momentOn: (f) => (isIn(f, 'es') ? 'Spain and Portugal are due to join this year. Delors wants one market, without frontiers, by 1993.' : 'Delors wants one market, without frontiers, by 1993.'),
    record: 'History chose the single market with majority voting for it (1986), then freed capital, doubled the funds (1988) and policed competition (1989).',
    era: 'founding',
    crisis: false,
    effective: 1993,
    historyRefusal: 'revote',
    cards: [
      { id: 'market', label: 'The single market by 1993', brings: 'No more frontiers inside: cheaper goods, larger firms, fiercer competition.', costs: 'Majority voting on the market’s laws.', history: true, found: { trade: 4, marketMajority: true }, parliamentary: true },
      { id: 'capital', label: 'Free capital from 1990', brings: 'Savings go where they earn most.', costs: 'Fixed rates and free capital: the band can be attacked.', history: true, found: { capitalFree: true }, effective: 1990, when: noMoneyYet },
      // One money already: there is no band to attack, but savings can still run from a member in trouble.
      { id: 'capital-one', label: 'Free capital from 1990', brings: 'Savings go where they earn most.', costs: 'Savings can flee a member that falters.', history: true, found: { capitalFree: true }, effective: 1990, when: (f) => !noMoneyYet(f) },
      { id: 'competition', label: 'Police competition from Brussels', brings: 'Mergers and state aid answer to the Commission: no national champion is shielded from the market.', costs: 'A government can no longer save its own firms.', history: true, found: { competition: true }, effective: 1990, group: 'industry' },
      // Airbus's road made the rule: governments keep their aid and build champions together (QUESTIONS #56).
      { id: 'champions', label: 'Build European champions', brings: 'Governments keep their aid and merge firms into giants, as they did for Airbus.', costs: 'Shielded champions: the market loses the gain that competition brings.', found: { champions: true }, effective: 1990, group: 'industry' },
      { id: 'delors-funds', label: 'Double the cohesion funds', brings: 'The poorer members can face the market.', costs: 'The payers pay twice as much.', history: true, found: { cohesion: 2 }, effective: 1990 },
      { id: 'south-later', label: 'Hold back Spain and Portugal', brings: 'No new receivers of funds.', costs: 'Their entry, due this year, is put off: two young democracies left outside.', refuseEntry: ['es', 'pt'] },
    ],
    adviser: ['market', 'competition', 'delors-funds'],
  },
]

/** Permanent reinsurance where crisis reinsurance (2010, 2012) or loans for jobs (SURE) already stand. */
const DEEPER_REINSURANCE = { label: 'Make unemployment reinsurance permanent', brings: 'The crisis scheme that stands (SURE, or one you passed) pays out in every slump, automatically.' } as const

const LATER_STOPS: readonly EuropeStop[] = [
  {
    id: 'maastricht',
    year: 1992,
    title: 'Maastricht',
    // Negotiated at Maastricht in December 1991, signed on 7 February 1992: the stop is the signature's year, the
    // era starts with the negotiation, and both texts say so in the same words (tester round 8: "start at Maastricht,
    // in 1991" then "1992, Maastricht"). Reverse: drop the dates from `moment`, `momentOn` and `MAASTRICHT_START`.
    moment: `Germany is reunited. Twelve governments ${MAASTRICHT_DATES}: they decide what Europe becomes.`,
    momentOn: (f) => `Germany is reunited. ${governments(f)} governments ${MAASTRICHT_DATES}: they decide what Europe becomes.`,
    record: 'History chose a single currency, an independent central bank and entry criteria.',
    era: 'maastricht',
    crisis: false,
    effective: 1999,
    cards: [
      { id: 'euro', label: 'A single currency', brings: 'No more devaluations inside the market; one money, one rate.', costs: 'Each country gives up its own currency and its own rate.', history: true, cap: { nationalCurrency: 0 }, modest: 'parliaments' },
      { id: 'opt-outs', label: 'Opt-outs for London and Copenhagen', brings: 'The two most sceptical peoples keep their currencies.', costs: 'A union with two speeds from the start.', history: true, optOuts: ['uk', 'dk'], when: (f) => noMoneyYet(f) && isIn(f, 'uk') && isIn(f, 'dk') },
      { id: 'opt-out-uk', label: 'An opt-out for London', brings: 'The most sceptical people keeps its currency.', costs: 'A union with two speeds from the start.', history: true, optOuts: ['uk'], when: (f) => noMoneyYet(f) && isIn(f, 'uk') && !isIn(f, 'dk') },
      { id: 'opt-out-dk', label: 'An opt-out for Copenhagen', brings: 'The most sceptical people keeps its currency.', costs: 'A union with two speeds from the start.', history: true, optOuts: ['dk'], when: (f) => noMoneyYet(f) && isIn(f, 'dk') && !isIn(f, 'uk') },
      { id: 'cohesion', label: 'Cohesion funds', brings: 'Roads, schools and firms where incomes are lowest.', costs: 'A standing bill for the richer members.', history: true, raise: { structuralFunds: 1 } },
      { id: 'budget', label: 'A federal budget', brings: 'Money flows to the member in a slump.', costs: 'The payers’ voters notice; a tax power in Brussels.', raise: { federalBudget: 1 } },
      { id: 'resort', label: 'A lender of last resort', brings: 'A panic cannot push a solvent state out.', costs: 'Governments may borrow more, counting on rescue.', raise: { lastResort: 1 } },
      { id: 'majority', label: 'Majority voting', brings: 'Ordinary laws pass without unanimity.', costs: 'A country can be outvoted on what it cares about.', adoptsMajority: true, when: (f) => !f.majority },
    ],
    adviser: ['euro', 'opt-outs', 'opt-out-uk', 'opt-out-dk', 'cohesion'],
  },
  {
    id: 'ems',
    year: 1993,
    title: 'The EMS crisis',
    moment: 'The pound and the lira were forced out of the band in 1992. Now speculators test the franc.',
    // One money signed before 1991: there is no band left to attack.
    when: (f) => f.money !== 'single',
    skippedOn: (f) => (f.money === 'single' ? 'No band to attack: the members have shared one money since the 1970s.' : null),
    // Floating since 1979: no system to break, only a plan to doubt.
    titleOn: (f) => (f.money === 'float' ? (f.euro ? 'Speculators test the plan' : 'Floating currencies') : f.capitalFree === false ? 'The band under controls' : 'The EMS crisis'),
    // "Speculators test the franc" after the player refused free capital (tester round 10, QUESTIONS #74).
    momentOn: (f) =>
      f.money === 'float'
        ? f.euro
          ? 'The currencies float, and speculators bet against the single-currency plan.'
          : // "Speculators bet against the single-currency plan" after it was refused (round-11 strategist).
            'The currencies float, and the single currency was refused: each country keeps its own money and its own rate.'
        : f.capitalFree === false
          ? 'Your capital controls still stand: in the model, a band under controls realigns instead of being attacked. In history, free capital let speculators force the pound and the lira out in 1992.'
          : isIn(f, 'uk')
          ? 'The pound and the lira were forced out of the band in 1992. Now speculators test the franc.'
          : 'The lira was forced out of the band in 1992. Now speculators test the franc.',
    record: 'History widened the bands to ±15 % and kept the single currency for 1999.',
    era: 'maastricht',
    crisis: true,
    effective: 1999,
    cards: [
      { id: 'bands', label: 'Widen the bands', brings: 'Speculators have nothing left to attack.', costs: 'The fixed rates are fixed in name only.', history: true, when: (f) => f.money !== 'float' },
      { id: 'euro-now', label: 'Sign the single currency now', brings: 'The crisis shows what fixed rates without one money cost.', costs: 'Each country gives up its currency.', cap: { nationalCurrency: 0 }, modest: 'parliaments' },
      { id: 'give-up', label: 'Give up the single currency', brings: 'Each country keeps its money and its rate.', costs: 'Devaluations go on dividing the market.', raise: { nationalCurrency: 1 } },
    ],
    adviser: ['bands'],
  },
  {
    id: 'pact',
    year: 1997,
    title: 'The Stability Pact',
    moment: 'Germany wants guarantees before giving up the mark.',
    momentOn: (f) =>
      f.money === 'single'
        ? 'One money has run since the 1970s. The governments weigh common limits on deficits.'
        : f.euro
          ? 'Germany wants guarantees before giving up the mark.'
          : 'Without one money, the governments weigh common limits on deficits.',
    // Without one money there is no currency to stabilise: the same rules, named for what they are (tester round 7).
    titleOn: (f) => (f.euro || f.money === 'single' ? 'The Stability Pact' : 'Common limits on deficits'),
    record: 'History chose the Pact (deficits under 3 %, debts under 60 %) and wrote the social chapter into the treaty, Britain now in.',
    era: 'maastricht',
    crisis: false,
    effective: 1999,
    cards: [
      { id: 'pact', label: 'The Pact', brings: 'A ceiling on deficits that everyone signs.', costs: 'A member in a slump must cut when it needs to spend.', history: true, raise: { fiscalRules: 1 }, group: 'rules', noEuro: { label: 'Deficit limits' } },
      { id: 'strict', label: 'Rules with automatic fines', brings: 'Markets believe the rules will bite.', costs: 'Budgets tighten in every recession at once.', raise: { fiscalRules: 2 }, group: 'rules' },
      { id: 'mobility', label: 'Portable social rights', brings: 'Workers can follow the jobs across borders.', costs: 'Pensions and benefits answer to common rules.', raise: { mobility: 1 } },
      { id: 'social', label: 'A social chapter', brings: 'Minimum standards at work, by majority: no member can undercut the others’ rules.', costs: 'Members below the floor lose part of their cost edge.', history: true, social: { out: [] }, group: 'social' },
      // Refused at Maastricht, the single currency may return five years on: the vote screen said
      // "It can return in 1997", and no later stop offered it (tester round 5, QUESTIONS #63).
      { id: 'euro-late', label: 'A single currency, after all', brings: 'No more devaluations inside the market; one money from 1999.', costs: 'Each country gives up its own currency and its own rate.', cap: { nationalCurrency: 0 }, modest: 'parliaments', when: (f) => !f.euro && f.money !== 'single' },
      // Maastricht's protocol of 1992: Britain stays out (QUESTIONS #56).
      { id: 'social-protocol', label: 'A social chapter without London', brings: 'Minimum standards at work for all but Britain, which keeps its own labour law.', costs: 'One market, two sets of rules on work.', social: { out: ['uk'] }, group: 'social', when: (f) => isIn(f, 'uk') },
    ],
    adviser: ['pact'],
  },
  {
    id: 'entry',
    year: 1998,
    title: 'Who enters the euro?',
    moment: 'Eleven countries meet the criteria, some on paper only.',
    momentOn: (f) => (isIn(f, 'es') && isIn(f, 'pt') ? 'Eleven countries meet the criteria, some on paper only.' : 'The candidates meet the criteria, some on paper only.'),
    record: 'History let all eleven in, Italy and Spain included.',
    era: 'maastricht',
    crisis: false,
    requiresEuro: true,
    // One money since the 1970s: every member is already in it, nobody enters.
    when: noMoneyYet,
    skippedOn: (f) =>
      !noMoneyYet(f) ? 'Nobody has to enter: every member already shares the one money.' : !f.euro ? 'No single currency was signed: each country keeps its own money.' : null,
    cards: [
      { id: 'eleven', label: 'All eleven', brings: 'A large market with one money.', costs: 'Very different economies on one rate.', history: true, group: 'entry', when: (f) => isIn(f, 'es') && isIn(f, 'pt') },
      { id: 'all', label: 'Every candidate', brings: 'A large market with one money.', costs: 'Very different economies on one rate.', history: true, group: 'entry', when: (f) => !(isIn(f, 'es') && isIn(f, 'pt')) },
      { id: 'core', label: 'A smaller core', brings: 'One rate for economies that move together.', costs: 'Italy and Spain stay out, and their trade too.', refuseEuro: ['it', 'es'], group: 'entry', when: (f) => isIn(f, 'es') },
      // Spain kept out of the union in 1986: only Italy is left to keep out.
      { id: 'core-italy', label: 'A smaller core', brings: 'One rate for economies that move together.', costs: 'Italy stays out, and its trade too.', refuseEuro: ['it'], group: 'entry', when: (f) => !isIn(f, 'es') },
    ],
    adviser: ['eleven', 'all'],
  },
  {
    id: 'greece',
    year: 2001,
    title: 'Greece asks to join',
    moment: 'Its debt is far over the line; its deficit, it says, is under it.',
    // A smaller core kept Italy (and Spain) out in 1998: Greece asks to join that core, not the eleven (tester round 7).
    momentOn: (f) =>
      f.inEuro.length > 0 && !f.inEuro.includes('it')
        ? 'Greece asks to join the smaller core that left Italy outside. Its debt is far over the line; its deficit, it says, is under it.'
        : 'Its debt is far over the line; its deficit, it says, is under it.',
    // Greece kept waiting in 1979 never joined the union: it cannot ask for the euro.
    // With one money since the 1970s, Greece has shared it since it joined.
    when: (f) => isIn(f, 'gr') && noMoneyYet(f),
    skippedOn: (f) => (!isIn(f, 'gr') ? 'Greece, kept out of the union, does not ask for the currency.' : null),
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
    momentOn: (f) => (f.members.length === POLITY_COUNT ? 'Twenty-five members need new rules to decide anything.' : 'The members need new rules to decide anything.'),
    record: 'History put a Constitution to the peoples; France and the Netherlands said no; Lisbon followed.',
    era: 'euro',
    crisis: false,
    // Its rules are majority voting: where it already stands, there is nothing left to put.
    when: (f) => !f.majority,
    skippedOn: (f) => (f.majority ? 'Majority voting already stands: no Constitution is needed to bring it.' : null),
    cards: [
      { id: 'constitution', label: 'The Constitution', brings: 'Majority voting, a president, a foreign minister.', costs: 'It goes to the peoples, who may say no.', history: true, adoptsMajority: true, group: 'treaty', modest: 'modest' },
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
      { id: 'supervisor', label: 'A common supervisor', brings: 'One watcher for the big banks.', costs: 'National banks answer to Frankfurt.', raise: { bankingUnion: 1 }, noEuro: { costs: 'National banks answer to a European watcher.' } },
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
    momentOn: (f) =>
      // Without one money there is no common central bank (tester round 11: "and its central bank" on a road of national currencies).
      f.political && (f.euro || f.money === 'single')
        ? 'A deficit is revised. The federal budget and its central bank already stand behind every member.'
        : f.political
          ? 'A deficit is revised. The federal budget stands behind every member, but each still borrows in its own currency: markets ask who is next.'
          : 'A deficit is revised. Markets ask who is next.',
    record: 'History lent under conditions: the EFSF, then the ESM.',
    era: 'euro',
    crisis: true,
    cards: [
      { id: 'esm', label: 'Loans with conditions', brings: 'A member that loses its market can still borrow.', costs: 'The loans come with cuts the lenders write.', history: true, raise: { lastResort: 1 } },
      { id: 'eurobonds', label: 'Eurobonds', brings: 'New debt borrowed together, at a safer rate; each member’s old debt still pays its own.', costs: 'Each answers for the others’ debts — in a crisis blamed on some.', raise: { commonDebt: 2 }, noEuro: { label: 'Common bonds' } },
      { id: 'ecb', label: 'The ECB buys the debt', brings: 'No panic can force a member out.', costs: 'The central bank carries governments’ risk.', raise: { lastResort: 2 }, centralBank: true, when: (f) => f.euro },
      { id: 'reinsurance', label: 'Unemployment reinsurance in a crisis', brings: 'The jobless are paid even where the budget is broke.', costs: 'Money flows from the North to the South.', raise: { unemploymentReinsurance: 1 } },
      { id: 'banking', label: 'Banking union', brings: 'Failing banks no longer drag their state down.', costs: 'Every member answers for the others’ banks.', raise: { bankingUnion: 2 } },
    ],
    adviser: ['esm', 'banking'],
  },
  {
    id: 'whatever',
    year: 2012,
    title: 'Whatever it takes?',
    titleOn: (f) => (f.euro || f.money === 'single' ? 'Whatever it takes?' : 'Can every state still borrow?'),
    moment: 'Spreads at records. The currency itself is in question.',
    momentOn: (f) =>
      f.political && (f.euro || f.money === 'single')
        ? 'The slump drags on. The federal government carries its states’ debts.'
        : f.political
          ? 'The slump drags on. The federal budget pays out, but each state’s old debts are its own, in its own currency.'
        : f.euro && f.spreadsHigh === false
          ? 'The slump drags on, but no member has lost its market: what is left to build is chosen in calm.'
          : f.euro
          ? 'Spreads at records. The currency itself is in question.'
          : 'Spreads at records. Some states can no longer borrow.',
    record: 'History tightened the rules, started the banking union, and the ECB promised “whatever it takes”.',
    era: 'euro',
    crisis: true,
    cards: [
      { id: 'rules', label: 'Tighter rules', brings: 'Creditors trust the debtors again.', costs: 'Austerity everywhere at once, in a slump.', history: true, raise: { fiscalRules: 2 } },
      { id: 'banking', label: 'Banking union', brings: 'Supervision and resolution in common.', costs: 'National banks lose their national shield.', history: true, raise: { bankingUnion: 2 } },
      { id: 'backstop', label: 'A conditional backstop', brings: '“Whatever it takes”: the ECB stands behind a state in a programme.', costs: 'Governments may lean on the promise.', history: true, raise: { lastResort: 1 }, centralBank: true, when: (f) => f.euro },
      // No euro, no ECB: the same promise, made by the central banks there are.
      { id: 'backstop-national', label: 'A conditional backstop', brings: 'The central banks stand behind a state in a programme.', costs: 'Governments may lean on the promise.', history: true, raise: { lastResort: 1 }, when: (f) => !f.euro },
      // The central bank's own answer, where the conditional backstop already stands (the 2010 loans):
      // without it, "Whatever it takes?" had no central-bank card on a road that signed the loans (tester round 5).
      { id: 'ecb', label: 'The ECB buys without conditions', brings: 'No panic can force a member out, programme or not.', costs: 'The central bank carries governments’ risk, and governments may lean on it.', raise: { lastResort: 2 }, centralBank: true, when: (f) => f.euro },
      { id: 'deposits', label: 'Common deposit insurance', brings: 'A euro in a bank is safe everywhere.', costs: 'Savers in the North insure banks in the South.', raise: { bankingUnion: 3 }, noEuro: { brings: 'Savings in any member’s bank are safe everywhere.' } },
      // Offered once per crisis: the 2010 table had it (six cards at most on a table, the euro's road included).
      { id: 'reinsurance', label: 'Unemployment reinsurance in a crisis', brings: 'The jobless are paid even where the budget is broke.', costs: 'Money flows from the North to the South.', raise: { unemploymentReinsurance: 1 }, when: (f) => f.signed.debt === undefined },
      // Named as what it adds, a budget: the gauge's "Fiscal union" is Balassa's rung, reached by the sovereignty
      // pooled (rules, banking union), and read "already there" beside a card called "A fiscal union" (tester round 8).
      { id: 'fiscal', label: 'A federal budget', brings: 'A federal budget that pays out in a slump.', costs: 'A tax power in Brussels, asked of the peoples.', raise: { federalBudget: 1 } },
    ],
    adviser: ['reinsurance'],
  },
  {
    id: 'greece-again',
    year: 2015,
    title: 'Greece, again',
    moment: 'Greece refuses the cuts in a referendum. Banks close.',
    momentOn: (f) => (f.greeceStrained === false ? 'Greece’s debt is questioned again, though its economy holds: its creditors ask whether it should stay in the euro.' : 'Greece refuses the cuts in a referendum. Banks close.'),
    // Only where Greece is in the euro: kept out in 2001, never admitted, or already gone, there is no Grexit to decide.
    when: (f) => f.inEuro.includes('gr'),
    skippedOn: (f) => (f.euro && isIn(f, 'gr') && !f.inEuro.includes('gr') ? 'Greece is outside the currency: there is no Grexit to decide.' : null),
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
    moment: 'British support for the union is low. London promises a referendum.',
    record: 'History: Britain voted to leave, by 52 to 48.',
    era: 'euro',
    crisis: false,
    ukStrained: true,
    when: (f) => isIn(f, 'uk'),
    // Played only where British support has collapsed: elsewhere, there is no referendum to call.
    skippedOn: (f) => (isIn(f, 'uk') ? 'British support holds: London calls no referendum on leaving.' : null),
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
      { id: 'sure', label: 'Loans for jobs (SURE)', brings: 'Workers stay on the payroll everywhere.', costs: 'The loans still add to each member’s debt.', history: true, raise: { unemploymentReinsurance: 1 } },
      { id: 'ngeu', label: 'A recovery fund (NextGenerationEU)', brings: 'Common borrowing, spent where the damage is worst.', costs: 'The first common debt: a precedent the North fears.', history: true, raise: { commonDebt: 1 } },
      { id: 'eurobonds', label: 'Permanent common debt', brings: 'A safe European bond for good.', costs: 'Each answers for the others’ debts, for good.', raise: { commonDebt: 2 } },
      { id: 'budget', label: 'A federal budget', brings: 'Money flows to the next slump on its own.', costs: 'A tax power in Brussels, asked of the peoples.', raise: { federalBudget: 1 } },
      // The crisis's own answer where loans for jobs already stand: make them automatic (QUESTIONS #58).
      { id: 'reinsurance', label: 'Permanent unemployment reinsurance', brings: 'This slump and the next are cushioned automatically.', costs: 'A standing transfer from North to South.', raise: { unemploymentReinsurance: 2 }, deepens: DEEPER_REINSURANCE },
    ],
    adviser: ['sure', 'ngeu'],
  },
  {
    id: 'energy',
    year: 2022,
    title: 'Energy and war',
    moment: 'Gas prices multiply. The ECB must raise rates.',
    momentOn: (f) => (f.euro ? 'Gas prices multiply. The ECB must raise rates.' : 'Gas prices multiply. Central banks must raise rates.'),
    record: 'History gave the ECB a spread shield (TPI) and set a minimum-wage framework.',
    era: 'future',
    crisis: true,
    cards: [
      { id: 'tpi', label: 'A spread shield', brings: 'Rates can rise without one member’s spread exploding.', costs: 'Another promise that the central bank stands behind states.', history: true, raise: { lastResort: 2 }, centralBank: true, noEuro: { label: 'A common bond backstop', costs: 'Another promise that the central banks stand behind their states.' } },
      { id: 'wage', label: 'Minimum-wage rules', brings: 'Low wages rise with prices everywhere.', costs: 'Wages can no longer fall where a member must catch up.', history: true, raise: { wageFloor: 1 } },
      { id: 'reinsurance', label: 'Permanent unemployment reinsurance', brings: 'The next slump is cushioned automatically.', costs: 'A standing transfer from North to South.', raise: { unemploymentReinsurance: 2 }, deepens: DEEPER_REINSURANCE },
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

export const STOPS: readonly EuropeStop[] = [...FOUNDING_STOPS, ...LATER_STOPS]

/** The cards that have a modest version (`ReformCard.modest`). */
const EUROPE_CARDS_MODEST = new Set(STOPS.flatMap((stop) => stop.cards.filter((c) => c.modest !== undefined).map((c) => c.id)))

/** Every country of the model in the union: the record's 2005 (Twenty-five). */
const POLITY_COUNT = 14

/** Whether a card's premise holds on this road. */
export const premiseHolds = (card: ReformCard, facts: StoryFacts): boolean => card.when?.(facts) ?? true

/** The cards on the table at a stop on this road: those whose premise holds. */
export function cardsOn(view: StopView): readonly ReformCard[] {
  return cardsOf(view.stop)
    .filter((card) => premiseHolds(card, view.facts))
    .map((card) => (card.noEuro === undefined || view.facts.euro ? card : { ...card, ...card.noEuro }))
    .map((card) => (card.deepens !== undefined && deepensWhatStands(card, view.standing) ? { ...card, ...card.deepens } : card))
}

/** A lower level of what the card raises is in force already: the card adds the rest. */
function deepensWhatStands(card: ReformCard, standing: Architecture): boolean {
  const held = inForce(standing)
  return Object.entries(card.raise ?? {}).some(([lever, level]) => held[lever as Lever] > 0 && held[lever as Lever] < (level ?? 0))
}

/** The stop's title on this road. */
export function titleOf(view: StopView): string {
  return view.stop.titleOn?.(view.facts) ?? view.stop.title
}

/**
 * The moment as this road lives it, opened by what happened since the last
 * stop that the player did not decide: a country that voted itself out. An
 * exit is an event the player sees, not a name that drops from the lists.
 */
export function momentOf(view: StopView): string {
  const moment = view.stop.id === 'brexit' ? brexitMoment(view) : (view.stop.momentOn?.(view.facts) ?? view.stop.moment)
  const news = exitNews(view.facts)
  return news === null ? moment : `${news} ${moment}`
}

/**
 * The 2016 stop on the road built: "British support has collapsed" read after "+4 … most in Britain" (tester round
 * 10). It says the figure, and the model's rule for a vote on leaving, so the result can be looked for (QUESTIONS #74).
 */
export function brexitMoment(view: StopView): string {
  const uk = Math.round(view.state.support.uk ?? 0)
  const low = uk < SUPPORT.exitTrigger
  return `British support for the union stands at ${uk}${low ? ', under' : ', close to'} the line of ${SUPPORT.exitTrigger}. London promises a referendum. In the model a people votes on leaving once its support has stayed under ${SUPPORT.exitTrigger} for ${EXIT_LOW_YEARS} years; the years ahead show the vote in its year.`
}

/** "In 1987, Britain voted to leave the union." for exits since the last stop, or null. */
export function exitNews(facts: StoryFacts): string | null {
  const since = facts.lastStop
  const fresh = facts.departed.filter((d) => since === null || d.year >= since)
  if (fresh.length === 0) return null
  const years = [...new Set(fresh.map((d) => d.year))].sort((a, b) => a - b)
  const names = listed(fresh.map((d) => d.polity))
  return `In ${years.join(' and ')}, ${names} voted to leave the union.`
}

/** The cards on the table at a stop: its own, then the two that are always there. */
export function cardsOf(stop: EuropeStop): readonly ReformCard[] {
  if (stop.year < 1991) {
    // Where a card already proposes a government above the nations, no second one.
    const union = stop.cards.some((c) => c.found?.political === true) ? [] : [UNION_FOUNDING]
    return [...stop.cards, ...union, NOTHING]
  }
  return [...stop.cards, UNION, NOTHING]
}

/** Whether a card would change anything on what stands. */
export function cardAvailable(card: ReformCard, standing: Architecture, founding: FoundingStanding | null = null, state: PolityState | null = null): boolean {
  // A social chapter is signed once.
  if (card.social !== undefined) return state?.social === undefined
  if (card.found !== undefined && founding !== null) {
    const after = applyMove(founding, card.found)
    return after.political !== founding.political || card.found.adoptsMajority === true || JSON.stringify(after.policy) !== JSON.stringify(founding.policy)
  }
  if (card.raise !== undefined) {
    // What is in force, not only what was signed: a political union already
    // brings the federal budget, the common debt and the lender of last resort.
    const held = inForce(standing)
    return Object.entries(card.raise).some(([lever, level]) => held[lever as Lever] < (level ?? 0))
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
  /** Preview only: the vote passes whatever its draw (`Proposal.forced`). */
  readonly forced?: boolean
}

export interface EuropeRun {
  readonly seed: string
  readonly decisions: readonly EuropeDecision[]
  /** Where the run starts: the Schuman Declaration, or Maastricht (the default). */
  readonly start?: 1950 | 1991
}

export const startOf = (run: EuropeRun): 1950 | 1991 => run.start ?? 1991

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
  /** Before 1991: the founding proposals, and for each decision the index of its own. */
  readonly founding: FoundingProposal[]
  readonly foundingOf: number[]
  readonly admitAt: Partial<Record<PolityId, number>>
} {
  const proposals: Proposal[] = []
  const refusedEuro: HistoryMemberId[] = []
  const refusedEntry: PolityId[] = []
  const departures: Array<{ member: HistoryMemberId; year: number }> = []
  const proposalOf: number[] = []
  const founding: FoundingProposal[] = []
  const foundingOf: number[] = []
  const admitAt: Partial<Record<PolityId, number>> = {}
  for (const decision of decisions) {
    const stop = stopById(decision.stop)
    if (stop === undefined) {
      proposalOf.push(-1)
      foundingOf.push(-1)
      continue
    }
    const cards = picked(stop, decision.cards)
    if (stop.year < 1991) {
      proposalOf.push(-1)
      for (const card of cards) {
        refusedEntry.push(...(card.refuseEntry ?? []))
        Object.assign(admitAt, card.admitAt ?? {})
      }
      const moving = cards.filter((c) => c.found !== undefined)
      if (moving.length === 0) {
        foundingOf.push(-1)
        continue
      }
      const move = moving.reduce<FoundingMove>((acc, c) => ({ ...acc, ...c.found }), {})
      const stages = moving.filter((c) => c.effective !== undefined).map((c) => ({ effective: c.effective!, move: c.found! }))
      foundingOf.push(founding.length)
      founding.push({
        year: stop.year,
        move,
        parts: moving.map((c) => ({ id: c.id, move: c.found! })),
        ...(stop.effective === undefined ? {} : { effective: stop.effective }),
        ...(stages.length === 0 ? {} : { stages }),
        ...(cards.some((c) => c.parliamentary === true) ? { parliamentary: true } : {}),
        onRefusal: decision.onRefusal ?? 'abandon',
        ...(decision.forced === true ? { forced: true } : {}),
      })
      continue
    }
    foundingOf.push(-1)
    for (const card of cards) {
      refusedEuro.push(...(card.refuseEuro ?? []))
      refusedEntry.push(...(card.refuseEntry ?? []))
      if (card.depart !== undefined) departures.push({ member: card.depart, year: stop.year })
    }
    const moves = cards.some((c) => c.raise !== undefined || c.cap !== undefined || c.adoptsMajority === true || c.social !== undefined)
    const social = cards.find((c) => c.social !== undefined)?.social
    if (!moves) {
      proposalOf.push(-1)
      continue
    }
    proposalOf.push(proposals.length)
    proposals.push({
      year: stop.year,
      architecture: BEFORE_MAASTRICHT,
      move: (standing) => applyCards(standing, cards),
      parts: partsOfCards(cards),
      ...(stop.effective === undefined ? {} : { effective: stop.effective }),
      ...(cards.some((c) => c.adoptsMajority === true) ? { adoptsMajority: true } : {}),
      ...(cards.some((c) => c.parliamentary === true) ? { parliamentary: true } : {}),
      ...(cards.some((c) => c.modest !== undefined) ? { modestRoute: true } : {}),
      optOuts: cards.flatMap((c) => c.optOuts ?? []),
      ...(social === undefined ? {} : { social }),
      onRefusal: decision.onRefusal ?? 'abandon',
      ...(decision.forced === true ? { forced: true } : {}),
    })
  }
  return { proposals, refusedEuro, refusedEntry, departures, proposalOf, founding, foundingOf, admitAt }
}

/** A run played: from 1991 the road, and before it the founding decades if the run began there. */
export type EuropeResult = RoadResult & { readonly founding: FoundingRoad | null }

/**
 * The peoples as the founding decades leave them for Maastricht. A currency
 * that floated outside the band (the pound, the drachma, the peseta) is not
 * a right to stay out of a single currency: only an opt-out from one already
 * signed carries on. Before this, Greece entered the euro with Britain's
 * opt-out and left it in a third of history's seeds (QUESTIONS #51).
 */
function handedOn(early: FoundingRoad): PolityState {
  if (early.standing.policy.money === 'single') return early.final
  return { ...early.final, optOuts: early.final.optOuts.filter((o) => o.lever !== 'nationalCurrency') }
}

/**
 * History's founding road on a seed: history's cards at every stop to 1990,
 * through this seed's votes, as `historyRun` plays them. Built from the
 * cards rather than by opening each stop (which would play this road inside
 * itself); the one premise that reads the road before 1991, free capital
 * with or without a money, is history's: no money yet.
 */
function historyFoundingRoad(seed: string): FoundingRoad {
  const hit = HISTORY_FOUNDING_ROADS.get(seed)
  if (hit !== undefined) return hit
  const decisions = FOUNDING_STOPS.map((stop) => {
    const d = historyDecision(stop)
    return { ...d, cards: d.cards.filter((id) => id !== 'capital-one') }
  })
  const { founding, refusedEntry, admitAt } = proposalsOf(decisions)
  const road = playFounding(founding, seed, { lastYear: 1990, refusedEntry, admitAt })
  if (HISTORY_FOUNDING_ROADS.size > 200) HISTORY_FOUNDING_ROADS.delete(HISTORY_FOUNDING_ROADS.keys().next().value!)
  HISTORY_FOUNDING_ROADS.set(seed, road)
  return road
}
const HISTORY_FOUNDING_ROADS = new Map<string, FoundingRoad>()

/**
 * The economies the founding decades hand to 1999 (QUESTIONS #71): each
 * member's structural unemployment, output gap, inflation, lost
 * competitiveness and its central bank's credibility, as departures from
 * history's founding road on the same seed, the yardstick the score already
 * uses ("history's choices on this run's votes"). The euro years start from
 * the record's 1999, and history's cards hand over nothing. They used to
 * start there whatever the decades had done ("not their jobless rates",
 * tester round 9). Britain is outside the euro model and is not carried; the
 * founding model has no budgets, so no debt is carried either.
 */
function inheritedFrom(early: FoundingRoad, seed: string): HistoryChoices['inherited'] {
  const handed = handoverOf(early.choices, historyFoundingRoad(seed).choices)
  const out: Partial<Record<HistoryMemberId, Inheritance>> = {}
  for (const [id, d] of Object.entries(handed) as Array<[FoundingId, FoundingEndState]>) {
    if (id === 'uk') continue
    out[id] = { natural: d.structural, gap: d.gap, inflation: d.inflation, competitiveness: d.priceGap, credibility: d.credibility }
  }
  return Object.keys(out).length === 0 ? undefined : out
}

/** Plays a run's decisions to `lastYear`, from 1950 or from Maastricht. */
export function playEurope(run: EuropeRun, lastYear: number = LAST_YEAR, opening = false): EuropeResult {
  const { proposals, refusedEuro, refusedEntry, departures, founding, admitAt } = proposalsOf(run.decisions)
  if (startOf(run) === 1991) {
    return { ...playRoad(proposals, run.seed, { start: 1991, lastYear, refusedEuro, refusedEntry, departures, opening }), founding: null }
  }
  // `opening` opens the year after `lastYear` on whichever road plays it.
  const early = playFounding(founding, run.seed, { lastYear: Math.min(lastYear, 1990), refusedEntry, admitAt, opening: opening && lastYear < 1990 })
  const road = playRoad(lastYear < 1991 ? [] : proposals, run.seed, {
    start: 1991,
    lastYear: Math.max(lastYear, 1990),
    refusedEuro,
    refusedEntry: [...new Set([...refusedEntry, ...early.refusedEntry])],
    departures,
    initialState: handedOn(early),
    startArchitecture: early.architecture,
    inherited: inheritedFrom(early, run.seed),
    opening: opening && lastYear >= 1990,
  })
  return { ...road, founding: early }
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
  readonly road: EuropeResult
  /** Before 1991: the founding union as it stands. */
  readonly founding: FoundingStanding | null
  /** What the earlier choices leave standing, for the story's premises. */
  readonly facts: StoryFacts
}

function greeceOf(road: EuropeResult): { greeceStrained?: boolean; spreadsHigh?: boolean } {
  const last = road.outcome.years.at(-1)
  const gr = last?.members.find((m) => m.id === 'gr' && m.inArea)
  const inside = (last?.members ?? []).filter((m) => m.inArea && m.id !== 'rest')
  return {
    ...(gr === undefined ? {} : { greeceStrained: gr.spread >= 500 || gr.unemployment >= 15 }),
    ...(inside.length === 0 || last === undefined || last.year < 1999 ? {} : { spreadsHigh: inside.some((m) => m.spread >= 400) }),
  }
}

function factsOf(run: EuropeRun, road: EuropeResult, state: PolityState, standing: Architecture): StoryFacts {
  const founding = road.founding?.standing ?? (startOf(run) === 1991 ? HISTORY_1990 : null)
  const signed: Record<string, readonly string[]> = {}
  for (const d of run.decisions) signed[d.stop] = d.cards
  const last = run.decisions.at(-1)
  return {
    members: state.members,
    money: founding?.policy.money ?? 'float',
    political: (founding?.political ?? false) || standing.politicalUnion > 0,
    euro: standing.nationalCurrency === 0 || founding?.policy.money === 'single',
    inEuro: road.outcome.years.at(-1)?.members.filter((m) => m.inArea).map((m) => m.id) ?? [],
    signed,
    majority: state.qualifiedMajority,
    // An exit is voted at the end of a year and takes effect on 1 January: `exitVoted` holds the new year.
    departed: state.left.map((polity) => ({ polity, year: (state.exitVoted[polity] ?? state.year) - 1 })),
    lastStop: last === undefined ? null : (stopById(last.stop)?.year ?? null),
    ...(founding?.policy.capitalFree === false ? { capitalFree: false } : {}),
    ...greeceOf(road),
  }
}

/**
 * The stop as it opens: the road through the year before, then the stop's
 * year opened (its entries made, the second votes due that year held), so
 * the odds the cards show are the odds the vote is drawn on (QUESTIONS #59:
 * Spain and Portugal join in 1986 before the Single Act is voted).
 */
function viewAt(run: EuropeRun, stop: EuropeStop): StopView {
  const road = playEurope(run, stop.year - 1, true)
  const standing = standingOf(road)
  if (stop.year < 1991) {
    // The union on 1 January: the founding road's state, before the year is lived.
    const state = { ...(road.founding?.final ?? road.final), year: stop.year }
    return { stop, state, standing, window: NO_CRISIS, road, founding: road.founding?.standing ?? null, facts: factsOf(run, road, state, standing) }
  }
  const window =
    stop.year < 1999
      ? crisisWindow(null, stop.year)
      : crisisWindow(runHistory(road.choices, HISTORICAL_SHOCKS, stop.year), stop.year)
  return { stop, state: road.final, standing, window, road, founding: null, facts: factsOf(run, road, road.final, standing) }
}

/** Whether a stop is played on this road. */
function shown(view: StopView): boolean {
  if (view.stop.when !== undefined && !view.stop.when(view.facts)) return false
  if (view.stop.requiresEuro === true && view.standing.nationalCurrency === 1) return false
  if (view.stop.ukStrained === true) {
    const uk = view.state.support.uk
    if (uk === undefined || uk >= SUPPORT.exitTrigger + 8) return false
  }
  return true
}

/**
 * What the years between two decisions lived in place of the stops this road
 * skipped (`EuropeStop.skippedOn`), in order: the years' screen says these,
 * never a skipped stop's own moment, which is history's (QUESTIONS #58).
 * Every stop between the last decision and the next stop was skipped.
 */
export function quietYears(run: EuropeRun, from: number, to: number): ReadonlyArray<{ readonly year: number; readonly title: string; readonly line: string }> {
  const decided = new Set(run.decisions.map((d) => d.stop))
  const out: Array<{ year: number; title: string; line: string }> = []
  for (const stop of STOPS) {
    if (stop.year <= from || stop.year > to || stop.year < startOf(run) || decided.has(stop.id) || stop.skippedOn === undefined) continue
    const view = viewAt(run, stop)
    if (shown(view)) continue
    const line = stop.skippedOn(view.facts)
    if (line !== null) out.push({ year: stop.year, title: stop.title, line })
  }
  return out
}

/** The next stop to decide, or null when every stop up to 2024 is behind. */
export function nextStop(run: EuropeRun): StopView | null {
  const decided = new Set(run.decisions.map((d) => d.stop))
  const lastDecided = Math.max(-1, ...run.decisions.map((d) => STOPS.findIndex((s) => s.id === d.stop)))
  for (let index = lastDecided + 1; index < STOPS.length; index += 1) {
    const stop = STOPS[index]!
    if (decided.has(stop.id) || stop.year < startOf(run)) continue
    const view = viewAt(run, stop)
    if (shown(view)) return view
  }
  return null
}

export interface Preview {
  readonly to: Architecture
  /** Before 1991: the founding union the selection would leave. */
  readonly foundingTo?: FoundingStanding
  readonly treaty: boolean
  readonly odds: readonly CountryOdds[]
  /** Chance that every country says yes. */
  readonly passes: number
  /** The selection asks a refused measure that has not reopened: it cannot be put this year (QUESTIONS #59). */
  readonly gate: Gate | null
  /** The cards that gate holds back. */
  readonly held: readonly string[]
}

/**
 * The chance a vote passes, by the rule `voteOn` counts it with: every yes
 * for a treaty or under unanimity; under majority voting, a law passes when
 * the governments for it (known in advance) weigh 65 % of the votes. This
 * used to read 1 for any law under majority voting, which then failed.
 */
export function chanceOfPassing(state: PolityState, odds: readonly CountryOdds[], treaty: boolean): number {
  if (treaty || !state.qualifiedMajority) return odds.reduce((p, o) => p * o.odds, 1)
  const weight = (list: readonly CountryOdds[]) => list.reduce((sum, o) => sum + (POLITIES.find((p) => p.id === o.polity)?.population ?? 0), 0)
  return weight(odds.filter((o) => o.odds === 1)) >= QUALIFIED_SHARE * weight(odds) - 1e-9 ? 1 : 0
}

/**
 * The chance the selection passes with one more card in it: what pressing
 * that card would do to the package's odds. Every government weighs each
 * card as well as the package, so a card a government refuses alone it
 * refuses inside a treaty too (QUESTIONS #55, #59).
 */
export function oddsWith(view: StopView, selected: readonly string[], id: string): number {
  // Pressing a card of a "Pick one" replaces its rival, as the key does: the odds are of the package it would make
  // (tester round 6: once one was picked, every card showed the odds of a package with both).
  const ids = selected.includes(id) ? selected : toggleCard(view.stop, selected.filter((s) => s !== 'nothing'), id)
  return previewOf(view, ids).passes
}

/** A card's part of a package: what it moves, on its own. */
export function partsOfCards(cards: readonly ReformCard[]): ProposalPart[] {
  return cards
    .filter((c) => c.raise !== undefined || c.cap !== undefined || c.adoptsMajority === true || c.social !== undefined)
    .map((c) => ({
      id: c.id,
      move: (standing: Architecture) => applyCards(standing, [c]),
      ...(c.adoptsMajority === true ? { adoptsMajority: true } : {}),
      ...(c.social === undefined ? {} : { social: c.social }),
      ...(c.centralBank === true ? { decree: true } : {}),
    }))
}

/** What a selection would ask of each country, before it is put. */
export function previewOf(given: StopView, ids: readonly string[]): Preview {
  const all = picked(given.stop, ids)
  // A country the package keeps out does not vote on it (tester round 8: "Hold back Spain and Portugal" beside odds
  // that still counted them; QUESTIONS #69).
  const out = new Set(all.flatMap((c) => c.refuseEntry ?? []))
  const view: StopView = out.size === 0 ? given : { ...given, state: { ...given.state, members: given.state.members.filter((id) => !out.has(id)) } }
  const parliamentary = all.some((c) => c.parliamentary === true)
  const advance = all.flatMap((c) => c.optOuts ?? [])
  if (view.founding !== null) {
    const founding = view.founding
    const moving = all.filter((c) => c.found !== undefined)
    const allowed = openFoundingParts(view.state, moving.map((c) => ({ id: c.id, move: c.found! })), founding, parliamentary, advance)
    const held = allowed.held.map((p) => p.id ?? '')
    const gate = allowed.gate
    if (allowed.parts.length === 0) return { to: view.standing, treaty: false, odds: [], passes: moving.length === 0 ? 1 : 0, gate, held }
    const move = allowed.parts.reduce<FoundingMove>((acc, p) => ({ ...acc, ...p.move }), {})
    const after = applyMove(founding, move)
    const to: Architecture = { ...view.standing, nationalCurrency: after.policy.money === 'single' ? 0 : view.standing.nationalCurrency, politicalUnion: after.political ? 1 : view.standing.politicalUnion }
    const kind = foundingKind(founding, move)
    const odds = oddsFor(
      view.state,
      view.state.members.map((id) => {
        const all = foundingCosts(view.state, id, founding, move)
        return {
          polity: id,
          cost: all.total,
          money: all.money,
          parts: allowed.parts.map((p) => {
            const own = foundingCosts(view.state, id, founding, p.move)
            return { cost: own.total, money: own.money, question: foundingQuestion(founding, p.move) }
          }),
        }
      }),
      { ...kind, parliamentary },
    )
    // The same rule the vote counts with: under majority voting a law passes over a government's no.
    // The product of the odds read "<5 %" on laws a federal Europe then passed (QUESTIONS #58).
    return { to, foundingTo: after, treaty: kind.treaty, odds, passes: chanceOfPassing(view.state, odds, kind.treaty), gate, held }
  }
  // The central bank decides its own cards, with no vote, where one money stands (QUESTIONS #76): the vote is read
  // on the rest, from what the decision leaves.
  const decree = view.standing.nationalCurrency === 0 ? all.filter((c) => c.centralBank === true) : []
  const base = applyCards(view.standing, decree)
  const voted = all.filter((c) => !decree.includes(c))
  const allowed = openParts(view.state, partsOfCards(voted), base, { parliamentary, window: view.window, advance })
  const held = allowed.held.map((p) => p.id ?? '')
  const gate = allowed.gate
  const cards = voted.filter((c) => !held.includes(c.id))
  const to = applyCards(base, cards)
  const adoptsMajority = cards.some((c) => c.adoptsMajority === true)
  const state: PolityState = {
    ...view.state,
    optOuts: [
      ...view.state.optOuts,
      ...advance.flatMap((id) => optOutLevers(base, to).map((lever) => ({ polity: id, lever }))),
    ],
  }
  const social = cards.find((c) => c.social !== undefined)?.social ?? null
  const unchanged = LEVERS.every((lever) => to[lever] === base[lever]) && !adoptsMajority && social === null
  if (unchanged) return { to, treaty: false, odds: [], passes: held.length > 0 ? 0 : 1, gate, held }
  const odds = ratificationOdds(state, base, to, view.window, adoptsMajority, allowed.parts, parliamentary, social)
  const treaty = isTreaty(base, to, adoptsMajority)
  return { to, treaty, odds, passes: chanceOfPassing(state, odds, treaty), gate, held }
}

/**
 * Whether a card may be put with the selection this year: a measure refused
 * less than five years ago comes back only if something changed (QUESTIONS
 * #59). The gate says what held it, and what would open it.
 */
export function cardGate(view: StopView, selected: readonly string[], id: string): Gate | null {
  const ids = selected.includes(id) ? selected : [...selected.filter((s) => s !== 'nothing'), id]
  const preview = previewOf(view, ids)
  return preview.held.includes(id) ? preview.gate : null
}

/** The vote at a stop just decided, if anything was put to it. */
export function voteAt(run: EuropeRun, stopId: string): { readonly step: RoadStep; readonly road: RoadResult; readonly depth: number } | null {
  const stop = stopById(stopId)
  if (stop === undefined) return null
  const index = run.decisions.findIndex((d) => d.stop === stopId)
  const { proposalOf, foundingOf } = proposalsOf(run.decisions)
  if (stop.year < 1991) {
    const own = foundingOf[index] ?? -1
    if (own === -1) return null
    const road = playEurope(run, stop.year)
    const step = road.founding?.steps.find((s) => s.index === own && s.attempt === 0)
    if (step === undefined) return null
    const asArchitecture = (f: FoundingStanding): Architecture => ({
      ...BEFORE_MAASTRICHT,
      nationalCurrency: f.policy.money === 'single' ? 0 : 1,
      politicalUnion: f.political ? 1 : 0,
    })
    return {
      step: { index: step.index, year: step.year, attempt: step.attempt, before: step.before, from: asArchitecture(step.from), to: asArchitecture(step.to), window: NO_CRISIS, result: step.result, granted: step.granted, passed: step.passed, after: step.after, ...(step.parts === undefined ? {} : { parts: step.parts }), ...(step.barred === undefined ? {} : { barred: step.barred, barredParts: step.barredParts ?? [] }), ...(step.revote === undefined ? {} : { revote: step.revote }), ...(step.laws === undefined ? {} : { laws: step.laws }) },
      road,
      depth: foundingDepth(step.from.policy),
    }
  }
  const proposal = proposalOf[index] ?? -1
  if (proposal === -1) return null
  const road = playEurope(run, stop.year)
  const step = road.steps.find((s) => s.index === proposal && s.attempt === 0)
  return step === undefined ? null : { step, road, depth: 1 }
}

/**
 * The second vote a no allows next year, if any (QUESTIONS #59): a smaller
 * package (the card that cost the countries saying no the most is dropped),
 * or the same treaty through the parliaments where every no was a referendum
 * a government chose to hold (Lisbon). Null when nothing would change.
 */
export function revoteOffer(step: RoadStep): { readonly dropped: string | null; readonly parliamentary: boolean } | null {
  if (step.passed || step.result.votes.length === 0) return null
  const count = step.result.votes[0]?.partCosts.length ?? 1
  const all = step.parts !== undefined && step.parts.length === count ? step.parts : Array.from({ length: count }, (_, i) => `part-${i}`)
  // The laws that stood in the Council are not voted again: only the treaty's own parts (QUESTIONS #69).
  const keep = all.map((_, i) => i).filter((i) => !(step.laws ?? []).includes(all[i]!))
  const ids = keep.map((i) => all[i]!)
  const parts = ids.map((id) => ({ id, move: (standing: Architecture) => standing }))
  const modest = step.parts?.some((id) => EUROPE_CARDS_MODEST.has(id)) === true
  const concession = concessionOf(parts, keep.length === all.length ? step.result : restrictParts(step.result, keep), modest, false)
  if (concession === null) return null
  // Nothing left to put once the refused part is dropped: no second vote.
  if (concession.drop !== null && ids.length <= 1) return null
  return { dropped: concession.drop === null ? null : (ids[concession.drop] ?? null), parliamentary: concession.parliamentary }
}

/**
 * What would reopen a refused measure before its time, for the screen: the
 * year it reopens anyway, whether an opt-out could, and the support each
 * country that said no would need (`SUPPORT.reopening` over its support the
 * day of the vote).
 */
export function reopeningOf(step: RoadStep): {
  readonly opens: number
  readonly optOut: boolean
  readonly needs: ReadonlyArray<{ readonly polity: PolityId; readonly support: number }>
} {
  const refusers = step.result.blockers.filter((id) => step.before.members.includes(id))
  return {
    opens: step.year + SUPPORT.cooldown,
    optOut: refusers.length > 0 && refusers.every((id) => (step.year < 1991 ? canOptOut : canStayOut)(step.before, id)),
    needs: refusers.map((id) => ({ polity: id, support: (step.before.support[id] ?? 0) + SUPPORT.reopening })),
  }
}

/**
 * The ways out of a no (part 3): an opt-out only where every blocker is
 * small enough; a second vote only where something changes (QUESTIONS #59).
 */
export function remedies(step: RoadStep): readonly OnRefusal[] {
  const optOut = step.result.blockers.length > 0 && step.result.blockers.every((id) => (step.year < 1991 ? canOptOut : canStayOut)(step.before, id))
  const revote = revoteOffer(step) !== null
  return ['abandon', ...(revote ? (['revote'] as const) : []), ...(optOut ? (['optOut'] as const) : [])]
}

/** History's card at each stop (on a road, those whose premise holds), and how history answered a no. */
export function historyDecision(stop: EuropeStop, facts: StoryFacts | null = null): EuropeDecision {
  const cards = stop.cards.filter((c) => c.history === true && (facts === null || premiseHolds(c, facts))).map((c) => c.id)
  return { stop: stop.id, cards: cards.length === 0 ? ['nothing'] : cards, onRefusal: stop.historyRefusal ?? (stop.id === 'maastricht' ? 'optOut' : 'revote') }
}

/** Easy's adviser at each stop, answering a no with a second vote or an opt-out. */
export function adviserDecision(view: StopView): EuropeDecision {
  const available = cardsOn(view).filter((c) => cardAvailable(c, view.standing, view.founding, view.state)).map((c) => c.id)
  const wanted = view.stop.adviser.filter((id) => available.includes(id))
  // A measure refused and not yet reopened is not advised (QUESTIONS #59).
  const held = previewOf(view, wanted).held
  const cards = wanted.filter((id) => !held.includes(id))
  return { stop: view.stop.id, cards: cards.length === 0 ? ['nothing'] : cards, onRefusal: 'optOut' }
}

/** Plays a whole road by a rule, one stop at a time (for tests and the roads). */
export function playBy(seed: string, decide: (view: StopView) => EuropeDecision, start: 1950 | 1991 = 1991): EuropeRun {
  let run: EuropeRun = start === 1991 ? { seed, decisions: [] } : { seed, decisions: [], start }
  for (let guard = 0; guard < STOPS.length; guard += 1) {
    const view = nextStop(run)
    if (view === null) break
    run = { ...run, decisions: [...run.decisions, decide(view)] }
  }
  return run
}

/** A stop whose being played, or history's cards at it, depend on the road (`shown`, `premiseHolds`). */
const readsRoad = (stop: EuropeStop): boolean =>
  stop.when !== undefined || stop.requiresEuro === true || stop.ukStrained === true || stop.cards.some((c) => c.history === true && c.when !== undefined)

/**
 * The run's decisions, then history's at every stop after (QUESTIONS #67):
 * the one continuation every figure about a choice is read on, so that a
 * card's key, the line after its vote and its row on the final screen are
 * one arithmetic. The same as calling `nextStop` and `historyDecision` stop
 * by stop (`playBy`), but a stop that reads nothing of the road is decided
 * without opening it: a road is replayed only where the story needs its
 * facts, about half the stops.
 */
export function continueWithHistory(run: EuropeRun): EuropeRun {
  const key = `${run.seed}|${startOf(run)}|${JSON.stringify(run.decisions)}`
  const hit = CONTINUED.get(key)
  if (hit !== undefined) return hit
  const decided = new Set(run.decisions.map((d) => d.stop))
  const lastDecided = Math.max(-1, ...run.decisions.map((d) => STOPS.findIndex((s) => s.id === d.stop)))
  let out: EuropeRun = run
  for (let index = lastDecided + 1; index < STOPS.length; index += 1) {
    const stop = STOPS[index]!
    if (decided.has(stop.id) || stop.year < startOf(run)) continue
    if (!readsRoad(stop)) {
      out = { ...out, decisions: [...out.decisions, historyDecision(stop)] }
      continue
    }
    const view = viewAt(out, stop)
    if (!shown(view)) continue
    out = { ...out, decisions: [...out.decisions, historyDecision(stop, view.facts)] }
  }
  if (CONTINUED.size > 300) CONTINUED.delete(CONTINUED.keys().next().value!)
  CONTINUED.set(key, out)
  return out
}
const CONTINUED = new Map<string, EuropeRun>()

/** History's road on a seed: the comparison every run is held against. */
export function historyRun(seed: string, start: 1950 | 1991 = 1991): EuropeRun {
  return playBy(seed, (view) => historyDecision(view.stop, view.facts), start)
}

/**
 * What happened, as every screen's "history" reads it: the model run on the
 * reforms actually made, at their actual dates (`HISTORICAL_CHOICES` from
 * 1999, `HISTORICAL_FOUNDING` from 1950), the same for every seed. It used to
 * be history's cards replayed through this seed's votes, which from 1950
 * built the euro on 11 seeds of 40: "history" then printed Germany at 12 %
 * jobless in 2018 and Spain at 1 % (tester round 5, QUESTIONS #63). The score
 * a run is held against is still the replay (`historyRun`): same seed, same
 * luck at the polls.
 */
export function historyRecord(start: 1950 | 1991 = 1991): { readonly outcome: HistoryOutcome; readonly founding: FoundingOutcome | null } {
  const key = start
  const hit = RECORD.get(key)
  if (hit !== undefined) return hit
  const value = { outcome: runHistory(HISTORICAL_CHOICES), founding: start === 1950 ? runFounding(HISTORICAL_FOUNDING) : null }
  RECORD.set(key, value)
  return value
}
const RECORD = new Map<number, { readonly outcome: HistoryOutcome; readonly founding: FoundingOutcome | null }>()

/**
 * Europe after the last stop. The arrival promises it ("your Europe will live
 * on to 2040, crises included", CAMPAGNE-EUROPE part 3) and the plan's last
 * row is "2025–40: shocks nobody saw, on what the player built". The economy
 * runs on, on what stands at the end of the road, through the seed's future
 * (`future.ts`: none to five episodes — a shared recession, a slump in one
 * member, an energy shock, a property bust, a deficit revealed), and what
 * those years cost is added to the score on the same prices. Without it a
 * reform signed in 2020, 2022 or 2024 took effect after the score stopped
 * counting, and signing nothing was the best answer at every late stop
 * (tester round 5, QUESTIONS #63).
 */
export function futureOf(result: RoadResult, seed: string): FutureReading {
  const key = `${seed}|${JSON.stringify(result.choices)}`
  const hit = FUTURES.get(key)
  if (hit !== undefined) return hit
  const reading = readFuture(result.choices, seed)
  if (FUTURES.size > 600) FUTURES.delete(FUTURES.keys().next().value!)
  FUTURES.set(key, reading)
  return reading
}
const FUTURES = new Map<string, FutureReading>()

/** A played road's score, lower is better: 1950 (or 1991) to 2024, and the future to 2040. */
export function scoreOfResult(result: EuropeResult, seed: string): number {
  return roadVerdict(result) + (result.founding?.verdict ?? 0) + futureOf(result, seed).cost
}

/** The run's score, lower is better (`roadVerdict`, the founding decades, the years after 2024). */
export function scoreOfRun(run: EuropeRun): number {
  return scoreOfResult(playEurope(run), run.seed)
}

/** Where a run's score comes from, each part on the score's scale (lower is better). */
export interface ScoreParts {
  /** Output lost below potential. */
  readonly output: number
  /** Half the unemployment above each country's structural rate. */
  readonly jobs: number
  /** Half the inflation above target. */
  readonly prices: number
  /** Less what integration and the currency add in trade (and in new members). */
  readonly trade: number
  /** The rest: exits, a breakup, the sovereignty a road ends on. */
  readonly other: number
  /** What the years after the last stop cost, 2025–2040 (`futureOf`). */
  readonly future: number
}

/** The run's score taken apart: the parts add up to `scoreOfRun`. */
export function scorePartsOf(run: EuropeRun): ScoreParts {
  const result = playEurope(run)
  const early = result.founding?.outcome
  const euro = result.outcome
  const output = (early?.outputLost ?? 0) + euro.outputLost
  const jobs = 0.5 * ((early?.excessUnemployment ?? 0) + euro.excessUnemployment)
  const prices = 0.5 * ((early?.inflationCost ?? 0) + euro.inflationCost)
  const trade = -(early?.tradeGain ?? 0) - euro.tradeGain - admitted(euro)
  const total = roadVerdict(result) + (result.founding?.verdict ?? 0)
  return { output, jobs, prices, trade, other: total - output - jobs - prices - trade, future: futureOf(result, run.seed).cost }
}

/** One of the player's choices, weighed against history's at the same stop. */
export interface WeighedChoice {
  readonly stop: EuropeStop
  /** The cards the player signed there ("Propose nothing" when none). */
  readonly cards: readonly ReformCard[]
  /** Points against history this choice earned (negative: it cost them), the rest of the run kept. */
  readonly points: number
  /**
   * The same points, part by part (positive: this choice did better there
   * than history's would have). They add up to `points`: a choice that held
   * prices down and cost jobs says both (QUESTIONS #58).
   */
  readonly parts: ScoreParts
  /** How the final screen names it, where it is not the cards' labels ("Turning down “Cohesion funds”"). */
  readonly label?: string
  /** A key unique on the run. */
  readonly key?: string
  /** It decided whether the euro held or a member stayed (always listed). */
  readonly fate?: boolean
}

const sameCards = (a: readonly string[], b: readonly string[]): boolean => {
  const norm = (ids: readonly string[]) => [...ids].filter((id) => id !== 'nothing').sort().join('+')
  return norm(a) === norm(b)
}

/**
 * The choices that moved the run's score most (the final screen names them):
 * each decision that differs from history's is swapped for history's at that
 * stop, on that road, every other decision kept; the change in the score is
 * what that choice was worth. Deterministic: the seed is the run's.
 */
export function weightiestChoices(run: EuropeRun, limit = 3): WeighedChoice[] {
  const mine = scoreOfRun(run)
  const mineParts = scorePartsOf(run)
  const weighed: WeighedChoice[] = []
  run.decisions.forEach((decision, index) => {
    const stop = stopById(decision.stop)
    if (stop === undefined) return
    const before: EuropeRun = { ...run, decisions: run.decisions.slice(0, index) }
    const record = historyDecision(stop, viewAt(before, stop).facts)
    if (sameCards(decision.cards, record.cards)) return
    const swapped: EuropeRun = { ...run, decisions: run.decisions.map((d, j) => (j === index ? record : d)) }
    const points = scoreOfRun(swapped) - mine
    const theirs = scorePartsOf(swapped)
    const parts: ScoreParts = {
      output: theirs.output - mineParts.output,
      jobs: theirs.jobs - mineParts.jobs,
      prices: theirs.prices - mineParts.prices,
      trade: theirs.trade - mineParts.trade,
      other: theirs.other - mineParts.other,
      future: theirs.future - mineParts.future,
    }
    const cards = picked(stop, decision.cards).filter((c) => c.kind !== 'nothing')
    weighed.push({ stop, cards: cards.length === 0 ? [NOTHING] : cards, points, parts })
  })
  return weighed
    .filter((w) => Math.abs(w.points) >= 0.5)
    .sort((a, b) => Math.abs(b.points) - Math.abs(a.points) || a.stop.year - b.stop.year)
    .slice(0, limit)
}
