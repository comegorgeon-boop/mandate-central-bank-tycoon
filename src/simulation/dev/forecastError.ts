/**
 * How far the cockpit's projection misses (QUESTIONS #65, extended #70).
 *
 * The cockpit draws where inflation without energy and unemployment go over
 * two years if the rate is held: the engine run from a copy of today's state
 * on its expected path (`projectPath`: no new event, innovations at their
 * mean). A tester read it as a promise and watched it miss. This measures the
 * miss by playing mandates that do what it assumes and comparing.
 *
 * Projections are taken every third meeting of a chair who plays the toolkit
 * rule, split into early (meetings 0–15) and mid-mandate (16–47) states.
 *
 * Three worlds after the projection (QUESTIONS #70):
 * - `hold`: hold for 16 meetings, the real run (events and ambient draws).
 *   The miss the player sees when they hold.
 * - `quiet`: hold, ambient draws on, no new event. Its bias is what the
 *   ambient shocks and the model's non-linearities contribute; `hold − quiet`
 *   is what new events contribute.
 * - `active`: the toolkit rule keeps moving, and the projection is
 *   conditioned on the moves it will make (the expected path with those
 *   packages). The miss of the model itself under an active player, with
 *   the "if you hold" assumption taken out.
 *
 * Prints, per bucket, world, start and step ahead, the mean error (bias:
 * positive when the outcome came in above the projection) and the 68th
 * percentile of the absolute miss, for core inflation and unemployment.
 *
 * Run with: npx tsx src/simulation/dev/forecastError.ts [seeds] [bucket,...] [world,...]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { advanceExpectedState, advanceTrueState } from '../engine/advanceTrueState.ts'
import { applyPolicyPackage } from '../engine/applyPolicyPackage.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { projectPath } from '../policy/projection.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import { forecastDrift } from '../config/forecastBand.ts'
import { drawnDrift } from '../policy/drawnDrift.ts'
import type { Difficulty, Institution } from '../types/core.ts'
import type { PolicyPackage } from '../types/policy.ts'
import type { SimulationState } from '../types/state.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process
const SEEDS = Number(process.argv[2] ?? 12)
const BUCKETS = (process.argv[3] ?? 'fed/easy,ecb/easy,fed/medium,ecb/medium,fed/hard,ecb/hard').split(',')
const WORLDS = (process.argv[4] ?? 'hold,quiet,active').split(',') as World[]
const HOLD: PolicyPackage = { actions: [], communication: null }
const AHEAD = 16
const SHOWN = [4, 8, 16]
/** `raw`: the expected path alone, as before #70; otherwise with the events' mean drift, as the cockpit draws it. */
const RAW = process.argv[5] === 'raw'
/** `drawn`: the drift drawn from this state's own futures (QUESTIONS #77), not the pooled table. */
const DRAWN = process.argv[5] === 'drawn'

type World = 'hold' | 'quiet' | 'active'
type Start = 'early' | 'mid'
type Errors = { core: number[]; jobs: number[] }[]

function quantile(xs: number[], q: number): number {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(q * s.length))] ?? NaN
}

/** The expected path under a given sequence of packages (the first, then each in turn). */
function expectedUnder(state: SimulationState, packages: readonly PolicyPackage[]): SimulationState[] {
  const out: SimulationState[] = [state]
  let current = state
  for (const pkg of packages) {
    const applied = applyPolicyPackage(current, pkg)
    if (!applied.ok) break
    current = advanceExpectedState(applied.state)
    out.push(current)
  }
  return out
}

