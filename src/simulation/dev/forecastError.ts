/**
 * How far the cockpit's projection misses (QUESTIONS #65).
 *
 * The cockpit draws where inflation without energy and unemployment go over
 * eight meetings if the rate is held: the engine run from a copy of today's
 * state with no new shocks. A tester read it as a promise and watched it miss
 * ("holding said about 2.4, it went 2.5 → 2.8 → 3.0 → 3.4"). This measures the
 * miss the projection makes by construction — every shock and event it leaves
 * out — by playing mandates that do exactly what it assumes (hold every
 * meeting from the one projected) and comparing the projection with what
 * happened, meeting by meeting ahead.
 *
 * Prints, per difficulty and step ahead, the mean error (bias: positive when
 * the outcome came in above the projection) and the 68th and 90th percentile
 * of the absolute miss, for core inflation and unemployment.
 *
 * Run with: npx tsx src/simulation/dev/forecastError.ts [seeds] [bucket,...]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { projectSeries } from '../policy/projection.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import type { Difficulty, Institution } from '../types/core.ts'
import type { PolicyPackage } from '../types/policy.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process
const SEEDS = Number(process.argv[2] ?? 12)
const BUCKETS = (process.argv[3] ?? 'fed/easy,ecb/easy,fed/medium,ecb/medium,fed/hard').split(',')
const HOLD: PolicyPackage = { actions: [], communication: null }
const AHEAD = 16

function quantile(xs: number[], q: number): number {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(q * s.length))] ?? NaN
}

for (const bucket of BUCKETS) {
  const [institution, difficulty] = bucket.split('/') as [Institution, Difficulty]
  const err: { core: number[]; jobs: number[] }[] = Array.from({ length: AHEAD + 1 }, () => ({ core: [], jobs: [] }))
  for (let seed = 0; seed < SEEDS; seed += 1) {
    const config = createRunConfig({ institution, difficulty, seed: `fcst-${seed}`, simulationVersion: SIMULATION_VERSION })
    // A chair who plays the toolkit rule, so the projections are taken from
    // the states a mandate actually passes through.
    let session: RunSession = startRun(config)
    for (let m = 0; m < 48 && session.outcome.status === 'active'; m += 1) {
      if (m % 3 === 0) {
        // From here, the world the projection assumes: hold for AHEAD meetings.
        const projected: { core: number; jobs: number }[] = [{ core: 0, jobs: 0 }]
        for (let h = 1; h <= AHEAD; h += 1) {
          const series = projectSeries(session.state, HOLD, ['core_inflation', 'unemployment'], h)
          projected.push({
            core: series?.find((x) => x.seriesId === 'core_inflation')?.holding ?? NaN,
            jobs: series?.find((x) => x.seriesId === 'unemployment')?.holding ?? NaN,
          })
        }
        let held = session
        for (let h = 1; h <= AHEAD && held.outcome.status === 'active'; h += 1) {
          const r = submitMeeting(held, HOLD)
          if (!r.ok) break
          held = r.session
          err[h].core.push(held.state.latent.inflationCore - projected[h].core)
          err[h].jobs.push(held.state.latent.unemployment - projected[h].jobs)
        }
      }
      const r = submitMeeting(session, toolkitPackage(session, institution, difficulty))
      if (!r.ok) break
      session = r.session
    }
  }
  console.log(`\n${bucket} (${SEEDS} seeds): hold projection against holding, outcome − projection`)
  console.log('ahead   core: bias  |p68|  |p90|    jobs: bias  |p68|  |p90|   n')
  for (let h = 1; h <= AHEAD; h += 1) {
    const c = err[h].core
    const j = err[h].jobs
    const bias = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)
    console.log(
      `${String(h).padStart(5)}  ${bias(c).toFixed(2).padStart(10)} ${quantile(c.map(Math.abs), 0.68).toFixed(2).padStart(6)} ${quantile(c.map(Math.abs), 0.9).toFixed(2).padStart(6)}  ${bias(j).toFixed(2).padStart(10)} ${quantile(j.map(Math.abs), 0.68).toFixed(2).padStart(6)} ${quantile(j.map(Math.abs), 0.9).toFixed(2).padStart(6)}  ${c.length}`,
    )
  }
}
