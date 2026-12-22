/**
 * The prologue: a currency inside a band against the anchor (docs/EURO.md,
 * eras 0 and 1; BRIEF phase 3, "le triangle d'incompatibilité de Mundell
 * mord").
 *
 * The player runs a central bank whose currency is pegged, within a band, to
 * the area's anchor currency. Each period they set a premium over the
 * anchor's rate, keep or lift capital controls where the period allows them,
 * and hold the band, realign it, or leave it.
 *
 * What the model is built to show, and the tests require:
 * - with capital controls the peg can be held at a modest premium, at a cost
 *   in growth (the snake years);
 * - with capital free, a peg held through a recession while the anchor
 *   tightens is attacked, and only a premium the economy cannot bear stops
 *   it (1992–1993);
 * - floating frees the rate and costs the anchor's credibility.
 * Fixed rate, free capital, a rate of your own: two, never three.
 *
 * Deterministic: the chapter's shocks are history, not dice. Pure. No React,
 * no network.
 */

import type { Difficulty } from '../types/core.ts'

export type BandChapterId = 'snake' | 'ems'

export interface BandChapter {
  readonly id: BandChapterId
  readonly title: string
  /** Label of each period, e.g. "1973 H2" or "1992 Q3". */
  readonly periods: readonly string[]
  /** Years per period. */
  readonly dt: number
  /** The anchor's policy rate each period, per cent. */
  readonly anchorRate: readonly number[]
  /** The anchor's inflation each period, per cent. */
  readonly anchorInflation: readonly number[]
  /** A cost shock to home inflation each period, points (oil). */
  readonly costShock: readonly number[]
  /** A demand shock to the home output gap each period, points. */
  readonly demandShock: readonly number[]
  /** Whether capital controls may be kept (false once capital is free). */
  readonly controlsAllowed: boolean
  /** Where the economy starts. */
  readonly start: {
    readonly inflation: number
    readonly gap: number
    readonly reserves: number
    readonly credibility: number
    readonly overvaluation: number
  }
  /** One sentence for each dated event, keyed by period index. */
  readonly events: Readonly<Record<number, string>>
}

const halfYears = (from: number, to: number): string[] => {
  const out: string[] = []
  for (let year = from; year <= to; year++) out.push(`${year} H1`, `${year} H2`)
  return out
}

export const BAND_CHAPTERS: Readonly<Record<BandChapterId, BandChapter>> = {
  snake: {
    id: 'snake',
    title: 'The snake',
    periods: halfYears(1972, 1978),
    dt: 0.5,
    //            72      73       74       75      76      77      78
    anchorRate: [4, 4.5, 6, 7.5, 9, 8, 6, 4.5, 3.5, 4, 4, 4, 3.5, 3.5],
    anchorInflation: [5, 5.5, 6.5, 7, 7, 6.5, 6, 5.5, 4.5, 4, 3.5, 3.5, 3, 2.5],
    costShock: [0, 0, 0, 2.5, 2, 0.5, 0, 0, 0, 0, 0, 0, 0, 0.5],
    demandShock: [0, 0.5, 0.5, 0, -1, -1.5, -0.5, 0, 0.5, 0, 0, 0, 0, 0],
    controlsAllowed: true,
    start: { inflation: 6, gap: 0.5, reserves: 6, credibility: 0.6, overvaluation: 0 },
    events: {
      0: 'Six currencies agree to move together, inside a band around the strongest of them.',
      3: 'Oil prices quadruple. Your prices rise faster than the anchor’s.',
      5: 'Recession. The band holds your rate up while output falls.',
      13: 'Talks begin on a wider system, with a common unit of account.',
    },
  },
  ems: {
    id: 'ems',
    title: 'The bands break',
    periods: ['1992 Q1', '1992 Q2', '1992 Q3', '1992 Q4', '1993 Q1', '1993 Q2', '1993 Q3', '1993 Q4'],
    dt: 0.25,
    anchorRate: [9.5, 9.75, 10, 9, 8.5, 8, 7, 6.25],
    anchorInflation: [4.5, 4.5, 4, 4, 4.2, 4, 3.8, 3.6],
    costShock: [0, 0, 0, 0, 0, 0, 0, 0],
    demandShock: [-0.5, -0.5, -1, -1, -0.5, -0.5, 0, 0],
    controlsAllowed: false,
    start: { inflation: 4, gap: -1, reserves: 5, credibility: 0.7, overvaluation: 3 },
    events: {
      0: 'The anchor’s country is reunifying, and its central bank tightens against the boom.',
      2: 'A referendum on the new treaty is too close to call. The market tests every weak peg.',
      6: 'The attack returns, on the currencies thought safest.',
    },
  },
}

