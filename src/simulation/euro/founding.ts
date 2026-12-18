/**
 * Before the euro: Europe's economy from 1950 to 1998, year by year, under
 * the union the player builds (docs/CAMPAGNE-EUROPE.md, part 5, step 2).
 *
 * The euro model (`history.ts`) starts in 1999 with the area already made.
 * This one runs the decades that made it, with one channel per mechanism of
 * the course, named where it is written:
 *
 *   - Catching up (Solow; Ben-David): a country far below the frontier
 *     grows faster, and faster still the more it trades with its neighbours.
 *     The post-war boom and its end in 1973 come out of this, not a dial.
 *   - Trade (Viner): a customs union creates trade among its members and
 *     diverts some from outsiders; a common market adds the movement of
 *     factors, the single market the end of the remaining barriers
 *     (Cecchini). Each step is a level gain phased in over a decade;
 *     outsiders lose the trade diverted from them.
 *   - The CAP: guaranteed prices cost the payers, pay the farm countries,
 *     and waste a little everywhere (surpluses); income aids do the same
 *     job with less waste and smaller transfers.
 *   - Money (Mundell; Friedman): a floating rate absorbs the asymmetric
 *     part of a shock; a band absorbs less, a single currency none.
 *   - Inflation (Barro and Gordon): without a credible anchor a central bank
 *     keeps an inflation bias; pegging to the mark imports the Bundesbank's
 *     credibility year after year (Giavazzi and Pagano), at the cost of the
 *     disinflation.
 *   - The incompatible quartet (Padoa-Schioppa): fixed rates, free capital
 *     and national policies end in an attack once the inflation gap builds
 *     up; with capital controls, the band is realigned instead.
 *   - Okun's law turns the gap into unemployment; long slumps raise the
 *     structural rate (hysteresis, Blanchard and Summers).
 *
 * Calibration: on the union actually built, at its dates, the model gives
 * the order of magnitude of the record (`founding.test.ts`; the targets are
 * rounded from Maddison and AMECO and listed in docs/EURO.md). Pure and
 * deterministic. No React, no network, no randomness.
 */

import { EFFECT_GAIN } from '../config/amplification.ts'
import { awayLevel, jobless } from './history.ts'

export type FoundingId = 'de' | 'fr' | 'it' | 'nl' | 'rest' | 'uk' | 'es' | 'gr'

export interface FoundingProfile {
  readonly id: FoundingId
  readonly name: string
  /** Share of the group's output, around 1960. */
  readonly weight: number
  /** Income per head against the frontier (the United States), 1950. */
  readonly income1950: number
  /** Where catching up would take it, relative to the frontier (around 1990). */
  readonly ceiling: number
  /** Trade with the rest of the group, share of output (McKinnon). */
  readonly openness: number
  /** Dependence on imported oil, relative to average. */
  readonly energy: number
  /** How much wages follow prices, 0-1: oil becomes a wage-price spiral. */
  readonly indexation: number
  /** How well its own central bank anchors inflation, 0-1 (1 is the Bundesbank). */
  readonly credibility: number
  /** Unemployment points per point of negative gap (Okun). */
  readonly okun: number
  /** Structural unemployment, 1950s, %. */
  readonly natural: number
  /** Net position in the CAP with guaranteed prices, % of GDP (+ receives). */
  readonly farm: number
}

/**
 * Rounded. Income and ceilings from Maddison (per head, 1990 dollars,
 * against the US); the CAP positions from the 1980s budget; credibility as
 * in `history.ts`. "Rest" is Belgium and Luxembourg, with the small
 * northern members folded in.
 */
