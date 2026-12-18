/**
 * The construction mode's economy: the euro area year by year, member by
 * member, from 1999 to 2024, under the architecture the player builds.
 *
 * The rate game's engine steers one aggregate with member dispersion around
 * it; that is the right model for a chair and the wrong one for an architect,
 * because what an architecture decides is precisely whether a member's crisis
 * stays a member's crisis. So this is a small, separate, transparent model —
 * a yearly step, seven members, six state variables each — whose every
 * channel is one mechanism from the course, named where it is written:
 *
 *   - One rate for all (Walters): the common rate follows the area; a member
 *     with inflation above the area's borrows at a lower real rate and booms.
 *   - The boom builds bank fragility where credit feeds housing; 2008 turns
 *     it into stress, and stressed banks load their state (the doom loop).
 *   - Spreads price debt, banks and the slump — and, without a lender of last
 *     resort, can jump to a bad equilibrium on fear alone (De Grauwe).
 *   - Losing market access forces austerity; fiscal rules force it earlier.
 *     Austerity in a slump deepens it (the policy mix, IS shifted left).
 *   - Without a devaluation, the only adjustment is internal: wages fall
 *     slowly, unemployment carries the rest.
 *   - Okun's law turns the output gap into unemployment, member by member;
 *     long slumps raise structural unemployment (hysteresis).
 *   - Under unbearable stress a member can leave; leaving revalues its debt
 *     upward and frightens markets about the others (the exit cost).
 *
 * The ECB follows a rule here: the player is the architect, not the chair.
 *
 * Calibration: with the architecture that was actually built, at the dates
 * it was built, the model reproduces the order of magnitude of what happened
 * (the targets and their sources are in docs/EURO.md, "What actually
 * happened", and `history.test.ts` holds the model to them). Starting
 * positions are rounded 1999 values; parameters are chosen, and say so.
 *
 * Pure and deterministic. No React, no network, no randomness.
 */

import type { Architecture } from './architecture.ts'
import { EFFECT_GAIN } from '../config/amplification.ts'
import { HISTORICAL_CHOICES } from './record.ts'

export type HistoryMemberId = 'de' | 'fr' | 'it' | 'es' | 'nl' | 'gr' | 'east' | 'rest'

export interface HistoryMemberProfile {
  readonly id: HistoryMemberId
  readonly name: string
  readonly short: string
  /** Share of the area's GDP when in. */
  readonly weight: number
  /**
   * Trade with the rest of the area, as a share of output (McKinnon): the
   * more open, the more a member gains from dropping its exchange rate and
   * the less that rate could do for it anyway.
   */
  readonly openness: number
  /** Structural unemployment at the start, %. */
  readonly naturalUnemployment: number
  /** Unemployment points per point of negative output gap (Okun, by member). */
  readonly okun: number
  /** Government debt at the start, % of GDP. */
  readonly debt: number
  /** Primary deficit before the cycle and interest, % of GDP (negative = surplus). */
  readonly structuralDeficit: number
  /** How much a cheap real rate feeds housing credit and bank fragility, 0-1. */
  readonly housing: number
  /** Dependence on imported energy, relative to average. */
  readonly energy: number
  /** Inflation differential the member carries in the boom, points. */
  readonly inflationDrift: number
  /** The year it joins, if it is not a founder (subject to admission). */
  readonly joins: number | null
  /**
   * How well its own central bank anchors inflation, 0 to 1 (Barro and
   * Gordon): 1 is the Bundesbank. Without the euro, a member below 1 keeps an
   * inflation bias and pays a currency premium on its debt; inside, it
   * imports the anchor's credibility (Giavazzi and Pagano). Rounded from the
   * 1990s: inflation and long-rate gaps against Germany before convergence.
   */
  readonly credibility: number
}

/**
 * Rounded 1999 positions (Eurostat, AMECO); the "rest" bloc stands for the
 * other founders and later small members at average structure, with Ireland
 * and Portugal's housing and debt exposure folded in.
 */
