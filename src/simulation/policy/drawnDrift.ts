import type { PolicyPackage } from '../types/policy.ts'
import type { SimulationState } from '../types/state.ts'
import { createPrng } from '../rng/prng.ts'
import { advanceExpectedState, advanceTrueState } from '../engine/advanceTrueState.ts'
import { applyPolicyPackage } from '../engine/applyPolicyPackage.ts'
import { resolveEvent } from '../events/resolveEvent.ts'
import { forecastDrift } from '../config/forecastBand.ts'

/**
 * The shocks still to come, read from this economy (QUESTIONS #77).
 *
 * The cockpit's forecast is the engine's expected path: the shocks already in
 * play fading at their pace, nothing new arriving. Since #70 it carried
 * `FORECAST_DRIFT`, the *average* push of the events still to come, measured
 * over many mandates. That average is right on average and wrong exactly
 * where round 11 looked: the event draw depends on the economy (fragility
 * raises the hazard, stressed banks and high inflation change which events
 * are eligible and how hard they land), so a stressed mid-mandate economy
 * draws more and costlier shocks than the pooled mean. On the designer's
 * seed (ecb/medium WLXK-4482) a chair holding at 4 % from meeting 22 met
 * thirteen events in sixteen meetings, and core ended 2.4 against a forecast
 * of 0.4, with the pooled drift at −0.19.
 *
 * So the drift is now drawn from *this* state: a fixed set of futures,
 * holding, each with its own events and weather, run by the same engine the
 * player lives in, and averaged. Their mean minus the expected path is the
 * drift; their spread is this economy's own miss band. Both arms of the
 * forecast carry the same drift, so a move's gap to holding is the move alone,
 * as before.
 *
 * **Seeded, and steady.** Each future's generator is derived from the run's
 * seed and its own index only, never from the live generator, so the same
 * futures are drawn at every meeting (common random numbers): the forecast
 * moves between meetings because the economy moved, not because the dice were
 * rolled again. The live run is never touched.
 *
 * **Not in a historical mandate:** its shocks are the record's, scripted, and
 * the expected path already carries the dated ones; zero, as `forecastDrift`.
 *
 * *To reverse:* `drawnDrift` returns null and the cockpit falls back to
 * `forecastDrift`, the pooled table.
 */

/** How many futures are drawn: the mean's own noise at two years is about the band over √n. */
export const DRAWS = 24
const HOLD: PolicyPackage = { actions: [], communication: null }

export interface DrawnDrift {
  /** Index 0 is today (0); `core[h]` is the drift `h` meetings ahead. */
  readonly core: readonly number[]
  readonly jobs: readonly number[]
  /** Two times in three the drawn futures land within this of their mean. */
  readonly coreBand: readonly number[]
  readonly jobsBand: readonly number[]
}

const memo = new WeakMap<SimulationState, Map<number, DrawnDrift | null>>()

function quantile(xs: number[], q: number): number {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(q * s.length))] ?? 0
}

/**
 * The drift and band `horizon` meetings out from this state, holding.
 * Memoised on the state object: the cockpit asks once per knob position.
 */
export function drawnDrift(state: SimulationState, horizon: number, draws: number = DRAWS): DrawnDrift | null {
  if (state.config.scenario !== null) return null
  const cached = memo.get(state)?.get(horizon * 1000 + draws)
  if (cached !== undefined) return cached
  const result = compute(state, horizon, draws)
  const inner = memo.get(state) ?? new Map<number, DrawnDrift | null>()
  inner.set(horizon * 1000 + draws, result)
  memo.set(state, inner)
  return result
}

function compute(state: SimulationState, horizon: number, draws: number): DrawnDrift | null {
  // The expected road, holding: what the cockpit already draws.
  const expected: SimulationState[] = [state]
  let e = state
  for (let h = 1; h <= horizon; h += 1) {
    const applied = applyPolicyPackage(e, HOLD)
    if (!applied.ok) return null
    e = advanceExpectedState(applied.state)
    expected.push(e)
  }
  const core: number[][] = Array.from({ length: horizon + 1 }, () => [])
  const jobs: number[][] = Array.from({ length: horizon + 1 }, () => [])
  for (let k = 0; k < draws; k += 1) {
    let s: SimulationState = { ...state, rng: createPrng(`${state.config.seed}:drawn-forecast:${k}`).getState() }
    for (let h = 1; h <= horizon; h += 1) {
      const applied = applyPolicyPackage(s, HOLD)
      if (!applied.ok) break
      s = advanceTrueState(resolveEvent(applied.state).state)
      core[h]!.push(s.latent.inflationCore)
      jobs[h]!.push(s.latent.unemployment)
    }
  }
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)
  const drift = (xs: number[][], read: (s: SimulationState) => number) => xs.map((row, h) => (h === 0 || row.length === 0 ? 0 : mean(row) - read(expected[h]!)))
  const band = (xs: number[][]) => xs.map((row) => {
    if (row.length === 0) return 0
    const m = mean(row)
    return quantile(row.map((x) => Math.abs(x - m)), 0.68)
  })
  return {
    core: drift(core, (s) => s.latent.inflationCore),
    jobs: drift(jobs, (s) => s.latent.unemployment),
    coreBand: band(core),
    jobsBand: band(jobs),
  }
}

/** The horizon every caller shares, so one draw serves the cockpit, the order and the year-out panel. */
export const DRAWN_HORIZON = 16

/**
 * The drift `ahead` meetings out from this state: drawn where it can be,
 * the pooled table otherwise (`forecastDrift`), zero in a historical mandate.
 */
export function driftAt(state: SimulationState, series: 'core' | 'jobs', ahead: number): number {
  if (ahead <= 0) return 0
  const own = ahead <= DRAWN_HORIZON ? drawnDrift(state, DRAWN_HORIZON) : null
  if (own !== null) return own[series][ahead] ?? 0
  return forecastDrift(state.config.difficulty, series, ahead, state.config.scenario !== null)
}