export const FOUNDING_MEMBERS: readonly FoundingProfile[] = [
  { id: 'de', name: 'Germany', weight: 0.25, income1950: 0.4, ceiling: 0.8, openness: 0.35, energy: 1, indexation: 0.2, credibility: 1, okun: 0.4, natural: 2, farm: -0.4 },
  { id: 'fr', name: 'France', weight: 0.2, income1950: 0.55, ceiling: 0.8, openness: 0.25, energy: 1.1, indexation: 0.6, credibility: 0.6, okun: 0.5, natural: 2, farm: 0.3 },
  { id: 'it', name: 'Italy', weight: 0.15, income1950: 0.37, ceiling: 0.74, openness: 0.25, energy: 1.25, indexation: 1, credibility: 0.35, okun: 0.45, natural: 4, farm: 0.1 },
  { id: 'nl', name: 'the Netherlands', weight: 0.05, income1950: 0.6, ceiling: 0.78, openness: 0.55, energy: 0.8, indexation: 0.4, credibility: 0.9, okun: 0.5, natural: 1.5, farm: 0.3 },
  { id: 'rest', name: 'Belgium and the rest', weight: 0.05, income1950: 0.55, ceiling: 0.78, openness: 0.6, energy: 1, indexation: 0.6, credibility: 0.75, okun: 0.5, natural: 2.5, farm: 0.2 },
  { id: 'uk', name: 'Britain', weight: 0.22, income1950: 0.72, ceiling: 0.72, openness: 0.15, energy: 0.6, indexation: 0.7, credibility: 0.45, okun: 0.5, natural: 2, farm: -0.3 },
  { id: 'es', name: 'Spain', weight: 0.06, income1950: 0.25, ceiling: 0.6, openness: 0.15, energy: 1.2, indexation: 0.8, credibility: 0.35, okun: 1.2, natural: 3, farm: 0.3 },
  { id: 'gr', name: 'Greece', weight: 0.02, income1950: 0.2, ceiling: 0.5, openness: 0.12, energy: 1.2, indexation: 0.8, credibility: 0.2, okun: 0.8, natural: 4, farm: 1.5 },
]

export const FOUNDING_FIRST_YEAR = 1950
export const FOUNDING_LAST_YEAR = 1998

/** The rungs of the trade ladder (Balassa). */
export type TradeLevel = 0 | 1 | 2 | 3 | 4
export const TRADE_LEVELS: Readonly<Record<TradeLevel, string>> = {
  0: 'national markets',
  1: 'coal and steel pooled',
  2: 'a free-trade area',
  3: 'a customs union and common market',
  4: 'a single market',
}

/** How European currencies are tied, once Bretton Woods is gone (1971). */
export type MoneyRegime = 'float' | 'band' | 'anchored' | 'single'

/** The union's economic policy in force from a year on. */
export interface FoundingPolicy {
  readonly trade: TradeLevel
  /** 0 none, 1 income aids, 2 guaranteed prices. */
  readonly cap: 0 | 1 | 2
  readonly money: MoneyRegime
  /** Capital moves freely between members. */
  readonly capitalFree: boolean
  /** Regional and cohesion funds (1975, doubled in 1988). */
  readonly cohesion: 0 | 1 | 2
  /**
   * A single currency's central bank is independent, on the Bundesbank's
   * model (Maastricht's condition). Without it (the Werner plan), the
   * common bank has the members' average credibility.
   */
  readonly independent?: boolean
  /**
   * A common competition policy with teeth: European control of mergers and
   * of state aid (the 1989 regulation). Without it, the single market keeps
   * its national champions and loses Cecchini's competition share.
   */
  readonly competition?: boolean
  /**
   * Industrial policy on Airbus's model: governments keep their state aid and
   * merge their firms into European champions, in place of a common
   * competition policy. The single market then loses Cecchini's competition
   * share, as without one. Strategic trade (Brander and Spencer) adds nothing
   * here: Airbus's measured net gain to Europe is close to nil, a small loss
   * once the subsidies are counted (Baldwin and Krugman 1988) or a small gain
   * that went mostly to travellers (Neven and Seabright 1995). The scale a
   * champion reaches is already in the single market's other shares.
   */
  readonly champions?: boolean
}

export const NO_UNION: FoundingPolicy = { trade: 0, cap: 0, money: 'float', capitalFree: false, cohesion: 0 }

export interface FoundingChoices {
  /** Policies in force from their year, in order. */
  readonly timeline: ReadonlyArray<{ readonly year: number; readonly policy: FoundingPolicy }>
  /** When each country is a member; absent = never in the period. */
  readonly joins: Readonly<Partial<Record<FoundingId, number>>>
  /**
   * Years a member floats outside the union's band (the snake, the EMS):
   * the pound and the lira out of the snake, Greece never in the EMS.
   */
  readonly outOfBand?: Readonly<Partial<Record<FoundingId, ReadonlyArray<readonly [number, number]>>>>
}