export const HISTORY_MEMBERS: readonly HistoryMemberProfile[] = [
  { id: 'de', name: 'Germany', short: 'DE', weight: 0.27, openness: 0.45, naturalUnemployment: 8.5, okun: 0.35, debt: 60, structuralDeficit: -1.2, housing: 0.1, energy: 1.2, inflationDrift: -0.6, joins: null, credibility: 1 },
  { id: 'fr', name: 'France', short: 'FR', weight: 0.2, openness: 0.3, naturalUnemployment: 9, okun: 0.45, debt: 60, structuralDeficit: -0.5, housing: 0.35, energy: 0.8, inflationDrift: 0, joins: null, credibility: 0.8 },
  { id: 'it', name: 'Italy', short: 'IT', weight: 0.16, openness: 0.3, naturalUnemployment: 9, okun: 0.45, debt: 110, structuralDeficit: -2.4, housing: 0.25, energy: 1.25, inflationDrift: 0.4, joins: null, credibility: 0.4 },
  { id: 'es', name: 'Spain', short: 'ES', weight: 0.11, openness: 0.3, naturalUnemployment: 11, okun: 1.45, debt: 62, structuralDeficit: -1.8, housing: 1.0, energy: 1.05, inflationDrift: 1.2, joins: null, credibility: 0.45 },
  { id: 'nl', name: 'Netherlands', short: 'NL', weight: 0.06, openness: 0.7, naturalUnemployment: 4, okun: 0.35, debt: 60, structuralDeficit: -1.5, housing: 0.45, energy: 0.9, inflationDrift: 0.3, joins: null, credibility: 0.95 },
  { id: 'gr', name: 'Greece', short: 'GR', weight: 0.02, openness: 0.2, naturalUnemployment: 10, okun: 1.1, debt: 104, structuralDeficit: -1.8, housing: 0.4, energy: 1.1, inflationDrift: 1.4, joins: 2001, credibility: 0.2 },
  // The eastern members that joined after the crisis, as one: small, lightly
  // indebted, catching up — prices rising faster than the core's as incomes
  // converge — and heavily dependent on imported energy.
  { id: 'east', name: 'the Baltic states', short: 'BAL', weight: 0.01, openness: 0.75, naturalUnemployment: 8, okun: 1.2, debt: 40, structuralDeficit: -0.8, housing: 0.8, energy: 1.5, inflationDrift: 1.6, joins: 2014, credibility: 0.5 },
  { id: 'rest', name: 'Rest of the area', short: 'Rest', weight: 0.18, openness: 0.5, naturalUnemployment: 7, okun: 0.6, debt: 60, structuralDeficit: -1, housing: 0.6, energy: 1, inflationDrift: 0.3, joins: null, credibility: 0.7 },
]

/** The years the model runs, inclusive. */
export const FIRST_YEAR = 1999
export const LAST_YEAR = 2024

/**
 * What happened to the world, by year: the shocks the area did not choose.
 * Sizes are output-gap or inflation points, rounded from the record.
 */
export interface YearShock {
  /** Demand shock to every member's output gap. */
  readonly common: number
  /** Extra shock by member (asymmetric part). */
  readonly asymmetric?: Partial<Record<HistoryMemberId, number>>
  /** Imported energy inflation, points, loaded by each member's exposure. */
  readonly energy?: number
  /** The housing bust: fragility turns into bank stress this year. */
  readonly bust?: boolean
  /**
   * Job-retention schemes: the share of Okun's law that still applies this
   * year (furlough kept workers employed through the 2020 lockdowns).
   */
  readonly okunShare?: number
  /** A member's hidden deficit is revealed: debt and deficit jump. */
  readonly revision?: { readonly member: HistoryMemberId; readonly debt: number; readonly deficit: number }
}

export type ShockHistory = Readonly<Record<number, YearShock>>

export const HISTORICAL_SHOCKS: ShockHistory = {
  2001: { common: -1.2 },
  2002: { common: -0.6 },
  2008: { common: -1.6, bust: true },
  2009: { common: -2.6, asymmetric: { de: -1.2, it: -0.6 } },
  2010: { common: 1.4, revision: { member: 'gr', debt: 20, deficit: 6 } },
  2011: { common: 0.3, energy: 1 },
  2012: { common: -1.2 },
  2013: { common: -0.4 },
  2020: { common: -6, asymmetric: { it: -2, es: -3, fr: -1 }, okunShare: 0.3 },
  2021: { common: 4, okunShare: 0.5 },
  2022: { common: 0.8, energy: 6 },
  2023: { common: -0.5, energy: 1.5 },
}

/** A decade with no global crisis: where insurance only costs its price. */
export const CALM_SHOCKS: ShockHistory = {
  2001: { common: -1.2 },
  2002: { common: -0.6 },
}

/** Architecture in force from a year on: the timeline the player builds. */
export type ArchitectureTimeline = ReadonlyArray<{ readonly from: number; readonly architecture: Architecture }>

export interface HistoryChoices {
  readonly timeline: ArchitectureTimeline
  /**
   * Members that never join: an admission refused, or a founder that took an
   * opt-out from the currency (`support.ts`).
   */
  readonly refused: readonly HistoryMemberId[]
  /**
   * Members that leave in a given year because their people voted to
   * (`support.ts`, the exit referendum), whatever the markets do.
   */
  readonly departures?: ReadonlyArray<{ readonly member: HistoryMemberId; readonly year: number }>
  /**
   * What a run from 1950 hands to 1999 (QUESTIONS #71): each member's economy
   * at the end of the founding decades, as a departure from the same model on
   * the union actually built (`founding.ts`, `handoverOf`). The 1999 positions
   * below are the record's, the union actually built; these move them to the
   * player's. Absent, or zero, the years start from the record.
   */
  readonly inherited?: Readonly<Partial<Record<HistoryMemberId, Inheritance>>>
}

/** One member's 1998 departure from history's founding road, in the model's units. */
export interface Inheritance {
  /** Structural unemployment, points (hysteresis and the real-wage gap the decades built). */
  readonly natural: number
  /** Output gap, points. */
  readonly gap: number
  /** Inflation, points. */
  readonly inflation: number
  /** Price level above the anchor's that a fixed rate could not devalue away, %. */
  readonly competitiveness: number
  /** Its own central bank's credibility, as a factor on the record's (what pegging to the mark imported, or did not). */
  readonly credibility: number
}

