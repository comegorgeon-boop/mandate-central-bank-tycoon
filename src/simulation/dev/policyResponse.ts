/**
 * The policy-response table (QUESTIONS #66).
 *
 * Per seed, three arms from the same opening: hold the opening rate for ever,
 * +100 bp at the first meeting and held there, +200 bp held there. The engine
 * alone: no events (they are drawn on the state and would differ between
 * arms), no end conditions (a mandate that ends would leave the arm), the
 * same random draws in every arm, so the difference is the rate and nothing
 * else. Read at 4, 8 and 16 meetings: core inflation (without energy),
 * unemployment, one-year expectations and the anchor, split by the seed's
 * hidden anchor (robust under 1, fragile over 1.5).
 *
 * Also the hold baseline itself: how far core drifts in 16 meetings with the
 * rate never moved, and which part of the Phillips curve's target carries it.
 *
 * Run with: npx tsx src/simulation/dev/policyResponse.ts [seeds=20]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createInitialState, createRunConfig } from '../engine/initialState.ts'
import { applyPolicyPackage } from '../engine/applyPolicyPackage.ts'
import { advanceTrueState } from '../engine/advanceTrueState.ts'
import { anchorFragilityOf } from '../scenarios/scenarios.ts'
import type { Difficulty, Institution } from '../types/core.ts'
import type { SimulationState } from '../types/state.ts'

const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2)
const SEEDS = Number(argv[0] ?? 20)
const READ = [4, 8, 16] as const
const ARMS = [0, 100, 200] as const

type Row = { core: number; u: number; eS: number; anc: number; energy: number }

function play(state0: SimulationState, bp: number): Row[] {
  let s = state0
  const rows: Row[] = []
  for (let m = 1; m <= 16; m += 1) {
    const applied = applyPolicyPackage(s, {
      actions: m === 1 && bp !== 0 ? [{ instrument: 'policy_rate', magnitude: bp }] : [],
      communication: null,
    })
    if (!applied.ok) throw new Error(`rejected at ${m}`)
    s = advanceTrueState(applied.state)
    const l = s.latent
    rows.push({ core: l.inflationCore, u: l.unemployment, eS: l.expectedInflationShort, anc: l.anchoring, energy: l.inflationHeadline - l.inflationCore })
  }
  return rows
}

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)
const g = (x: number) => (x >= 0 ? '+' : '') + x.toFixed(2)

console.log(`seeds per bucket: ${SEEDS}; Δ against hold, same draws, no events, no end conditions`)
console.log('bucket          anchor   n |  +100: core@4  @8  @16 |  u@4  @8  @16 |  +200: core@4  @8  @16 |  u@4  @8  @16 | anc@16 +200 | hold: core 0→16, eS-2@16, energy@16')
for (const bucket of ['fed/easy', 'ecb/easy', 'fed/medium', 'ecb/medium', 'fed/hard', 'ecb/hard']) {
  const [institution, difficulty] = bucket.split('/') as [Institution, Difficulty]
  const groups: Record<string, { d: Record<number, Row[][]>; hold: Row[][] }> = {}
  for (let k = 0; k < SEEDS; k += 1) {
    const config = createRunConfig({ institution, difficulty, seed: `PR-${k}`, simulationVersion: SIMULATION_VERSION })
    const frag = anchorFragilityOf(config)
    const kind = difficulty === 'easy' ? 'all' : frag < 1 ? 'robust' : frag > 1.5 ? 'fragile' : 'middle'
    const state0 = createInitialState(config)
    const arms = ARMS.map((bp) => play(state0, bp))
    const grp = (groups[kind] ??= { d: { 100: [], 200: [] }, hold: [] })
    grp.hold.push(arms[0]!)
    grp.d[100]!.push(arms[1]!.map((r, i) => ({ core: r.core - arms[0]![i]!.core, u: r.u - arms[0]![i]!.u, eS: r.eS - arms[0]![i]!.eS, anc: r.anc - arms[0]![i]!.anc, energy: 0 })))
    grp.d[200]!.push(arms[2]!.map((r, i) => ({ core: r.core - arms[0]![i]!.core, u: r.u - arms[0]![i]!.u, eS: r.eS - arms[0]![i]!.eS, anc: r.anc - arms[0]![i]!.anc, energy: 0 })))
  }
  for (const [kind, grp] of Object.entries(groups)) {
    const at = (bp: number, key: keyof Row) => READ.map((m) => g(mean(grp.d[bp]!.map((rows) => rows[m - 1]![key])))).join(' ')
    const h0 = mean(grp.hold.map((r) => r[0]!.core))
    const h16 = mean(grp.hold.map((r) => r[15]!.core))
    console.log(
      `${bucket.padEnd(14)} ${kind.padEnd(8)} ${String(grp.hold.length).padStart(3)} | ${at(100, 'core')} | ${at(100, 'u')} | ${at(200, 'core')} | ${at(200, 'u')} | ${g(mean(grp.d[200]!.map((r) => r[15]!.anc)))} | ${h0.toFixed(2)}→${h16.toFixed(2)}, ${g(mean(grp.hold.map((r) => r[15]!.eS - 2)))}, ${g(mean(grp.hold.map((r) => r[15]!.energy)))}`,
    )
  }
}
