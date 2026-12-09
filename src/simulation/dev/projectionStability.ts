/**
 * How still the cockpit's two-year "if you hold" figure is (QUESTIONS #66).
 *
 * Tester round 7: "2.4 → 4.6 → 3.3 → 5.2 → 1.6 → 0.5 → 5.5 → 5.9 → 1.0" from
 * one meeting to the next (Fed medium), and "a rate rise raised the forecast"
 * (ECB medium). Plays the staff's toolkit rule and, at each meeting, computes
 * core inflation 16 meetings out if the rate is held two ways: the live
 * generator run forward (the old projection, one draw of the weather) and the
 * expected path (the new one, every innovation at its mean). Reports the mean
 * absolute change from one meeting to the next, over all meetings and over
 * meetings with no event in between, and how often a rise was followed by a
 * higher hold figure.
 *
 * Run with: npx tsx src/simulation/dev/projectionStability.ts [seeds=10]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { applyPolicyPackage } from '../engine/applyPolicyPackage.ts'
import { advanceTrueState } from '../engine/advanceTrueState.ts'
import { holdForecastShift, projectPath } from '../policy/projection.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import type { Difficulty, Institution } from '../types/core.ts'
import type { PolicyPackage } from '../types/policy.ts'
import type { SimulationState } from '../types/state.ts'

const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2)
const SEEDS = Number(argv[0] ?? 10)
const H = 16
const HOLD: PolicyPackage = { actions: [], communication: null }

/** The projection as it was before #66: the live generator run forward. */
function noisyHold(state: SimulationState): number {
  let s = state
  for (let h = 0; h < H; h += 1) {
    const a = applyPolicyPackage(s, HOLD)
    if (!a.ok) return NaN
    s = advanceTrueState(a.state)
  }
  return s.latent.inflationCore
}

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)
console.log('bucket        meetings | old |Δ−move| all  no event | new |Δ−move| all  no event | rises: old up  new up  new up by news')
for (const bucket of ['fed/easy', 'ecb/easy', 'fed/medium', 'ecb/medium', 'fed/hard', 'ecb/hard']) {
  const [institution, difficulty] = bucket.split('/') as [Institution, Difficulty]
  const old = { all: [] as number[], quiet: [] as number[] }
  const now = { all: [] as number[], quiet: [] as number[] }
  let rises = 0
  let oldUp = 0
  let newUp = 0
  let newUpByNews = 0
  for (let k = 0; k < SEEDS; k += 1) {
    const config = createRunConfig({ institution, difficulty, seed: `stab-${k}`, simulationVersion: SIMULATION_VERSION })
    let s: RunSession = startRun(config)
    let lastOld = noisyHold(s.state)
    let lastNew = projectPath(s.state, HOLD, ['core_inflation'], H)?.core_inflation?.holding[H] ?? NaN
    for (let m = 1; m <= Math.min(40, config.meetingCount) && s.outcome.status === 'active'; m += 1) {
      const full = toolkitPackage(s, institution, difficulty)
      const pkg: PolicyPackage = { actions: full.actions.filter((a) => a.instrument === 'policy_rate'), communication: null }
      const r = submitMeeting(s, pkg)
      if (!r.ok) break
      const prev = s
      s = r.session
      if (s.outcome.status !== 'active') break
      const o = noisyHold(s.state)
      const n = projectPath(s.state, HOLD, ['core_inflation'], H)?.core_inflation?.holding[H] ?? NaN
      const quiet = s.majorEvent === null && s.minorEvents.length === 0
      // What the decision itself did to the figure is not instability: it is
      // taken out, so what is left is what moved it without a decision.
      const moved = holdForecastShift(prev.state, pkg, s.state, 'core_inflation', H)?.move ?? 0
      old.all.push(Math.abs(o - lastOld - moved))
      now.all.push(Math.abs(n - lastNew - moved))
      if (quiet) {
        old.quiet.push(Math.abs(o - lastOld - moved))
        now.quiet.push(Math.abs(n - lastNew - moved))
      }
      const rise = (pkg.actions[0]?.magnitude ?? 0) > 0
      if (rise) {
        rises += 1
        if (o > lastOld + 0.05) oldUp += 1
        if (n > lastNew + 0.05) {
          newUp += 1
          const shift = holdForecastShift(prev.state, pkg, s.state, 'core_inflation', H)
          if (shift !== null && shift.move <= 0 && shift.news > 0) newUpByNews += 1
        }
      }
      lastOld = o
      lastNew = n
    }
  }
  const f = (x: number) => x.toFixed(2).padStart(6)
  console.log(
    `${bucket.padEnd(12)} ${String(now.all.length).padStart(8)} |    ${f(mean(old.all))} ${f(mean(old.quiet))} |    ${f(mean(now.all))} ${f(mean(now.quiet))} | ${String(rises).padStart(5)} ${String(oldUp).padStart(6)} ${String(newUp).padStart(7)} ${String(newUpByNews).padStart(8)}`,
  )
}