export type BandAction = 'hold' | 'realign' | 'leave'

export interface BandDecision {
  /** Points over the anchor's rate (ignored once floating: then it is your rate minus the anchor's). */
  readonly premium: number
  readonly controls: boolean
  readonly action: BandAction
}

export interface BandState {
  readonly period: number
  readonly inflation: number
  readonly gap: number
  readonly unemployment: number
  /** Months of imports the bank can sell to defend the band. */
  readonly reserves: number
  /** 0 to 1: how far the market believes the band. */
  readonly credibility: number
  /** Real appreciation against the anchor since the last realignment, per cent. */
  readonly overvaluation: number
  /** Selling pressure on the currency this period. */
  readonly pressure: number
  readonly inBand: boolean
  /** How the band ended, if it did. */
  readonly ended: null | 'left' | 'forced'
  readonly realignments: number
  /** Which corners of the triangle were held this period. */
  readonly corners: Corners
}

export interface Corners {
  readonly fixedRate: boolean
  readonly freeCapital: boolean
  readonly ownPolicy: boolean
}

export const SUSTAINABLE_UNEMPLOYMENT = 4
const OKUN = 0.5
const NEUTRAL_REAL = 1.5
export const REALIGNMENT = 6
const FORCED_DEVALUATION = 12

/**
 * Okun's law, bounded: unemployment falls by `OKUN` a point of output gap near
 * the sustainable rate, and ever more slowly far above it, never under zero.
 * The straight line gave negative unemployment past a gap of 8 (tester round
 * 5, QUESTIONS #63); the two forms agree in level and slope at a gap of zero.
 */
export function joblessAt(gap: number): number {
  return gap <= 0 ? SUSTAINABLE_UNEMPLOYMENT - OKUN * gap : SUSTAINABLE_UNEMPLOYMENT * Math.exp((-OKUN * gap) / SUSTAINABLE_UNEMPLOYMENT)
}

/**
 * The three corners as a decision leaves them: inside the band, capital
 * controls buy back a rate of your own (Bretton Woods' bargain); outside it,
 * the rate is yours and capital is free. One is always given up. The panel
 * used to read the corners of the period just played, so the switch did not
 * move it, and showed two given up with controls on (tester round 5).
 */
export function cornersOf(chapter: BandChapter, inBand: boolean, controls: boolean): Corners {
  const closed = chapter.controlsAllowed && controls && inBand
  return { fixedRate: inBand, freeCapital: !closed, ownPolicy: !inBand || closed }
}

/** What feeds the attack on the band, part by part (their sum is `bandPressure` before the premium). */
export function pressureParts(state: Pick<BandState, 'overvaluation' | 'unemployment' | 'credibility'>): { readonly overvaluation: number; readonly slump: number; readonly doubt: number } {
  return {
    overvaluation: 0.5 * Math.max(0, state.overvaluation),
    slump: 0.9 * Math.max(0, state.unemployment - SUSTAINABLE_UNEMPLOYMENT),
    doubt: 4 * (1 - state.credibility),
  }
}

export function startBand(chapter: BandChapter): BandState {
  const { start } = chapter
  return {
    period: 0,
    inflation: start.inflation,
    gap: start.gap,
    unemployment: joblessAt(start.gap),
    reserves: start.reserves,
    credibility: start.credibility,
    overvaluation: start.overvaluation,
    pressure: 0,
    inBand: true,
    ended: null,
    realignments: 0,
    corners: cornersOf(chapter, true, chapter.controlsAllowed),
  }
}

/** Selling pressure on a pegged currency, before reserves answer it. */
export function bandPressure(
  state: Pick<BandState, 'overvaluation' | 'unemployment' | 'credibility'>,
  premium: number,
): number {
  // Overvaluation: the trade the market sees coming. Unemployment: the doubt
  // that a government will keep paying for the band in a slump — the second
  // kind of attack, where the fundamentals are fine and the will is not.
  const parts = pressureParts(state)
  return parts.overvaluation + parts.slump + parts.doubt - 0.9 * premium
}