/** The union that was built, at its dates (docs/EURO.md, "Before the euro"). */
export const HISTORICAL_FOUNDING: FoundingChoices = {
  timeline: [
    { year: 1952, policy: { ...NO_UNION, trade: 1 } },
    { year: 1958, policy: { ...NO_UNION, trade: 3 } },
    { year: 1962, policy: { ...NO_UNION, trade: 3, cap: 2 } },
    { year: 1972, policy: { trade: 3, cap: 2, money: 'band', capitalFree: false, cohesion: 0 } },
    { year: 1975, policy: { trade: 3, cap: 2, money: 'band', capitalFree: false, cohesion: 1 } },
    { year: 1979, policy: { trade: 3, cap: 2, money: 'anchored', capitalFree: false, cohesion: 1 } },
    { year: 1988, policy: { trade: 3, cap: 2, money: 'anchored', capitalFree: false, cohesion: 2 } },
    { year: 1990, policy: { trade: 3, cap: 2, money: 'anchored', capitalFree: true, cohesion: 2, competition: true } },
    { year: 1993, policy: { trade: 4, cap: 2, money: 'anchored', capitalFree: true, cohesion: 2, competition: true } },
  ],
  joins: { de: 1952, fr: 1952, it: 1952, nl: 1952, rest: 1952, uk: 1973, gr: 1981, es: 1986 },
  outOfBand: {
    it: [[1973, 1978], [1993, 1995]],
    uk: [[1973, 1989], [1993, 1998]],
    fr: [[1974, 1978]],
    gr: [[1981, 1998]],
    es: [[1986, 1988]],
  },
}

export function inBand(choices: FoundingChoices, id: FoundingId, year: number): boolean {
  return !(choices.outOfBand?.[id] ?? []).some(([from, to]) => year >= from && year <= to)
}

export function policyAt(choices: FoundingChoices, year: number): FoundingPolicy {
  let policy = NO_UNION
  for (const step of choices.timeline) if (step.year <= year) policy = step.policy
  return policy
}

export const FOUNDING_PARAMS = {
  /** Growth of the frontier per head, before and after 1973 (the productivity slowdown). */
  frontierBoom: 2.2,
  frontierSlow: 1.6,
  /** Speed of catching up, per year (Solow's convergence, Barro's 2 % and more for post-war Europe). */
  catchUp: 0.05,
  /** Extra speed per rung of trade among members (Ben-David): integration speeds convergence. */
  catchUpPerRung: 0.005,
  /**
   * The level gain of each rung for a member, % of GDP at full openness,
   * phased in over `phaseIn` years. Coal and steel is one sector; the customs
   * union creates trade (Viner) and the common market adds the scale and
   * competition effects (Krugman); the single market, Cecchini's gain as
   * measured afterwards rather than his 4.5-6.5 % forecast.
   */
  rungGain: { 1: 0.5, 2: 4, 3: 9, 4: 5 } as Readonly<Record<1 | 2 | 3 | 4, number>>,
  /**
   * Share of the single market's gain that comes from intensified competition
   * (Cecchini, 1988: 1.6 points of 4.3-6.4), and needs a common competition
   * policy to be had; the rest (frontiers, production barriers, scale) does not.
   */
  competitionShare: 0.3,
  /** What an outsider loses from trade diverted away from it, share of a member's gain. */
  diversion: 0.25,
  phaseIn: 10,
  /** Waste of guaranteed prices, % of GDP everywhere (the surpluses); income aids waste a third. */
  capWaste: 0.3,
  /**
   * Oil shocks, gap points per unit of energy dependence (1974-75, 1980-82),
   * and the counter-shock of 1986, when the price halved: a third of the 1979
   * shock reversed, since a fall helps less than a rise hurts (Hamilton).
   */
  oil: { 1974: -2, 1975: -2.5, 1980: -1, 1981: -1.8, 1982: -0.8, 1986: 0.8, 1987: 0.4 } as Readonly<Record<number, number>>,
  /** The same years' push to prices, points before indexation. */
  oilPrices: { 1974: 9, 1975: 4, 1979: 3, 1980: 6, 1981: 2, 1986: -4 } as Readonly<Record<number, number>>,
  /** The dollar's inflation exported through Bretton Woods, by year (late 1960s). */
  dollarInflation: 0.12,
  /** Inflation bias of a central bank with no credibility, points (Barro-Gordon). */
  bias: 16,
  /** How fast a peg to the mark imports credibility, per year (Giavazzi-Pagano). */
  imported: 0.15,
  /** Gap cost of each point of inflation brought down (the sacrifice ratio, per year). */
  sacrifice: 0.35,
  /** Share of a shock's asymmetric part that the exchange rate absorbs. */
  absorb: { bretton: 0.25, float: 0.6, band: 0.35, anchored: 0.25, single: 0 } as Readonly<Record<MoneyRegime | 'bretton', number>>,
  /** Accumulated inflation gap that brings a realignment (controls) or an attack (free capital). */
  realignAt: 8,
  memory: 0.7,
  /**
   * Lost competitiveness: inside a single currency (or a band between
   * realignments), prices that rise faster than the anchor's cannot be
   * devalued away — each point of price gap costs this much output a year,
   * until wage restraint closes it by `restraint` a year (internal devaluation).
   */
  overvaluation: 0.12,
  restraint: 0.1,
  attackAt: 4,
  /** A speculative attack: gap points lost and credibility given back. */
  attackCost: -2.5,
  /** German reunification: the Bundesbank's rates hit every currency tied to the mark (1991-93). */
  reunification: { 1990: 1.2, 1991: 1.5, 1992: -0.8, 1993: -1.8 } as Readonly<Record<number, number>>,
  /** Hysteresis: share of unemployment above the structural rate that becomes structural each year. */
  hysteresis: 0.1,
  /**
   * The real-wage gap (Bruno and Sachs): wages keep rising at the growth
   * workers expect, which adapts slowly; where wages follow prices, the gap
   * between that and the growth there is becomes structural unemployment
   * (points of unemployment per point of gap; the gap closes by `wageRelief` a year).
   */
  expectations: 0.12,
  wageGap: 1.1,
  wageRelief: 0.08,
  /** Transfers of the cohesion funds to the poorest members, % of their GDP per level. */
  cohesion: 0.8,
} as const

