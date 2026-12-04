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
}

export type Lever = keyof Architecture

export const LEVERS: readonly Lever[] = [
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
}

/** What the area had at the euro's launch: a pact, nothing else. */
export const LAUNCH_ARCHITECTURE: Architecture = {
  federalBudget: 0,
  bankingUnion: 0,
  fiscalRules: 1,
  lastResort: 0,
}

/** Nothing at all: the reference the effects are measured against. */
export const NO_ARCHITECTURE: Architecture = {
  federalBudget: 0,
  bankingUnion: 0,
  fiscalRules: 0,
  lastResort: 0,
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

/**
 * Where the architecture puts the area on the ladder, as a fractional rung.
 *
 * Monetary union plus the sovereignty the architecture costs. The fiscal-union
 * rung is reached at ten tenths; everything past it is the road to the last.
 */
export function ladderPosition(architecture: Architecture): number {
  return Math.min(LADDER.length - 1, MONETARY_UNION + sovereigntyCost(architecture) / 10)
}

/** The rung the area stands on (the one it has fully reached). */
export function rungOf(architecture: Architecture): Rung {
  const index = Math.floor(ladderPosition(architecture) + 1e-9)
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

  const discipline = 1 - 0.1 * rules
  const laxity = 1 + 0.2 * resort * (1 - rules / LEVER_MAX.fiscalRules)

  return {
    transfers: 0.22 * budget,
    fragmentationLoading: 1 - 0.2 * banking,
    localLoop: 1 - 0.22 * banking,
    debtLoading: discipline * laxity,
    procyclical: 0.28 * rules,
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

/** Compact, replay-safe encoding: four digits, one per lever, in `LEVERS` order. */
export function encodeArchitecture(architecture: Architecture): string {
  return LEVERS.map((lever) => String(clampLevel(lever, architecture[lever]))).join('')
}

export function decodeArchitecture(text: string): Architecture | null {
  if (!/^\d{4}$/.test(text)) return null
  const [federalBudget, bankingUnion, fiscalRules, lastResort] = [...text].map(Number)
  const decoded: Architecture = {
    federalBudget: federalBudget ?? 0,
    bankingUnion: bankingUnion ?? 0,
    fiscalRules: fiscalRules ?? 0,
    lastResort: lastResort ?? 0,
  }
  return LEVERS.every((lever) => decoded[lever] <= LEVER_MAX[lever]) ? decoded : null
}