export interface MemberYear {
  readonly id: HistoryMemberId
  readonly inArea: boolean
  /** Has been a member at some point (an exit or a breakup does not undo it). */
  readonly joined: boolean
  readonly exited: boolean
  readonly outputGap: number
  readonly unemployment: number
  readonly inflation: number
  readonly debt: number
  readonly deficit: number
  /** The deficit as published: the true one less what is being hidden. */
  readonly reportedDeficit: number
  readonly spread: number
  /** Bank stress, 0 (sound) to 1 (failing). */
  readonly bankStress: number
  /** Price-level gap against the area since 1999, %: lost competitiveness. */
  readonly competitiveness: number
}

export interface AreaYear {
  readonly year: number
  readonly rate: number
  /** The euro, or national currencies (CAMPAGNE-EUROPE: "pas d'euro"). */
  readonly currency: 'euro' | 'national'
  readonly members: readonly MemberYear[]
  /** The union broke this year or earlier. */
  readonly broken: boolean
}

export interface HistoryOutcome {
  readonly years: readonly AreaYear[]
  readonly exits: readonly HistoryMemberId[]
  readonly broken: boolean
  /** Highest unemployment any member in the area reached, and who. */
  readonly peakUnemployment: { readonly member: HistoryMemberId; readonly value: number; readonly year: number }
  /** Highest spread any member in the area reached, bp. */
  readonly peakSpread: { readonly member: HistoryMemberId; readonly value: number; readonly year: number }
  /** GDP-weighted sum of output lost below potential, gap-point-years. */
  readonly outputLost: number
  /**
   * GDP-weighted unemployment above each member's 1999 natural rate, summed
   * over the years: the slumps and the structural damage (hysteresis,
   * postponed reforms) that output lost does not see.
   */
  readonly excessUnemployment: number
  /**
   * What the euro added in trade, GDP-weighted %-of-GDP-years (`euroTrade`):
   * zero for a union without it.
   */
  readonly tradeGain: number
  /** GDP-weighted inflation more than a point from 2 %, point-years. */
  readonly inflationCost: number
}

/** How much markets price default risk in a year: little before the wake-up call. */
function pricingOf(year: number): number {
  return year < P.calmPricing.until ? P.calmPricing.factor : 1
}

/** Model parameters — chosen, not estimated; see the header. */
const P = {
  neutralRate: { before: 2, after: -1, switchYear: 2009 },
  gapPersistence: 0.6,
  realRateEffect: 0.3,
  creditBoom: 0.55,
  fragilityBuild: 0.035,
  bankDrag: 6,
  spreadDrag: 0.004,
  /** Output-gap points per point of price-level gap (both ways). */
  competitivenessDrag: 0.09,
  stabilisers: 0.35,
  phillips: 0.25,
  calmPricing: { until: 2010, factor: 0.18 },
  debtPremium: 4.5,
  slumpPremium: 26,
  bankPremium: 420,
  fearThreshold: 170,
  fearMultiplier: 1.9,
  marketLoss: 520,
  forcedAusterity: 1.4,
  internalDevaluation: 0.9,
  hysteresis: 0.12,
  exitSpread: 950,
  exitUnemployment: 24,
  potentialGrowth: 1.5,
  /** Structural unemployment added per year per unit of moral hazard. */
  reformDelay: 0.08,
  exitDevaluation: 30,
  /** Impact multiplier; with gap persistence the long-run one is about 1.3. */
  fiscalMultiplier: 0.5,
  sustainableDebt: 150,
  termPremium: 2.2,
  /**
   * The deficit bias in good years, points of GDP, for a member of a common
   * currency with no rule (QUESTIONS #42.1, CAMPAGNE-EUROPE part 5). Inside
   * a currency union the cost of a loose budget is shared — the rate, the
   * contagion, the pressure on the central bank — so each government bears
   * only part of it and runs more of it (the common-pool problem; Beetsma
   * and Uhlig 1999). A pact removes about half; automatic sanctions most.
   */
  deficitBias: 1.0,
  /**
   * Contagion: the share of another member's spread above 300 bp, last
   * year, that a member as exposed as its own debt makes it pays on top of
   * its own. In one currency the panic jumps borders — to the vulnerable,
   * while the money it moves runs to the safest (De Grauwe and Ji 2013).
   */
  contagion: 0.15,
  /**
   * Without the euro (CAMPAGNE-EUROPE part 5, "le change"). The inflation bias
   * of a central bank with no credibility, points per unit of credibility
   * missing (Barro and Gordon), and the currency premium its debt pays, bp
   * (devaluation risk: Italy's long rates ran about 200–400 bp over
   * Germany's in the mid-1990s).
   */
  inflationBias: 3,
  currencyPremium: 380,
  /**
   * How much of a member's own shock the exchange rate absorbs without the
   * euro (Mundell 1961, Friedman 1953): the gap takes this share of it.
   */
  floatingAbsorbs: 0.65,
  /**
   * A devaluation in a slump, % of competitiveness, and what it costs every
   * other member per point, weighted by its size: competitive devaluations
   * export the slump and divide the single market.
   */
  devaluation: 8,
  devaluationSpill: 0.025,
  /**
   * What the euro adds to trade, as output, % of GDP per unit of openness
   * once it has matured over ten years — modest, as the estimates came out
   * (Rose 2000 for currency unions in general; Baldwin 2006 for the euro).
   */
  euroTrade: 1.2,
  /**
   * The most a member with its own central bank pays above its currency
   * premium, bp: past it, the debt is monetised (inflation) rather than run
   * on (De Grauwe 2012: the United Kingdom against Spain in 2010).
   */
  nationalSpreadCap: 250,
} as const