export interface FoundingMemberYear {
  readonly id: FoundingId
  readonly member: boolean
  /** Income per head against the frontier. */
  readonly income: number
  readonly growth: number
  readonly outputGap: number
  readonly unemployment: number
  readonly inflation: number
  /** Level gain from integration in force, % of GDP. */
  readonly tradeGain: number
  /** Net budget transfer received, % of GDP. */
  readonly transfer: number
  /** A speculative attack or a forced realignment this year. */
  readonly attacked: boolean
}

export interface FoundingYear {
  readonly year: number
  readonly policy: FoundingPolicy
  readonly members: readonly FoundingMemberYear[]
}

export interface FoundingOutcome {
  readonly years: readonly FoundingYear[]
  /** Weighted gap-point-years below potential. */
  readonly outputLost: number
  /** Weighted unemployment above each country's 1950s rate, summed over the years. */
  readonly excessUnemployment: number
  /** Weighted inflation above 2 %, summed over the years. */
  readonly inflationCost: number
  /** Weighted level gain of integration, %-of-GDP-years, net of the CAP's waste. */
  readonly tradeGain: number
  readonly attacks: number
  /**
   * The model's own state at the last year run, by country, unamplified: what
   * the euro years inherit (`handoverOf`, QUESTIONS #71).
   */
  readonly end?: Readonly<Record<FoundingId, FoundingEndState>>
}

/** A country's economy as the founding decades leave it, in the model's own units. */
export interface FoundingEndState {
  /** Structural unemployment: the natural rate with hysteresis, plus the real-wage gap's share. */
  readonly structural: number
  readonly gap: number
  readonly inflation: number
  /** Prices risen above the anchor's that a fixed rate could not devalue away, %. */
  readonly priceGap: number
  /** Its own central bank's credibility, as pegging to the mark left it (in `handoverOf`, the ratio to the reference's). */
  readonly credibility: number
}

const W = new Map(FOUNDING_MEMBERS.map((m) => [m.id, m.weight]))
const weightOf = (id: FoundingId): number => W.get(id) ?? 0

/** The share of a rung's gain in force `years` after it came in. */
function phased(years: number): number {
  return Math.max(0, Math.min(1, years / FOUNDING_PARAMS.phaseIn))
}

