import type { Difficulty } from '../types/core.ts'

/**
 * How far the cockpit's projection usually misses (QUESTIONS #65).
 *
 * The projection runs the engine from a copy of today's state with every
 * random innovation at its mean, so by construction it leaves out every shock and event still to
 * come. A tester read it as a promise and watched it miss ("holding said about
 * 2.4; it went 2.5, 2.8, 3.0, 3.4"). The band drawn around it is that miss,
 * measured: `npx tsx src/simulation/dev/forecastError.ts 16` plays mandates
 * that do exactly what the projection assumes (hold from the meeting
 * projected) and records the outcome minus the projection. Each entry is the
 * 68th percentile of the absolute miss — two times in three the outcome lands
 * inside it — at 2, 4, … 16 meetings ahead, rounded to 0.05 and smoothed so it
 * never narrows with the horizon. Fed and ECB measured alike within a few
 * hundredths and share one row. The bias (outcome above the projection on
 * average, up to +0.5 pt on unemployment two years out) is corrected since
 * QUESTIONS #70 by `FORECAST_DRIFT` below; the band is left as measured
 * around the uncorrected path, so it errs wide.
 *
 * Re-measured for QUESTIONS #66, when the projection became the expected
 * path (every innovation at its mean) instead of one draw of the weather.
 *
 * Re-measure after any change to the shocks, the events or the noise.
 */
export const FORECAST_MISS: Readonly<Record<Difficulty, { readonly core: readonly number[]; readonly jobs: readonly number[] }>> = {
  easy: {
    core: [0.05, 0.1, 0.15, 0.2, 0.25, 0.25, 0.25, 0.3],
    jobs: [0.0, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.35],
  },
  medium: {
    core: [0.2, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95],
    jobs: [0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75],
  },
  hard: {
    core: [0.2, 0.4, 0.55, 0.65, 0.7, 0.75, 0.8, 0.9],
    jobs: [0.0, 0.1, 0.15, 0.25, 0.3, 0.35, 0.4, 0.5],
  },
}

/** The usual miss `ahead` meetings out (1-based), read off the table's even steps. */
export function forecastMiss(difficulty: Difficulty, series: 'core' | 'jobs', ahead: number): number {
  const row = FORECAST_MISS[difficulty][series]
  if (ahead <= 0) return 0
  const at = Math.min(row.length, Math.max(1, Math.round(ahead / 2)))
  return row[at - 1] ?? 0
}

/**
 * The mean of the shocks still to come (QUESTIONS #70).
 *
 * The projection's expected path leaves out every event still to come, as if
 * their mean were zero. It is not: measured (`npx tsx
 * src/simulation/dev/forecastError.ts 40`), a mandate that holds lands above
 * the projection on unemployment by about 0.03 pt a meeting ahead at every
 * difficulty (+0.3 to +0.5 two years out), and on core by +0.1 in the first
 * year on medium, by +0.3 to +0.5 on hard. The same states run on with the
 * ambient draws but no new event (the `quiet` world) land on the projection
 * within ±0.05 at easy and medium: the shocks already in play fade as the
 * projection assumes. So the bias is the events' mean, and it is added here
 * as a forecaster adds the mean of the shocks: the hold path and the
 * with-you path move by the same amount, so a move's effect against holding
 * is unchanged.
 *
 * Each entry is the mean of outcome − projection at 2, 4, … 16 meetings
 * ahead, Fed and ECB pooled (they agree within about 0.1), every third
 * meeting of a toolkit chair from meetings 0 to 47, 40 seeds. Hard pools the
 * mandates that survive sixteen held meetings, which is a selection: its
 * last steps are the least sure. Not applied in a historical mandate, whose
 * shocks are the record's and scripted.
 *
 * Re-measure after any change to the shocks, the events or the noise.
 * To reverse: set every entry to 0.
 */
export const FORECAST_DRIFT: Readonly<Record<Difficulty, { readonly core: readonly number[]; readonly jobs: readonly number[] }>> = {
  easy: {
    core: [0.03, 0.06, 0.06, 0.06, 0.08, 0.05, 0.05, 0.05],
    jobs: [0.01, 0.04, 0.08, 0.12, 0.17, 0.22, 0.26, 0.29],
  },
  medium: {
    core: [0.09, 0.13, 0.1, 0.06, 0.01, -0.06, -0.1, -0.19],
    jobs: [0.02, 0.09, 0.19, 0.27, 0.35, 0.42, 0.48, 0.53],
  },
  hard: {
    core: [0.1, 0.24, 0.37, 0.42, 0.44, 0.37, 0.35, 0.37],
    jobs: [0.01, 0.05, 0.1, 0.19, 0.23, 0.33, 0.46, 0.55],
  },
}

/**
 * The events' mean drift `ahead` meetings out (1-based; 0 is today): the
 * table's even steps, the odd ones halfway between.
 */
export function forecastDrift(difficulty: Difficulty, series: 'core' | 'jobs', ahead: number, historical = false): number {
  if (historical || ahead <= 0) return 0
  const row = FORECAST_DRIFT[difficulty][series]
  const at = (even: number): number => (even <= 0 ? 0 : (row[Math.min(row.length, even) - 1] ?? 0))
  const half = ahead / 2
  if (Number.isInteger(half)) return at(half)
  return (at(Math.floor(half)) + at(Math.ceil(half))) / 2
}