function rateRule(inflation: number, gap: number, year: number, target = 2): number {
  const neutral =
    year >= P.neutralRate.switchYear ? P.neutralRate.after : P.neutralRate.before
  return Math.max(0, neutral + inflation + 0.5 * (inflation - target) + 0.5 * gap)
}

function architectureIn(timeline: ArchitectureTimeline, year: number): Architecture {
  let current = timeline[0]?.architecture
  for (const entry of timeline) if (entry.from <= year) current = entry.architecture
  if (current === undefined) throw new Error('An architecture timeline needs at least one entry.')
  return current
}

interface Working {
  inArea: boolean
  exited: boolean
  gap: number
  natural: number
  unemployment: number
  inflation: number
  debt: number
  deficit: number
  spread: number
  fragility: number
  stress: number
  competitiveness: number
  hiddenDeficit: number
  restructured: boolean
  strainYears: number
  lostRevenue: number
  joined: boolean
  credibility: number
}

/**
 * What a signed architecture puts in force. A political union brings a
 * European government: a real budget, a federal debt and a central bank that
 * stands behind it (its own effects on budgets and spreads are in the
 * simulation). A card that raises one of these where a political union
 * stands changes nothing, and is not offered (`europe.ts`, QUESTIONS #55).
 */
export function inForce(signed: Architecture): Architecture {
  if (signed.politicalUnion !== 1) return signed
  return {
    ...signed,
    federalBudget: Math.max(signed.federalBudget, 3),
    commonDebt: Math.max(signed.commonDebt, 2),
    lastResort: Math.max(signed.lastResort, 2),
  }
}

/**
 * Runs the area from FIRST_YEAR to `lastYear` (the record ends at LAST_YEAR;
 * the future chapter runs on), as the game shows it.
 *
 * What the player's architecture changes is amplified (config/amplification.ts):
 * the same shocks are run on history's road, and every member's path is set
 * at history's plus `EFFECT_GAIN` times the distance between the two. History's
 * road itself is returned untouched, so the model's fit to the record
 * (`history.test.ts`) is the fit it always had; a different Europe looks
 * `EFFECT_GAIN` times as different. Exits and a breakup are the model's own
 * events and are not rescaled: they are taken from the player's road.
 */
export function runHistory(
  choices: HistoryChoices,
  shocks: ShockHistory = HISTORICAL_SHOCKS,
  lastYear: number = LAST_YEAR,
): HistoryOutcome {
  const raw = simulateHistory(choices, shocks, lastYear)
  if (EFFECT_GAIN === 1 || choices === HISTORICAL_CHOICES) return raw
  return amplifiedAgainst(raw, recordRoad(shocks, lastYear))
}

/** History's road under these shocks, computed once per shock history and year. */
const RECORD_ROADS = new WeakMap<ShockHistory, Map<number, HistoryOutcome>>()
function recordRoad(shocks: ShockHistory, lastYear: number): HistoryOutcome {
  let byYear = RECORD_ROADS.get(shocks)
  if (byYear === undefined) {
    byYear = new Map()
    RECORD_ROADS.set(shocks, byYear)
  }
  let road = byYear.get(lastYear)
  if (road === undefined) {
    road = simulateHistory(HISTORICAL_CHOICES, shocks, lastYear)
    byYear.set(lastYear, road)
  }
  return road
}

/**
 * An amplified unemployment rate, kept a rate: never below half a point, and
 * past 25 % — Greece's 2013 peak was 27.8 % — each further point counts half,
 * so the worst roads stay ordered without printing a 60 % rate.
 */
export function jobless(rate: number): number {
  return Math.max(0.5, rate <= 25 ? rate : 25 + (rate - 25) / 2)
}

/** History's value plus `EFFECT_GAIN` times the player's distance from it. */
function away(record: number, yours: number): number {
  return record + EFFECT_GAIN * (yours - record)
}

/**
 * The same amplification for a level that cannot cross zero (a jobless rate,
 * a borrowing cost, a debt, a positive inflation rate) when the player's road
 * runs *below* history's: the ratio to history is raised to `EFFECT_GAIN`
 * instead of the distance multiplied, so a small departure grows by the same
 * factor (the two agree to first order) and a large one never goes through
 * zero. Doubled linearly, Spain at 12 % against history's 24 % printed 0.5 %,
 * Britain at 2.5 % inflation against 10 % printed −5 % (tester round 5,
 * QUESTIONS #63). Above history the distance is doubled as before.
 */