/**
 * The level gain of integration for a country in a year: each rung counts
 * from the later of its date and the country's entry; an outsider loses a
 * share of what the members gain (trade diverted from it).
 */
function integrationGain(choices: FoundingChoices, m: FoundingProfile, year: number): number {
  const joined = choices.joins[m.id]
  const member = joined !== undefined && joined <= year
  let gain = 0
  for (const rung of [1, 2, 3, 4] as const) {
    const first = choices.timeline.find((step) => step.policy.trade >= rung)
    if (first === undefined || first.year > year) continue
    const full = FOUNDING_PARAMS.rungGain[rung] * Math.min(1, m.openness / 0.4)
    if (member) {
      if (rung === 4) {
        // The competition share comes only once a common competition policy is in force.
        const share = FOUNDING_PARAMS.competitionShare
        const policed = choices.timeline.find((step) => step.policy.trade >= 4 && step.policy.competition === true && step.policy.champions !== true)
        gain += full * (1 - share) * phased(year - Math.max(first.year, joined))
        if (policed !== undefined && policed.year <= year) gain += full * share * phased(year - Math.max(policed.year, joined))
      } else gain += full * phased(year - Math.max(first.year, joined))
    } else if (rung >= 2) gain -= FOUNDING_PARAMS.diversion * full * phased(year - first.year)
  }
  return gain
}

/** The oil push to the anchor's own prices. */
function anchorPush(year: number): number {
  const de = FOUNDING_MEMBERS[0]!
  return (FOUNDING_PARAMS.oilPrices[year] ?? 0) * de.energy * (0.4 + 0.6 * de.indexation)
}

/** Germany's inflation: the anchor (low, oil-hit, drifting with the dollar before 1971). */
function anchorInflation(year: number, previous: number): number {
  const de = FOUNDING_MEMBERS[0]!
  const dollar = year >= 1966 && year <= 1971 ? FOUNDING_PARAMS.dollarInflation * (year - 1965) * 3 : 0
  const oil = (FOUNDING_PARAMS.oilPrices[year] ?? 0) * de.energy * (0.4 + 0.6 * de.indexation)
  const base = 2 + (1 - de.credibility) * FOUNDING_PARAMS.bias + dollar
  return base + oil + 0.3 * Math.max(0, previous - base - oil)
}

/**
 * Runs 1950 to `lastYear` under the union the player builds, as the game shows
 * it: like `runHistory`, every country's path is history's plus `EFFECT_GAIN`
 * times the distance between the player's union and the one actually built,
 * under the same years (config/amplification.ts). History's union is returned
 * untouched, so the fit to the record (`founding.test.ts`) is unchanged.
 * Attacks and realignments are the model's own events, from the player's road.
 */
export function runFounding(choices: FoundingChoices = HISTORICAL_FOUNDING, lastYear: number = FOUNDING_LAST_YEAR): FoundingOutcome {
  const raw = simulateFounding(choices, lastYear)
  if (EFFECT_GAIN === 1 || choices === HISTORICAL_FOUNDING) return raw
  let record = FOUNDING_RECORD.get(lastYear)
  if (record === undefined) {
    record = simulateFounding(HISTORICAL_FOUNDING, lastYear)
    FOUNDING_RECORD.set(lastYear, record)
  }
  const past = record
  const away = (r: number, yours: number): number => r + EFFECT_GAIN * (yours - r)
  return {
    ...raw,
    years: raw.years.map((year, index) => {
      // Inside one money, prices are the common bank's, plus what each member's own wages add.
      // The bank's departure from the record is the lever and is enlarged; a member's distance
      // from it is the model's own, not doubled from a national rate it no longer has.
      // (Doubled from Britain's 1970s inflation, one money with an independent bank read
      // −7 % in Britain and −11 % in Greece: QUESTIONS #58.)
      const shared = year.year >= 1972 && year.policy.money === 'single'
      const bank = year.members.find((candidate) => candidate.id === 'de')
      const bankPast = past.years[index]?.members.find((candidate) => candidate.id === 'de')
      const commonPrices = shared && bank !== undefined && bankPast !== undefined ? away(bankPast.inflation, bank.inflation) : null
      return {
        ...year,
        members: year.members.map((m): FoundingMemberYear => {
          const r = past.years[index]?.members.find((candidate) => candidate.id === m.id)
          if (r === undefined) return m
          const inflation = commonPrices !== null && bank !== undefined && m.member ? commonPrices + (m.inflation - bank.inflation) : awayLevel(r.inflation, m.inflation)
          return {
            ...m,
            income: Math.max(0.05, awayLevel(r.income, m.income)),
            growth: away(r.growth, m.growth),
            outputGap: away(r.outputGap, m.outputGap),
            unemployment: jobless(awayLevel(r.unemployment, m.unemployment)),
            inflation,
            tradeGain: away(r.tradeGain, m.tradeGain),
            transfer: away(r.transfer, m.transfer),
          }
        }),
      }
    }),
    outputLost: Math.max(0, away(past.outputLost, raw.outputLost)),
    excessUnemployment: Math.max(0, away(past.excessUnemployment, raw.excessUnemployment)),
    inflationCost: Math.max(0, away(past.inflationCost, raw.inflationCost)),
    tradeGain: away(past.tradeGain, raw.tradeGain),
  }
}

