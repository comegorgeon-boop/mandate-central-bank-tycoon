/**
 * The euro area's architecture: what the governments have built around the
 * single currency, and what each piece costs them.
 *
 * The campaign's one idea (docs/EURO.md): every insurance costs sovereignty.
 * Each lever here buys a measurable effect in the member engine and carries a
 * measurable cost — sometimes in the engine (fiscal rules are pro-cyclical, a
 * lender of last resort without rules erodes discipline), always in
 * sovereignty, which is the price the treaty table charges.
 *
 * Neutral by construction: no lever is free, and the tests require that each
 * lever has a shock set where taking it loses (`architecture.test.ts`).
 *
 * Pure data and pure functions. No React, no network, no randomness.
 */
import { EFFECT_GAIN } from '../config/amplification.ts'

/** Levels, each an integer from 0 (absent) to `LEVER_MAX[lever]`. */
export interface Architecture {
  /** Federal budget: 0 none, 1 small, 2 medium, 3 large (Kenen's transfers). */
  readonly federalBudget: number
  /** Banking union: 0 none, 1 supervision, 2 resolution, 3 deposit insurance. */
  readonly bankingUnion: number
  /** Fiscal rules: 0 none, 1 a pact, 2 a pact with automatic sanctions. */
  readonly fiscalRules: number
  /** Lender of last resort: 0 none, 1 conditional, 2 unconditional. */
  readonly lastResort: number
  /** Common debt: 0 none, 1 a one-off recovery fund, 2 permanent eurobonds. */
  readonly commonDebt: number
  /** EU unemployment reinsurance: 0 none, 1 loans in a crisis, 2 permanent. */
  readonly unemploymentReinsurance: number
  /** Labour mobility: 0 free movement on paper, 1 portable rights, 2 full portability. */
  readonly mobility: number
  /** Structural funds: 0 none, 1 cohesion funds, 2 doubled. */
  readonly structuralFunds: number
  /** Wage floor: 0 none, 1 an adequate-minimum-wage framework. */
  readonly wageFloor: number
  /**
   * Political union: 0 none, 1 a European government with a real budget and
   * a federal debt (CAMPAGNE-EUROPE part 2, always on the table). Its
   * economic effects are in `history.ts`; its price is sovereignty and, from
   * the support model, the peoples' consent.
   */
  readonly politicalUnion: number
  /**
   * The currency: 0 the euro, 1 national currencies (CAMPAGNE-EUROPE part 1:
   * "pas d'euro" as a real option). Zero is the euro so that every
   * architecture written before this lever existed keeps meaning the euro.
   */
  readonly nationalCurrency: number
}

export type Lever = keyof Architecture

export const LEVERS: readonly Lever[] = [
  'federalBudget',
  'bankingUnion',
  'fiscalRules',
  'lastResort',
  'commonDebt',
  'unemploymentReinsurance',
  'mobility',
  'structuralFunds',
  'wageFloor',
  'politicalUnion',
  'nationalCurrency',
]

/** The levers the rate game's member engine reads (`effectsOf`). */
export const ENGINE_LEVERS: readonly Lever[] = [
  'federalBudget',
  'bankingUnion',
  'fiscalRules',
  'lastResort',
]

export const LEVER_MAX: Readonly<Record<Lever, number>> = {
  federalBudget: 3,
  bankingUnion: 3,
  fiscalRules: 2,
  lastResort: 2,
  commonDebt: 2,
  unemploymentReinsurance: 2,
  mobility: 2,
  structuralFunds: 2,
  wageFloor: 1,
  politicalUnion: 1,
  nationalCurrency: 1,
}

/** Nothing at all: the reference the effects are measured against. */
export const NO_ARCHITECTURE: Architecture = {
  federalBudget: 0,
  bankingUnion: 0,
  fiscalRules: 0,
  lastResort: 0,
  commonDebt: 0,
  unemploymentReinsurance: 0,
  mobility: 0,
  structuralFunds: 0,
  wageFloor: 0,
  politicalUnion: 0,
  nationalCurrency: 0,
}

/** What the area had at the euro's launch: a pact and the cohesion funds. */
export const LAUNCH_ARCHITECTURE: Architecture = {
  ...NO_ARCHITECTURE,
  fiscalRules: 1,
  structuralFunds: 1,
}