export function isBandOver(chapter: BandChapter, state: BandState): boolean {
  return state.period >= chapter.periods.length
}

export function stepBand(chapter: BandChapter, state: BandState, decision: BandDecision): BandState {
  const t = state.period
  if (t >= chapter.periods.length) return state
  const { dt } = chapter
  const anchorRate = chapter.anchorRate[t] ?? 0
  const anchorInflation = chapter.anchorInflation[t] ?? 0
  const controls = chapter.controlsAllowed && decision.controls

  let { inBand, ended, credibility, overvaluation, reserves, realignments } = state
  let devaluation = 0

  if (inBand && decision.action === 'realign') {
    devaluation = REALIGNMENT
    overvaluation -= REALIGNMENT
    credibility = Math.max(0, credibility - 0.15)
    realignments += 1
  }
  if (inBand && decision.action === 'leave') {
    inBand = false
    ended = 'left'
    credibility = Math.max(0, credibility - 0.3)
  }

  // Inside the band the rate is the anchor's plus the premium; outside it,
  // it is the player's own, which the premium field carries.
  const rate = Math.max(0, anchorRate + decision.premium)
  const realRate = rate - state.inflation

  let pressure = 0
  if (inBand) {
    // The attack meets the band as this period's move leaves it: a realignment answered the
    // market only one period late, so "Realign, 6 % lower" could not save the band it was
    // meant to save (tester round 5, QUESTIONS #63).
    pressure = bandPressure({ overvaluation, unemployment: state.unemployment, credibility }, decision.premium)
    const drain = controls ? 0.35 : 1.4
    reserves = reserves - Math.max(0, pressure) * drain * dt * 2 + (pressure < 0 ? 0.6 * dt : 0)
    reserves = Math.min(8, reserves)
    credibility = Math.min(1, Math.max(0, credibility + (pressure > 0 ? -0.05 : 0.04)))
    if (reserves <= 0) {
      inBand = false
      ended = 'forced'
      reserves = 0
      devaluation += FORCED_DEVALUATION
      overvaluation -= FORCED_DEVALUATION
      credibility = Math.max(0, credibility - 0.4)
    }
  }

  // Floating: the currency sheds its overvaluation — and, without the
  // anchor's credibility, overshoots: a currency that left its band falls
  // further than the fundamentals say, and the fall comes back as prices.
  if (!inBand) {
    const fall = 0.4 * Math.max(0, overvaluation) + 3 * (1 - credibility) * dt * 2
    devaluation += fall
    overvaluation -= fall
    // Credibility outside the band is earned back slowly, by low inflation.
    credibility = Math.min(1, Math.max(0, credibility + (state.inflation < anchorInflation + 1 ? 0.03 : -0.02)))
  }

  const competitiveness = -0.15 * overvaluation
  const controlsDrag = controls ? -0.25 : 0
  const gap =
    0.75 * state.gap +
    (-0.2 * (realRate - NEUTRAL_REAL) + competitiveness + controlsDrag) * dt * 2 +
    (chapter.demandShock[t] ?? 0)
  // Inside a believed band, prices are pulled toward the anchor's: that is
  // what a peg is for. Outside it, toward where they already are.
  const pull = inBand ? 0.8 * credibility : 0.3
  const inflation =
    state.inflation +
    (0.3 * gap + 0.3 * (1 - credibility) - pull * (state.inflation - anchorInflation)) * dt +
    (chapter.costShock[t] ?? 0) +
    0.3 * devaluation
  // Real appreciation: home prices outrunning the anchor's inside a fixed band.
  if (inBand) overvaluation += (inflation - anchorInflation) * dt

  return {
    period: t + 1,
    inflation,
    gap,
    unemployment: joblessAt(gap),
    reserves,
    credibility,
    overvaluation,
    pressure,
    inBand,
    ended,
    realignments,
    corners: cornersOf(chapter, inBand, controls),
  }
}

export interface BandRun {
  readonly states: readonly BandState[]
  readonly final: BandState
}

export function runBand(chapter: BandChapter, decide: (state: BandState) => BandDecision): BandRun {
  let state = startBand(chapter)
  const states = [state]
  while (!isBandOver(chapter, state)) {
    state = stepBand(chapter, state, decide(state))
    states.push(state)
  }
  return { states, final: state }
}