/** History's union, computed once per year it is run to. */
const FOUNDING_RECORD = new Map<number, FoundingOutcome>()

/** The model itself, unamplified. */
function simulateFounding(choices: FoundingChoices, lastYear: number): FoundingOutcome {
  const P = FOUNDING_PARAMS
  const income = new Map(FOUNDING_MEMBERS.map((m) => [m.id, m.income1950]))
  const natural = new Map(FOUNDING_MEMBERS.map((m) => [m.id, m.natural]))
  const inflation = new Map(FOUNDING_MEMBERS.map((m) => [m.id, 3]))
  const credibility = new Map(FOUNDING_MEMBERS.map((m) => [m.id, m.credibility]))
  const pressure = new Map(FOUNDING_MEMBERS.map((m) => [m.id, 0]))
  const pulse = new Map(FOUNDING_MEMBERS.map((m) => [m.id, 0]))
  const priceGap = new Map(FOUNDING_MEMBERS.map((m) => [m.id, 0]))
  const gains = new Map(FOUNDING_MEMBERS.map((m) => [m.id, 0]))
  // The growth workers expect starts at what the first year brings.
  const expected = new Map<FoundingId, number>()
  const wageGap = new Map(FOUNDING_MEMBERS.map((m) => [m.id, 0]))
  let anchor = 3
  const years: FoundingYear[] = []
  let outputLost = 0
  let excessUnemployment = 0
  let inflationCost = 0
  let tradeGain = 0
  let attacks = 0

  for (let year = FOUNDING_FIRST_YEAR; year <= lastYear; year += 1) {
    const policy = policyAt(choices, year)
    const bretton = year < 1972
    anchor = anchorInflation(year, anchor)
    const isMember = (id: FoundingId): boolean => {
      const joined = choices.joins[id]
      return joined !== undefined && joined <= year
    }
    const memberCount = FOUNDING_MEMBERS.filter((m) => isMember(m.id)).length
    const rungs = memberCount > 1 ? policy.trade : 0
    // A single currency's own credibility: the Bundesbank's if independent, else the members' average.
    const inside = FOUNDING_MEMBERS.filter((m) => isMember(m.id))
    const pooled = inside.reduce((s, m) => s + m.weight * m.credibility, 0) / Math.max(1e-9, inside.reduce((s, m) => s + m.weight, 0))
    const bankCredibility = policy.independent === true ? 1 : pooled
    const unionInflation = 2 + (1 - bankCredibility) * P.bias + anchorPush(year)
    const single = !bretton && policy.money === 'single'
    if (single) anchor = unionInflation
    const frontier = year < 1974 ? P.frontierBoom : P.frontierSlow

    // The year's common shocks and the area-average hit, for the asymmetric part.
    const oil = P.oil[year] ?? 0
    const meanEnergy = FOUNDING_MEMBERS.reduce((s, m) => s + m.weight * m.energy, 0)
    const reunification = P.reunification[year] ?? 0

    const rows: FoundingMemberYear[] = []
    for (const m of FOUNDING_MEMBERS) {
      const member = isMember(m.id)
      // Tied to the mark only inside the union's arrangement, and only for members.
      const tied = member && !bretton && policy.money !== 'float' && m.id !== 'de' && (policy.money === 'single' || inBand(choices, m.id, year))
      const ownRegime = bretton ? 'bretton' : tied || (member && m.id === 'de' && policy.money !== 'float') ? policy.money : 'float'
      const absorb = P.absorb[ownRegime]

      // Catching up (Solow, Ben-David) on top of the frontier.
      const rel = income.get(m.id)!
      const speed = P.catchUp + (member ? P.catchUpPerRung * rungs : 0)
      const catchUp = speed * Math.log(m.ceiling / rel) * 100
      const gainNow = integrationGain(choices, m, year)
      const capWaste = member ? (policy.cap === 2 ? P.capWaste : policy.cap === 1 ? P.capWaste / 3 : 0) : 0
      const level = gainNow - capWaste
      const gainStep = level - gains.get(m.id)!
      gains.set(m.id, level)

      // The gap: the common hit, plus what the exchange rate does not absorb of the member's own.
      const hit = oil * m.energy
      const common = oil * meanEnergy
      let gap = common + (1 - absorb) * (hit - common)
      if (m.id === 'de') gap += reunification > 0 ? reunification : 0
      else if (reunification < 0) gap += tied ? reunification * (policy.money === 'single' ? 0.5 : 1) : reunification * 0.3

      // Inflation (Barro-Gordon): own bias, or the anchor's once credibility is imported.
      let cred = credibility.get(m.id)!
      if (tied && policy.money === 'anchored') cred += P.imported * (1 - cred)
      if (tied && policy.money === 'band') cred += (P.imported / 2) * (1 - cred)
      const indexed = 0.4 + 0.6 * m.indexation
      const push = (P.oilPrices[year] ?? 0) * m.energy * indexed + 0.5 * m.indexation * pulse.get(m.id)!
      pulse.set(m.id, push)
      let target: number
      if (ownRegime === 'bretton') target = anchor + 1 + (1 - cred) * 2
      // One money: no national bias left, but the wage push of indexation stays.
      else if (member && single) target = unionInflation + Math.max(0, push - anchorPush(year))
      else target = 2 + (1 - cred) * P.bias + push
      const was = inflation.get(m.id)!
      const pi = was + 0.55 * (target - was)
      // Bringing inflation down costs output (the sacrifice ratio).
      if (pi < was) gap -= P.sacrifice * (was - pi) * (ownRegime === 'single' ? 0.5 : 1)

      // The band: realigned under controls, attacked under free capital.
      let attacked = false
      if (tied && policy.money !== 'single') {
        // Realignments past and the market's memory: the gap that counts fades.
        const built = P.memory * pressure.get(m.id)! + (pi - anchor)
        const limit = policy.capitalFree ? P.attackAt : P.realignAt
        if (built > limit) {
          attacked = true
          pressure.set(m.id, 0)
          if (policy.capitalFree) {
            gap += P.attackCost
            cred = Math.max(m.credibility, cred - 0.05)
            attacks += 1
          } else gap -= 0.3
        } else pressure.set(m.id, Math.max(0, built))
      } else pressure.set(m.id, 0)
      credibility.set(m.id, cred)
      inflation.set(m.id, pi)

      // What a fixed rate cannot devalue away (a band resets it at each realignment).
      const lost = tied ? (attacked ? 0 : (1 - P.restraint) * priceGap.get(m.id)! + (pi - anchor)) : 0
      priceGap.set(m.id, Math.max(0, lost))
      gap -= P.overvaluation * Math.max(0, lost)

      // Okun, with hysteresis and the real-wage gap.
      const nat = natural.get(m.id)!
      const u = Math.max(0.5, nat + P.wageGap * wageGap.get(m.id)! + m.okun * -gap)
      natural.set(m.id, nat + P.hysteresis * Math.max(0, u - nat - P.wageGap * wageGap.get(m.id)! - 0.5))

      // The CAP and cohesion transfers.
      const capFlow = member ? (policy.cap === 2 ? m.farm : policy.cap === 1 ? m.farm / 2 : 0) : 0
      const poor = rel < 0.55 ? 1 : 0
      const transfer = capFlow + (member ? poor * P.cohesion * policy.cohesion : 0) - (member && m.farm < 0 ? 0.1 * policy.cohesion : 0)

      const growth = frontier + catchUp + gainStep + gap
      income.set(m.id, rel * Math.exp((growth - frontier) / 100))
      const hoped = expected.get(m.id) ?? growth
      wageGap.set(m.id, Math.max(0, (1 - P.wageRelief) * wageGap.get(m.id)! + m.indexation * Math.max(0, hoped - growth) * 0.5))
      expected.set(m.id, hoped + P.expectations * (growth - hoped))

      rows.push({ id: m.id, member, income: rel, growth, outputGap: gap, unemployment: u, inflation: pi, tradeGain: level, transfer, attacked })
      const w = weightOf(m.id)
      outputLost += w * Math.max(0, -gap)
      excessUnemployment += w * Math.max(0, u - m.natural)
      inflationCost += w * Math.max(0, pi - 2)
      tradeGain += w * level
    }
    years.push({ year, policy, members: rows })
  }
  const last = years.at(-1)
  const end = Object.fromEntries(
    FOUNDING_MEMBERS.map((m) => {
      const row = last?.members.find((r) => r.id === m.id)
      const state: FoundingEndState = {
        structural: natural.get(m.id)! + P.wageGap * wageGap.get(m.id)!,
        gap: row?.outputGap ?? 0,
        inflation: inflation.get(m.id)!,
        priceGap: priceGap.get(m.id)!,
        credibility: credibility.get(m.id)!,
      }
      return [m.id, state]
    }),
  ) as Record<FoundingId, FoundingEndState>
  return { years, outputLost, excessUnemployment, inflationCost, tradeGain, attacks, end }
}