/**
 * Sovereignty each level of each lever costs, in tenths of a rung.
 *
 * A federal budget and deposit insurance are the expensive steps (they move
 * money between members' voters); supervision and a pact are cheap. The
 * numbers order the levers; their absolute size only sets how far up the
 * ladder a full federation reaches, which is one rung past monetary union.
 */
const SOVEREIGNTY_PER_LEVEL: Readonly<Record<Lever, readonly number[]>> = {
  federalBudget: [0, 3, 4, 4],
  bankingUnion: [0, 1, 2, 3],
  fiscalRules: [0, 1, 2],
  lastResort: [0, 1, 3],
  commonDebt: [0, 3, 4],
  unemploymentReinsurance: [0, 2, 2],
  mobility: [0, 1, 1],
  structuralFunds: [0, 1, 2],
  wageFloor: [0, 2],
  // A government above the nations: the most of all, and more than the
  // budget, the debt and the lender it brings would cost one by one.
  politicalUnion: [0, 14],
  // Keeping one's currency costs nothing: it is the euro that is given up.
  nationalCurrency: [0, 0],
}

/** Total sovereignty the architecture costs, in tenths of a rung. */
export function sovereigntyCost(architecture: Architecture): number {
  let total = 0
  for (const lever of LEVERS) {
    const steps = SOVEREIGNTY_PER_LEVEL[lever]
    const level = clampLevel(lever, architecture[lever])
    for (let index = 1; index <= level; index += 1) total += steps[index] ?? 0
  }
  return total
}

/** Balassa's ladder, from free trade to political union. */
export const LADDER = [
  'Free-trade area',
  'Customs union',
  'Common market',
  'Monetary union',
  'Fiscal union',
  'Political union',
] as const

export type Rung = (typeof LADDER)[number]

/** Index of monetary union on the ladder: where every campaign starts. */
export const MONETARY_UNION = 3

/** Index of the common market: where an area without the euro stands. */
export const COMMON_MARKET = 2

/**
 * Where the architecture puts the area on the ladder, as a fractional rung.
 *
 * Monetary union plus the sovereignty the architecture costs. The fiscal-union
 * rung is reached at ten tenths; everything past it is the road to the last.
 */
export function ladderPosition(architecture: Architecture): number {
  if (clampLevel('politicalUnion', architecture.politicalUnion) === 1) return LADDER.length - 1
  // Without the euro the area is a common market, whatever else it pools —
  // and pooling budgets without a currency still climbs from there. (This
  // depth feeds support, Monnet and Haas: `ladderShown` is what is drawn.)
  const base = clampLevel('nationalCurrency', architecture.nationalCurrency) === 1 ? COMMON_MARKET : MONETARY_UNION
  return Math.min(LADDER.length - 2, base + sovereigntyCost(architecture) / 10)
}

/**
 * The ladder as drawn and named. Balassa's rungs are steps, and the one above
 * the common market is the single currency: a Europe that kept its national
 * currencies fills its rung with what it pools but never reaches the next.
 * (Before, such a Europe could read "Monetary union" on its final page.)
 */
export function ladderShown(architecture: Architecture): number {
  const position = ladderPosition(architecture)
  if (clampLevel('politicalUnion', architecture.politicalUnion) === 1) return position
  if (clampLevel('nationalCurrency', architecture.nationalCurrency) === 1) return Math.min(MONETARY_UNION - 0.01, position)
  return position
}

/** The rung the area stands on (the one it has fully reached). */
export function rungOf(architecture: Architecture): Rung {
  const index = Math.floor(ladderShown(architecture) + 1e-9)
  return LADDER[Math.min(LADDER.length - 1, index)] ?? LADDER[MONETARY_UNION]
}

/**
 * How the architecture changes the member engine. Every field is neutral
 * (no change) at `NO_ARCHITECTURE`.
 */