export function awayLevel(record: number, yours: number): number {
  if (yours >= record || record <= 0 || yours <= 0) return away(record, yours)
  return record * Math.pow(yours / record, EFFECT_GAIN)
}

/**
 * An amplified borrowing cost, kept a borrowing cost: past 10 points over
 * Germany — about where Ireland and Portugal peaked in 2011–12; only Greece
 * went further, to about 21 — each further point counts half, as `jobless`
 * does past 25 %. Doubled, a road without a lender printed Italy at 26 points
 * (tester round 5, QUESTIONS #63). Exits read the model's own spreads, not these.
 */
export function borrowing(bp: number): number {
  return Math.max(0, bp <= 1000 ? bp : 1000 + (bp - 1000) / 2)
}

function amplifiedAgainst(raw: HistoryOutcome, record: HistoryOutcome): HistoryOutcome {
  const profile = new Map(HISTORY_MEMBERS.map((m) => [m.id, m]))
  const years = raw.years.map((year, index): AreaYear => {
    const past = record.years[index]
    if (past === undefined) return year
    return {
      ...year,
      members: year.members.map((m): MemberYear => {
        const r = past.members.find((candidate) => candidate.id === m.id)
        if (r === undefined) return m
        return {
          ...m,
          outputGap: away(r.outputGap, m.outputGap),
          unemployment: jobless(awayLevel(r.unemployment, m.unemployment)),
          inflation: awayLevel(r.inflation, m.inflation),
          debt: Math.max(0, awayLevel(r.debt, m.debt)),
          deficit: away(r.deficit, m.deficit),
          reportedDeficit: away(r.reportedDeficit, m.reportedDeficit),
          spread: borrowing(awayLevel(r.spread, m.spread)),
          bankStress: Math.min(1, Math.max(0, away(r.bankStress, m.bankStress))),
          competitiveness: away(r.competitiveness, m.competitiveness),
        }
      }),
    }
  })
  return {
    ...summarise(years, raw.exits, raw.broken, profile),
    // What the euro added: nothing without it, never less.
    tradeGain: Math.max(0, away(record.tradeGain, raw.tradeGain)),
    inflationCost: Math.max(0, away(record.inflationCost, raw.inflationCost)),
  }
}

