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
 * average) is under 0.2 pt on easy and medium and is not corrected for.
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