/** The period's losses: unemployment over sustainable, inflation over the anchor's. */
export function bandLoss(run: BandRun, chapter: BandChapter): number {
  let loss = 0
  run.states.slice(1).forEach((state, index) => {
    loss +=
      Math.max(0, state.unemployment - SUSTAINABLE_UNEMPLOYMENT) ** 2 +
      0.5 * Math.max(0, state.inflation - (chapter.anchorInflation[index] ?? 0)) ** 2
  })
  return loss / Math.max(1, run.states.length - 1)
}

/** A forced exit is the costly ending: the reserves are gone and the market won. */
export const FORCED_PENALTY = 25

/** What a run cost: its average loss, plus the price of being forced out. */
export function bandScore(run: BandRun, chapter: BandChapter): number {
  return bandLoss(run, chapter) + (run.final.ended === 'forced' ? FORCED_PENALTY : 0)
}

function rollout(chapter: BandChapter, from: BandState, first: BandDecision): number {
  let state = stepBand(chapter, from, first)
  const states = [from, state]
  const then: BandDecision = { ...first, action: 'hold' }
  while (!isBandOver(chapter, state)) {
    state = stepBand(chapter, state, then)
    states.push(state)
  }
  return bandScore({ states, final: state }, chapter)
}

/**
 * Easy's adviser: the move that does best to the end of the chapter if it is
 * then simply held — a rollout with foresight, like the rate game's tutor.
 * Following it never ends in a forced exit (`band.test.ts`).
 */
export function bandAdvice(chapter: BandChapter, state: BandState): BandDecision {
  const actions: readonly BandAction[] = state.inBand ? ['hold', 'realign', 'leave'] : ['hold']
  const controlsOptions = chapter.controlsAllowed ? [true, false] : [false]
  const anchor = chapter.anchorRate[state.period] ?? 0
  const premiums: number[] = []
  for (let premium = -anchor; premium <= 8; premium += 0.5) premiums.push(premium)
  let best: BandDecision = { premium: 0, controls: chapter.controlsAllowed, action: 'hold' }
  let bestScore = Infinity
  for (const action of actions)
    for (const controls of controlsOptions)
      for (const premium of premiums) {
        if (state.inBand && action !== 'leave' && premium < 0) continue
        const decision: BandDecision = { premium, controls, action }
        const score = rollout(chapter, state, decision)
        if (score < bestScore - 1e-9) {
          bestScore = score
          best = decision
        }
      }
  return best
}

/**
 * What the adviser did through the same years, in one sentence (tester round 10: "4 times what the game's adviser
 * paid", and never what the adviser did; QUESTIONS #74). Its road: `bandAdvice` at every period.
 */
export function adviserStory(chapter: BandChapter): { readonly score: number; readonly text: string; readonly left: string | null } {
  const decisions: BandDecision[] = []
  const run = runBand(chapter, (state) => {
    const d = bandAdvice(chapter, state)
    decisions.push(d)
    return d
  })
  const leftAt = run.states.findIndex((s, i) => i > 0 && !s.inBand)
  const left = leftAt > 0 ? (chapter.periods[leftAt - 1] ?? null) : null
  const realign = run.final.realignments
  const inBand = decisions.filter((d, i) => run.states[i]?.inBand === true && d.action !== 'leave')
  const premium = inBand.length === 0 ? 0 : inBand.reduce((a, d) => a + d.premium, 0) / inBand.length
  const controls = chapter.controlsAllowed && decisions.some((d) => d.controls)
  const how =
    run.final.ended === 'left'
      ? `it left the band in ${left ?? 'the end'}, and set its own rate after`
      : realign > 0
        ? `it held the band and realigned ${realign === 1 ? 'once' : realign === 2 ? 'twice' : `${realign} times`}`
        : 'it held the band without a realignment'
  const rate = inBand.length === 0 ? '' : `, its rate about ${Math.abs(premium).toFixed(1)} points ${premium >= 0 ? 'over' : 'under'} the anchor’s while in it`
  const text = `The adviser: ${how}${rate}${controls ? ', capital controls kept' : ''}.`
  return { score: bandScore(run, chapter), text, left }
}

/** What each difficulty shows in the prologue (the campaign's scale). */
export function bandHelp(difficulty: Difficulty): 'adviser' | 'preview' | 'nothing' {
  return difficulty === 'easy' ? 'adviser' : difficulty === 'medium' ? 'preview' : 'nothing'
}