/** The model itself, unamplified. */
function simulateHistory(
  choices: HistoryChoices,
  shocks: ShockHistory,
  lastYear: number,
): HistoryOutcome {
  const work = new Map<HistoryMemberId, Working>(
    HISTORY_MEMBERS.map((m) => {
      // The record's 1999, moved by what the player's decades left (QUESTIONS #71).
      const inh = choices.inherited?.[m.id]
      const natural = Math.max(2, m.naturalUnemployment + (inh?.natural ?? 0))
      const gap = inh?.gap ?? 0
      return [
      m.id,
      {
        inArea: m.joins === null && !choices.refused.includes(m.id),
        exited: false,
        gap,
        natural,
        unemployment: Math.max(2, natural - m.okun * gap),
        // The 1998 inflation rate is not carried, its cause is: the credibility below. Inside a euro
        // reached without converging (the model holds no member to the criteria), a carried rate would
        // set the common rate for all in 1999–2000 and spare Spain its boom (QUESTIONS #71).
        inflation: 2 + m.inflationDrift,
        debt: m.debt,
        deficit: m.structuralDeficit + 1.5,
        spread: 20,
        fragility: 0,
        stress: 0,
        competitiveness: inh?.competitiveness ?? 0,
        credibility: Math.min(1, Math.max(0.05, m.credibility * (inh?.credibility ?? 1))),
        // Greece's deficit was understated on entry; revealed in 2009-10.
        hiddenDeficit: m.id === 'gr' ? 3 : 0,
        restructured: false,
        strainYears: 0,
        lostRevenue: 0,
        joined: m.joins === null && !choices.refused.includes(m.id),
      },
    ]
    }),
  )
  const profile = new Map(HISTORY_MEMBERS.map((m) => [m.id, m]))
  const years: AreaYear[] = []
  const exits: HistoryMemberId[] = []
  let broken = false
  let fear = 0

  let devaluedLastYear = 0
  let tradeGain = 0
  let inflationCost = 0
  let currency: 'euro' | 'national' = 'euro'

  for (let year = FIRST_YEAR; year <= lastYear; year += 1) {
    const signed = architectureIn(choices.timeline, year)
    const federal = signed.politicalUnion === 1
    const arch = inForce(signed)
    const national = signed.nationalCurrency === 1
    currency = national ? 'national' : 'euro'
    let devaluedThisYear = 0
    const shock = shocks[year] ?? { common: 0 }

    // Admissions.
    for (const m of HISTORY_MEMBERS) {
      const w = work.get(m.id)
      if (w === undefined || m.joins !== year || choices.refused.includes(m.id)) continue
      w.inArea = true
      w.joined = true
    }

    const inArea = HISTORY_MEMBERS.filter((m) => work.get(m.id)?.inArea && !broken)
    const totalWeight = inArea.reduce((s, m) => s + m.weight, 0) || 1
    const mean = (read: (w: Working) => number): number =>
      inArea.reduce((s, m) => s + m.weight * read(work.get(m.id) as Working), 0) / totalWeight
    const areaInflation = mean((w) => w.inflation)
    const areaGap = mean((w) => w.gap)
    const rate = rateRule(areaInflation, areaGap, year)
    const neutral = year >= P.neutralRate.switchYear ? P.neutralRate.after : P.neutralRate.before

    // Moral hazard: a guarantee loosens budgets and postpones reforms. Rules
    // hold back part of it, never all: a rule is enforced by the same
    // governments it binds.
    const hazard =
      0.3 * arch.lastResort + 0.35 * arch.commonDebt + 0.3 * arch.federalBudget +
      0.2 * arch.unemploymentReinsurance + (arch.bankingUnion === 3 ? 0.3 : 0)
    // A federation governs its states' budgets from above, as the American
    // states are bound by their own balanced-budget rules.
    const laxity = hazard * (1 - 0.3 * arch.fiscalRules) * (federal ? 0.4 : 1)
    const discipline = 0.35 * arch.fiscalRules
    const commonImpulse = 0.35 * arch.commonDebt * Math.max(0, -areaGap)
    // Last year's spreads, for contagion: one member's distress, seen by all.
    const lastSpreads = inArea.map((m) => ({ id: m.id, spread: (work.get(m.id) as Working).spread }))

    for (const m of HISTORY_MEMBERS) {
      const w = work.get(m.id) as Working
      // Outside the area (refused, not yet joined, or left): its own currency
      // absorbs part of the shock; it is followed loosely, for the record.
      // In the union; and in the euro, which is not the same once there are
      // national currencies.
      const inUnion = w.inArea && !broken
      const member = inUnion && !national
      const own = (shock.asymmetric?.[m.id] ?? 0) + shock.common

      if (shock.revision !== undefined && shock.revision.member === m.id && w.hiddenDeficit > 0) {
        w.debt += shock.revision.debt
        w.deficit += shock.revision.deficit
        w.hiddenDeficit = 0
      }
      if (shock.bust) {
        w.stress = Math.min(1, w.stress + w.fragility)
        w.fragility = 0
        // The tax revenue the property boom was paying vanishes with it.
        w.lostRevenue = 4.5 * m.housing * (w.inArea ? 1 : 0.5)
      }

      // In the euro, one rate for all (Walters). With its own currency, a
      // member's central bank follows its own economy — around the inflation
      // its credibility allows: the bias is the equilibrium, not something it
      // fights (Barro and Gordon 1983).
      const bias = national && inUnion ? P.inflationBias * (1 - w.credibility) : 0
      const ownRate = national ? rateRule(w.inflation, w.gap, year, 2 + bias) : rate
      const realGap = member ? rate - w.inflation - neutral : national && inUnion ? ownRate - w.inflation - neutral : 0
      const boom = member && year < 2008 ? P.creditBoom * m.housing * Math.max(0, -realGap) : 0
      // A single supervisor sees the housing boom the national ones did not
      // (macroprudential policy leans against it).
      w.fragility = Math.min(
        1,
        w.fragility +
          P.fragilityBuild * (1 - 0.25 * arch.bankingUnion) * m.housing * Math.max(0, -realGap) * (member ? 1 : 0),
      )

      // National fiscal stance.
      let fiscal = P.stabilisers * Math.max(0, -w.gap)
      // The good years: without a rule, a share of the boom is spent rather
      // than saved, and the debt that should have fallen does not. Markets do
      // not stop it in time (spreads were near zero from 1999 to 2008).
      if (member && w.gap > -0.5) fiscal += P.deficitBias * (1 - 0.45 * arch.fiscalRules) * (federal ? 0.3 : 1)
      const overDeficit = Math.max(0, w.deficit - 3)
      // The budget rules bind every member of the union, euro or not (the
      // Pact covers them all).
      if (inUnion) fiscal -= discipline * overDeficit * (w.gap < 0 ? 1 : 0.4)
      const cappedByLastResort = arch.lastResort > 0 && w.debt < P.sustainableDebt
      if (member && w.spread > P.marketLoss && !cappedByLastResort) {
        // Lost market access: a programme, or nothing — austerity either way,
        // sized by how far the deficit is from what lenders will finance.
        fiscal -= Math.min(2, P.forcedAusterity * 0.4 * Math.max(0, w.deficit - 3)) * (arch.lastResort > 0 ? 0.6 : 1)
      }

      // Kenen: a federal budget and unemployment reinsurance pull a member's
      // slump toward the area's.
      const transfers = inUnion
        ? (0.16 * arch.federalBudget + (w.gap < -1 ? 0.12 * arch.unemploymentReinsurance : 0)) * (areaGap - w.gap)
        : 0

      const gap =
        P.gapPersistence * w.gap -
        P.realRateEffect * realGap +
        boom +
        P.fiscalMultiplier * fiscal +
        (member ? commonImpulse : 0) -
        P.bankDrag * w.stress -
        P.spreadDrag * Math.min(900, Math.max(0, w.spread - 60)) -
        P.competitivenessDrag * w.competitiveness +
        transfers -
        // Competitive devaluations elsewhere: the slump exported to me.
        (national && inUnion ? P.devaluationSpill * devaluedLastYear * m.openness : 0) +
        own * (member ? 1 : national && inUnion ? P.floatingAbsorbs : 0.7)

      // Inflation: the area's, the member's boom, its energy exposure.
      const energy = (shock.energy ?? 0) * m.energy
      // Without the euro, a central bank short of credibility keeps an
      // inflation bias (Barro and Gordon); inside, the anchor is imported.
      // A debt its markets will not finance is monetised: the excess premium
      // turns into inflation rather than into a default.
      const monetised = national && inUnion ? Math.max(0, pricingOf(year) * w.debt * P.debtPremium / 100 - 3) * 0.3 : 0
      const inflation = Math.max(-1, 0.4 * w.inflation + 0.6 * (2 + bias + monetised + (member ? m.inflationDrift * (year < 2008 ? 1 : 0.2) : 0)) + P.phillips * gap + energy)

      // Competitiveness: the price level drifts with the differential; a
      // slump forces wages down slowly (internal devaluation), slower with a
      // wage floor; structural funds narrow the gap.
      let competitiveness = w.competitiveness + (member ? inflation - areaInflation : 0)
      if (gap < -2 && competitiveness > 0) {
        competitiveness -= P.internalDevaluation * (1 - 0.35 * arch.wageFloor)
      }
      competitiveness -= 0.06 * arch.structuralFunds * Math.max(0, competitiveness) * (member ? 1 : 0)
      if (national && inUnion && gap < -2) {
        // The exchange rate does in a year what wages take a decade to do —
        // at its neighbours' expense.
        competitiveness -= P.devaluation
        devaluedThisYear += P.devaluation * m.weight
      }
      if (!member) competitiveness *= 0.85

      // Okun, with labour mobility damping the member's unemployment gap, and
      // hysteresis raising the natural rate in a long slump.
      const unemployment = Math.max(
        2,
        w.natural - m.okun * (shock.okunShare ?? 1) * gap * (1 - 0.12 * arch.mobility),
      )
      const natural = w.natural +
        P.hysteresis * Math.max(0, unemployment - w.natural - 3) -
        0.06 * Math.max(0, w.natural - m.naturalUnemployment) * (gap > -1 ? 1 : 0) +
        (member && w.natural > 7 ? P.reformDelay * hazard : 0) -
        0.08 * arch.structuralFunds * (w.natural > 8 ? 1 : 0) -
        0.05 * arch.mobility * (w.natural > 8 ? 1 : 0)

      // The budget and the debt. Interest is paid on the stock at a long rate
      // that follows the policy rate slowly and the member's spread in part
      // (only maturing debt reprices).
      const interest = (P.termPremium + 0.5 * (national ? ownRate : rate) + 0.3 * (w.spread / 100)) * (w.debt / 100)
      const bailout = shock.bust ? 12 * w.stress * (1 - 0.25 * arch.bankingUnion) : 0
      const deficit =
        m.structuralDeficit + w.hiddenDeficit + w.lostRevenue + 0.5 * Math.max(0, -gap) + fiscal + laxity -
        (m.debt > 90 ? discipline * 0.5 : 0) + interest + bailout * 0.25
      const nominalGrowth = P.potentialGrowth + inflation + (gap - w.gap)
      const debt = Math.max(0, w.debt + deficit + bailout * 0.75 - (nominalGrowth * w.debt) / 100)

      // Spreads. Before 2008 markets price almost nothing (the convergence);
      // after, they price debt, the slump and the banks, and without a lender
      // of last resort fear can double it (De Grauwe). A banking union cuts
      // the bank channel; common debt lightens the debt channel.
      const pricing = year < P.calmPricing.until ? P.calmPricing.factor : 1
      const fundamentals =
        P.debtPremium * Math.max(0, debt - 60) * (1 - 0.25 * arch.commonDebt) * (1 + laxity * 0.15) +
        P.slumpPremium * Math.max(0, -gap) +
        P.bankPremium * w.stress * (1 - 0.25 * arch.bankingUnion)
      // It lands on the vulnerable: the money that flees one member's debt
      // runs to the safest one, which a member under 60 % of GDP stays.
      const exposure = Math.min(1, Math.max(0, (w.debt - 60) / 40))
      const worstOther = Math.max(0, ...lastSpreads.filter((o) => o.id !== m.id).map((o) => o.spread))
      const contagion = member ? P.contagion * Math.max(0, worstOther - 300) * exposure : 0
      let spread = 15 + pricing * (fundamentals + contagion) * (1 + fear)
      if (pricing === 1 && arch.lastResort === 0 && fundamentals > P.fearThreshold) {
        spread *= P.fearMultiplier
      }
      if (cappedByLastResort) spread = Math.min(spread, arch.lastResort === 1 ? 450 : 220)
      if (!member) spread = Math.min(spread, 400)
      if (national && inUnion) {
        // Its own currency: a central bank stands behind its debt, so no
        // self-fulfilling panic (De Grauwe) — but it pays for the
        // devaluations it might make.
        spread = 15 + P.currencyPremium * (1 - w.credibility) + Math.min(P.nationalSpreadCap, pricing * fundamentals)
      }
      if (federal && member) {
        // The debt that matters is federal now; the states' own is small and
        // priced like an American state's.
        spread = 15 + 0.15 * pricing * fundamentals
      }

      // The doom loop: a high spread damages the banks that hold the debt.
      const stress = Math.max(
        0,
        Math.min(1, w.stress * 0.62 + 0.0004 * Math.max(0, spread - 150) * (1 - 0.3 * arch.bankingUnion)),
      )

      // A Greek-style restructuring once debt is beyond rescue under a programme.
      let restructuredDebt = debt
      if (member && arch.lastResort > 0 && debt > 160 && !w.restructured) {
        restructuredDebt = debt * 0.7
        w.restructured = true
      }

      // What the union is worth in trade and in prices, for the score.
      if (member) tradeGain += m.weight * m.openness * P.euroTrade * Math.min(1, (year - FIRST_YEAR + 1) / 10)
      if (inUnion) inflationCost += m.weight * Math.max(0, Math.abs(inflation - 2) - 1)

      w.lostRevenue *= 0.85
      Object.assign(w, {
        gap,
        inflation,
        competitiveness,
        unemployment,
        natural,
        deficit,
        debt: restructuredDebt,
        spread,
        stress,
      })

      // Exit: unbearable spreads, or mass unemployment with no market access,
      // and nobody standing behind the debt — or a people that voted to go.
      const voted = inUnion && (choices.departures ?? []).some((d) => d.member === m.id && d.year === year)
      if ((member && arch.lastResort === 0) || voted) {
        const strained = spread > P.exitSpread || (unemployment > P.exitUnemployment && spread > P.marketLoss)
        w.strainYears = strained ? w.strainYears + 1 : 0
        if (w.strainYears >= 2 || voted) {
          w.inArea = false
          w.exited = true
          // Redenomination: the debt held abroad is in euros, the new currency
          // is worth less. Markets ask who is next.
          if (member) w.debt *= 1.3
          // The new currency falls: competitiveness returns at a stroke, and
          // depositors who saw it coming have already run from the banks.
          w.competitiveness -= P.exitDevaluation
          w.stress = Math.min(1, w.stress + 0.15)
          exits.push(m.id)
          fear += 0.35 + m.weight * 2
          if (m.weight >= 0.1 || exits.length >= 2) broken = true
        }
      }
    }

    fear *= 0.6
    devaluedLastYear = devaluedThisYear
    years.push({
      year,
      rate,
      currency,
      broken,
      members: HISTORY_MEMBERS.map((m) => {
        const w = work.get(m.id) as Working
        return {
          id: m.id,
          inArea: w.inArea && !broken,
          joined: w.joined,
          exited: w.exited,
          outputGap: w.gap,
          unemployment: w.unemployment,
          inflation: w.inflation,
          debt: w.debt,
          deficit: w.deficit,
          reportedDeficit: w.deficit - w.hiddenDeficit,
          spread: w.spread,
          bankStress: w.stress,
          competitiveness: w.competitiveness,
        }
      }),
    })
  }

  return { ...summarise(years, exits, broken, profile), tradeGain, inflationCost }
}

