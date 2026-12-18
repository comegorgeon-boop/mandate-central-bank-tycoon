/**
 * Core inflation's meeting-to-meeting noise against the player's effect
 * (QUESTIONS #68, tester round 8).
 *
 * The complaint: "Your policy: 0.1 pt" stood still through 100 bp of cuts,
 * zero rates and the bond desk while the core figure on the desk went
 * 0.1 → 1.3 → … → 2.3 → 1.0 in six-week steps. A core measure does not swing
 * a point a meeting; if the game's does, the player's effect is buried under
 * it and no screen can make it visible.
 *
 * Per bucket, over N seeds, a full mandate under the staff's rate rule, with
 * the "doing nothing" arm advanced in lockstep (the screens' own arm,
 * `features/game/counterfactualRun.ts`). Printed:
 * - **print**: mean |Δ| of the published core figure, meeting to meeting (what
 *   the desk shows), and its p90;
 * - **latent**: the same on the model's own core (no measurement);
 * - **meas**: the measurement part alone (print − latent, its mean |Δ|);
 * - **effect@8 / @16**: mean |core − doing nothing's core| at meeting 8 / 16;
 * - **ratio**: effect@8 over print noise — how many meetings of noise the
 *   player's whole effect is worth;
 * - **noise source** for the latent part: the mean |Δ| of the Phillips
 *   target's supply term against its expectations term.
 *
 * Run with: npx tsx src/simulation/dev/coreNoise.ts [seeds=8]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import { PHILLIPS } from '../config/model.ts'
import { advanceArms, openArms, type CounterfactualArms } from '../../features/game/counterfactualRun.ts'
import type { Difficulty, Institution } from '../types/core.ts'
import type { ScenarioId } from '../types/scenario.ts'
import type { PolicyPackage } from '../types/policy.ts'

const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2)
const SEEDS = Number(argv[0] ?? 8)

const BUCKETS: readonly string[] = [
  'fed/easy',
  'ecb/easy',
  'fed/medium',
  'ecb/medium',
  'fed/hard',
  'ecb/hard',
  'scenario:euro_crisis_2010',
  'scenario:lehman_2008',
  'scenario:transitory_ecb_2021',
]

function configFor(bucket: string, seed: string) {
  if (bucket.startsWith('scenario:')) {
    return createRunConfig({
      institution: 'ecb',
      difficulty: 'medium',
      seed,
      simulationVersion: SIMULATION_VERSION,
      scenario: bucket.slice(9) as ScenarioId,
    })
  }
  const [institution, difficulty] = bucket.split('/') as [Institution, Difficulty]
  return createRunConfig({ institution, difficulty, seed, simulationVersion: SIMULATION_VERSION })
}

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)
const p90 = (xs: readonly number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(s.length * 0.9))] ?? NaN
}
const f = (x: number, w = 6) => (Number.isFinite(x) ? x.toFixed(2) : '-').padStart(w)

function printed(s: RunSession): number | null {
  const v = s.observation.indicators.core_inflation?.value
  return typeof v === 'number' ? v : null
}

console.log(`coreNoise: ${SEEDS} seeds a bucket, staff rate rule, Δ per meeting`)
console.log('bucket                         print  p90  latent  meas | effect@8 @16 | ratio | supplyΔ  expΔ')
for (const bucket of BUCKETS) {
  const dPrint: number[] = []
  const dLatent: number[] = []
  const dMeas: number[] = []
  const dSupply: number[] = []
  const dExp: number[] = []
  const eff8: number[] = []
  const eff16: number[] = []
  for (let k = 0; k < SEEDS; k += 1) {
    const config = configFor(bucket, `CN-${k}`)
    const institution = config.institution
    const difficulty = config.difficulty
    let s = startRun(config)
    let arms: CounterfactualArms = openArms(s)
    let lastPrint: number | null = printed(s)
    let lastLatent = s.state.latent.inflationCore
    let lastMeas: number | null = null
    let lastSupply = PHILLIPS.supplyDirect * s.state.latent.supplyShock
    let lastExp = s.state.latent.expectedInflationShort
    for (let m = 1; m <= config.meetingCount; m += 1) {
      const full = toolkitPackage(s, institution, difficulty)
      const pkg: PolicyPackage = { actions: full.actions, communication: null }
      const r = submitMeeting(s, pkg)
      if (!r.ok) {
        const h = submitMeeting(s, { actions: [], communication: null })
        if (!h.ok) break
        arms = advanceArms(arms, s, h.session, { actions: [], communication: null })
        s = h.session
      } else {
        arms = advanceArms(arms, s, r.session, pkg)
        s = r.session
      }
      const l = s.state.latent
      const p = printed(s)
      if (p !== null && lastPrint !== null) dPrint.push(Math.abs(p - lastPrint))
      dLatent.push(Math.abs(l.inflationCore - lastLatent))
      // Measurement: the print against the truth of the period it describes.
      const obs = s.observation.indicators.core_inflation
      const period = obs === undefined ? undefined : s.state.meetingIndex - obs.publicationLagMeetings
      const truth = typeof period === 'number' ? s.state.history[period]?.latent.inflationCore : undefined
      const meas = p !== null && truth !== undefined ? p - truth : null
      if (meas !== null && lastMeas !== null) dMeas.push(Math.abs(meas - lastMeas))
      const supply = PHILLIPS.supplyDirect * l.supplyShock
      dSupply.push(Math.abs(supply - lastSupply))
      dExp.push(Math.abs(l.expectedInflationShort - lastExp))
      lastPrint = p
      lastLatent = l.inflationCore
      lastMeas = meas
      lastSupply = supply
      lastExp = l.expectedInflationShort
      const nothing = arms.everything
      if (nothing !== undefined) {
        if (m === 8) eff8.push(Math.abs(l.inflationCore - nothing.latent.inflationCore))
        if (m === 16) eff16.push(Math.abs(l.inflationCore - nothing.latent.inflationCore))
      }
      if (s.outcome.status !== 'active') break
    }
  }
  const noise = mean(dPrint)
  console.log(
    `${bucket.padEnd(30)}${f(noise)}${f(p90(dPrint), 5)}${f(mean(dLatent), 8)}${f(mean(dMeas))} | ${f(mean(eff8), 8)}${f(mean(eff16), 5)} | ${f(mean(eff8) / Math.max(1e-9, noise), 5)} | ${f(mean(dSupply), 7)}${f(mean(dExp))}`,
  )
}

// ---- Part two: what 100 bp buys, against the noise it must be seen through.
// Same seed, same events (the arm replays the real run's), −100 bp from
// meeting 1 (in steps of at most 50) and held, against holding. Core and
// unemployment Δ, to set beside the print noise above.
console.log('\n100 bp eased from meeting 1 and held, against holding (same draws, same events)')
console.log('bucket                         core@4    @8   @16 |  u@8   u@16')
for (const bucket of BUCKETS) {
  const at: Record<number, number[]> = { 4: [], 8: [], 16: [] }
  const uAt: Record<number, number[]> = { 8: [], 16: [] }
  for (let k = 0; k < SEEDS; k += 1) {
    const config = configFor(bucket, `CN-${k}`)
    let s = startRun(config)
    let arms: CounterfactualArms = openArms(s)
    let eased = 0
    for (let m = 1; m <= Math.min(16, config.meetingCount); m += 1) {
      const step = eased > -100 ? Math.max(-50, -100 - eased) : 0
      let pkg: PolicyPackage =
        step === 0 ? { actions: [], communication: null } : { actions: [{ instrument: 'policy_rate', magnitude: step }], communication: null }
      let r = submitMeeting(s, pkg)
      if (!r.ok) {
        pkg = { actions: [], communication: null }
        r = submitMeeting(s, pkg)
        if (!r.ok) break
      } else eased += step
      arms = advanceArms(arms, s, r.session, pkg)
      s = r.session
      const nothing = arms.everything
      if (nothing !== undefined && at[m] !== undefined) at[m].push(s.state.latent.inflationCore - nothing.latent.inflationCore)
      if (nothing !== undefined && uAt[m] !== undefined) uAt[m].push(s.state.latent.unemployment - nothing.latent.unemployment)
      if (s.outcome.status !== 'active') break
    }
  }
  const g = (x: number) => ((x >= 0 ? '+' : '') + x.toFixed(2)).padStart(6)
  console.log(`${bucket.padEnd(30)}${g(mean(at[4]))}${g(mean(at[8]))}${g(mean(at[16]))} | ${g(mean(uAt[8]))}${g(mean(uAt[16]))}`)
}