export interface ArchitectureEffects {
  /** Extra convergence of output-gap and unemployment offsets, per year. */
  readonly transfers: number
  /** Multiplier on the area-fragmentation term of every member spread. */
  readonly fragmentationLoading: number
  /** Multiplier on how much a member's own recession widens its spread. */
  readonly localLoop: number
  /** Multiplier on how much a member's debt loads onto its spread. */
  readonly debtLoading: number
  /** Extra output-gap loss per point of a member's own negative gap, per year. */
  readonly procyclical: number
  /** Ceiling on any member spread, in bp; Infinity when there is none. */
  readonly spreadCap: number
}

export const NEUTRAL_EFFECTS: ArchitectureEffects = {
  transfers: 0,
  fragmentationLoading: 1,
  localLoop: 1,
  debtLoading: 1,
  procyclical: 0,
  spreadCap: Number.POSITIVE_INFINITY,
}

/**
 * The effects, lever by lever.
 *
 * - Federal budget: transfers close member gaps faster (Kenen, 1969).
 * - Banking union: banks stop loading stress onto their own sovereign (the
 *   doom loop), so area stress and a member's own recession both weigh less
 *   on its spread.
 * - Fiscal rules: markets trust a member's debt more (the debt loading falls)
 *   — and a member in a downturn is made to consolidate, which deepens it.
 * - Lender of last resort: a ceiling on spreads in a panic (conditional is a
 *   higher ceiling than unconditional) — and, without rules to hold it, the
 *   guarantee loosens discipline: debt loads more heavily in calm.
 */
export function effectsOf(architecture: Architecture): ArchitectureEffects {
  const budget = clampLevel('federalBudget', architecture.federalBudget)
  const banking = clampLevel('bankingUnion', architecture.bankingUnion)
  const rules = clampLevel('fiscalRules', architecture.fiscalRules)
  const resort = clampLevel('lastResort', architecture.lastResort)

  const pooled = clampLevel('commonDebt', architecture.commonDebt)
  const reinsurance = clampLevel('unemploymentReinsurance', architecture.unemploymentReinsurance)
  const mobility = clampLevel('mobility', architecture.mobility)
  const discipline = (1 - 0.1 * rules) * (1 - 0.12 * pooled)
  const laxity = 1 + 0.2 * resort * (1 - rules / LEVER_MAX.fiscalRules)

  // What each lever changes is amplified like every other lever of the game
  // (config/amplification.ts): the distance from no architecture, by the
  // same factor. The ceiling is not: what a ceiling removes already grows
  // with the spreads it caps.
  const g = EFFECT_GAIN
  const away = (multiplier: number): number => Math.max(0.05, 1 + g * (multiplier - 1))
  return {
    transfers: g * (0.22 * budget + 0.08 * reinsurance + 0.04 * mobility),
    fragmentationLoading: away(1 - 0.2 * banking),
    localLoop: away(1 - 0.22 * banking),
    debtLoading: away(discipline * laxity),
    procyclical: g * 0.28 * rules,
    spreadCap: resort === 0 ? Number.POSITIVE_INFINITY : resort === 1 ? 300 : 180,
  }
}

/** One lever moved by `delta`, kept inside its range. */
export function withLever(
  architecture: Architecture,
  lever: Lever,
  delta: number,
): Architecture {
  return { ...architecture, [lever]: clampLevel(lever, architecture[lever] + delta) }
}

function clampLevel(lever: Lever, level: number): number {
  if (!Number.isFinite(level)) return 0
  return Math.max(0, Math.min(LEVER_MAX[lever], Math.round(level)))
}

/**
 * Compact, replay-safe encoding: one digit per lever, in `LEVERS` order.
 * Four-digit codes from before the last five levers existed still decode,
 * with those five at zero.
 */
export function encodeArchitecture(architecture: Architecture): string {
  return LEVERS.map((lever) => String(clampLevel(lever, architecture[lever]))).join('')
}

export function decodeArchitecture(text: string): Architecture | null {
  // Four digits (the first levers), nine (before political union and the
  // currency), or all of them: the missing ones decode at zero.
  if (!/^\d+$/.test(text) || ![4, 9, LEVERS.length].includes(text.length)) return null
  const digits = [...text].map(Number)
  const decoded = Object.fromEntries(
    LEVERS.map((lever, index) => [lever, digits[index] ?? 0]),
  ) as unknown as Architecture
  return LEVERS.every((lever) => decoded[lever] <= LEVER_MAX[lever]) ? decoded : null
}