function summarise(
  years: readonly AreaYear[],
  exits: readonly HistoryMemberId[],
  broken: boolean,
  profile: ReadonlyMap<HistoryMemberId, HistoryMemberProfile>,
): Omit<HistoryOutcome, 'tradeGain' | 'inflationCost'> {
  let peakU = { member: 'de' as HistoryMemberId, value: 0, year: FIRST_YEAR }
  let peakS = { member: 'de' as HistoryMemberId, value: 0, year: FIRST_YEAR }
  let lost = 0
  let excess = 0
  for (const y of years) {
    for (const m of y.members) {
      // A member that left, or a union that broke, is still counted: the slump
      // that follows is the exit's cost.
      const counted = m.joined
      if (!counted) continue
      if (m.unemployment > peakU.value) peakU = { member: m.id, value: m.unemployment, year: y.year }
      if (m.inArea && m.spread > peakS.value) peakS = { member: m.id, value: m.spread, year: y.year }
      const p = profile.get(m.id)
      lost += (p?.weight ?? 0) * Math.max(0, -m.outputGap)
      excess += (p?.weight ?? 0) * Math.max(0, m.unemployment - (p?.naturalUnemployment ?? 0))
    }
  }
  return {
    years,
    exits,
    broken,
    peakUnemployment: peakU,
    peakSpread: peakS,
    outputLost: lost,
    excessUnemployment: excess,
  }
}

/** A member's path through one series, for charts and recaps. */
export function memberPath(
  outcome: HistoryOutcome,
  member: HistoryMemberId,
  read: (year: MemberYear) => number,
): Array<{ readonly year: number; readonly value: number }> {
  return outcome.years.map((y) => {
    const m = y.members.find((candidate) => candidate.id === member)
    return { year: y.year, value: m === undefined ? NaN : read(m) }
  })
}