/**
 * The departure the founding decades hand to the euro years (QUESTIONS #71):
 * each country's economy at the end of 1998 on `choices`, against the same
 * model on `reference`, in the model's own units and unamplified (the euro
 * model enlarges it as it enlarges its own departures). Identical choices
 * hand over exactly nothing.
 */
export function handoverOf(choices: FoundingChoices, reference: FoundingChoices): Readonly<Partial<Record<FoundingId, FoundingEndState>>> {
  const mine = endOf(choices)
  const past = endOf(reference)
  const out: Partial<Record<FoundingId, FoundingEndState>> = {}
  if (mine === past) return out
  for (const m of FOUNDING_MEMBERS) {
    const a = mine[m.id]
    const b = past[m.id]
    out[m.id] = {
      structural: a.structural - b.structural,
      gap: a.gap - b.gap,
      inflation: a.inflation - b.inflation,
      priceGap: a.priceGap - b.priceGap,
      // A ratio, not a difference: the two models count credibility on different scales (QUESTIONS #71).
      credibility: b.credibility > 0 ? a.credibility / b.credibility : 1,
    }
  }
  return out
}

function endOf(choices: FoundingChoices): Readonly<Record<FoundingId, FoundingEndState>> {
  const key = JSON.stringify(choices)
  const hit = ENDS.get(key)
  if (hit !== undefined) return hit
  const end = simulateFounding(choices, FOUNDING_LAST_YEAR).end!
  if (ENDS.size > 400) ENDS.delete(ENDS.keys().next().value!)
  ENDS.set(key, end)
  return end
}
const ENDS = new Map<string, Readonly<Record<FoundingId, FoundingEndState>>>()

/** A country's average growth per head between two years, inclusive. */
export function averageGrowth(outcome: FoundingOutcome, id: FoundingId, from: number, to: number): number {
  const rows = outcome.years.filter((y) => y.year >= from && y.year <= to).map((y) => y.members.find((m) => m.id === id)!)
  return rows.reduce((s, r) => s + r.growth, 0) / Math.max(1, rows.length)
}

export function memberAt(outcome: FoundingOutcome, id: FoundingId, year: number): FoundingMemberYear | undefined {
  return outcome.years.find((y) => y.year === year)?.members.find((m) => m.id === id)
}

/**
 * The era's score on the euro model's scale, lower is better: output lost,
 * half the excess unemployment and half the inflation off target, less what
 * integration added (CAMPAGNE part 5: the same score whatever the road).
 */
export function foundingVerdict(outcome: FoundingOutcome): number {
  return outcome.outputLost + 0.5 * outcome.excessUnemployment + 0.5 * outcome.inflationCost - outcome.tradeGain
}