export function measure(bucket: string, world: World, seeds: number): Record<Start, Errors> {
  const [institution, difficulty] = bucket.split('/') as [Institution, Difficulty]
  const fresh = (): Errors => Array.from({ length: AHEAD + 1 }, () => ({ core: [], jobs: [] }))
  const err: Record<Start, Errors> = { early: fresh(), mid: fresh() }
  for (let seed = 0; seed < seeds; seed += 1) {
    const config = createRunConfig({ institution, difficulty, seed: `fcst-${seed}`, simulationVersion: SIMULATION_VERSION })
    let session: RunSession = startRun(config)
    for (let m = 0; m < 48 && session.outcome.status === 'active'; m += 1) {
      if (m % 3 === 0) {
        const into = err[m < 16 ? 'early' : 'mid']
        if (world === 'active') {
          // Play the rule on, then project its own moves from here.
          let live = session
          const packages: PolicyPackage[] = []
          const outcomes: SimulationState[] = []
          for (let h = 1; h <= AHEAD && live.outcome.status === 'active'; h += 1) {
            const pkg = toolkitPackage(live, institution, difficulty)
            const r = submitMeeting(live, pkg)
            if (!r.ok) break
            packages.push(pkg)
            live = r.session
            outcomes.push(live.state)
          }
          const path = expectedUnder(session.state, packages)
          for (let h = 1; h < path.length && h <= outcomes.length; h += 1) {
            into[h].core.push(outcomes[h - 1].latent.inflationCore - path[h].latent.inflationCore)
            into[h].jobs.push(outcomes[h - 1].latent.unemployment - path[h].latent.unemployment)
          }
        } else {
          const paths = projectPath(session.state, HOLD, ['core_inflation', 'unemployment'], AHEAD)
          const own = DRAWN ? drawnDrift(session.state, AHEAD) : null
          const drifted = (xs: readonly number[], series: 'core' | 'jobs') => xs.map((x, h) => x + (RAW || world === 'quiet' ? 0 : own !== null ? own[series][h]! : forecastDrift(difficulty, series, h)))
          const core = drifted(paths?.core_inflation?.holding ?? [], 'core')
          const jobs = drifted(paths?.unemployment?.holding ?? [], 'jobs')
          if (world === 'hold') {
            let held = session
            for (let h = 1; h <= AHEAD && held.outcome.status === 'active'; h += 1) {
              const r = submitMeeting(held, HOLD)
              if (!r.ok) break
              held = r.session
              into[h].core.push(held.state.latent.inflationCore - core[h]!)
              into[h].jobs.push(held.state.latent.unemployment - jobs[h]!)
            }
          } else {
            // Quiet: ambient draws on, no new event, no end condition.
            let state = session.state
            for (let h = 1; h <= AHEAD; h += 1) {
              const applied = applyPolicyPackage(state, HOLD)
              if (!applied.ok) break
              state = advanceTrueState(applied.state)
              into[h].core.push(state.latent.inflationCore - core[h]!)
              into[h].jobs.push(state.latent.unemployment - jobs[h]!)
            }
          }
        }
      }
      const r = submitMeeting(session, toolkitPackage(session, institution, difficulty))
      if (!r.ok) break
      session = r.session
    }
  }
  return err
}

export const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(`outcome − projection, ${SEEDS} seeds; bias and |p68| at ${SHOWN.join(', ')} meetings ahead`)
  for (const bucket of BUCKETS) {
    for (const world of WORLDS) {
      const err = measure(bucket, world, SEEDS)
      for (const start of ['early', 'mid'] as const) {
        const cells = SHOWN.map((h) => {
          const c = err[start][h].core
          const j = err[start][h].jobs
          return `${h}: core ${mean(c).toFixed(2).padStart(5)} rms ${Math.sqrt(mean(c.map((x) => x * x))).toFixed(2)} ±${quantile(c.map(Math.abs), 0.68).toFixed(2)} jobs ${mean(j).toFixed(2).padStart(5)} ±${quantile(j.map(Math.abs), 0.68).toFixed(2)} (n ${c.length})`
        })
        console.log(`${bucket.padEnd(11)} ${world.padEnd(6)} ${start.padEnd(5)} ${cells.join(' | ')}`)
      }
    }
  }
}
