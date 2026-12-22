/**
 * Bond buying against a rate cut (tester round 10, QUESTIONS #73): does a
 * fall in long rates reach demand as a fall in the short rate does?
 *
 * Per bucket and seed, four arms from the same opening, the engine alone (no
 * events, same draws): hold; −25 bp at meeting 1; bond buying at 3 % of GDP a
 * year from meeting 1 (standing); bond buying in stressed markets (banking
 * stress pushed to 70 at the opening). Δ against hold at 2, 4, 8 and 16
 * meetings: ten-year yield, credit spread, core, unemployment.
 *
 * Run with: npx tsx src/simulation/dev/qeVsRate.ts [seeds=8]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createInitialState, createRunConfig } from '../engine/initialState.ts'
import { applyPolicyPackage } from '../engine/applyPolicyPackage.ts'
import { advanceTrueState } from '../engine/advanceTrueState.ts'
import { getSeries } from '../observation/series.ts'
import type { Difficulty, Institution } from '../types/core.ts'
import type { PolicyAction } from '../types/policy.ts'
import type { SimulationState } from '../types/state.ts'

const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2)
const SEEDS = Number(argv[0] ?? 8)
const READ = [2, 4, 8, 16] as const
const long = getSeries('long_rate')!

type Row = { long: number; spread: number; core: number; u: number }

function play(state0: SimulationState, first: readonly PolicyAction[]): Row[] {
  let s = state0
  const rows: Row[] = []
  for (let m = 1; m <= 16; m += 1) {
    const applied = applyPolicyPackage(s, { actions: m === 1 ? first : [], communication: null })
    if (!applied.ok) throw new Error(`rejected at ${m}: ${JSON.stringify(applied)}`)
    s = advanceTrueState(applied.state)
    const l = s.latent
    rows.push({ long: long.read(l), spread: l.creditSpread, core: l.inflationCore, u: l.unemployment })
  }
  return rows
}

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)
const g = (x: number) => (x >= 0 ? '+' : '') + x.toFixed(2)

const ARMS: readonly [string, readonly PolicyAction[], boolean][] = [
  ['cut 25', [{ instrument: 'policy_rate', magnitude: -25 }], false],
  ['QE 3 calm', [{ instrument: 'asset_purchases', magnitude: 3 }], false],
  ['QE 3 stress', [{ instrument: 'asset_purchases', magnitude: 3 }], true],
]

for (const bucket of ['fed/medium', 'ecb/medium', 'fed/hard', 'ecb/hard']) {
  const [institution, difficulty] = bucket.split('/') as [Institution, Difficulty]
  const acc: Record<string, Row[][]> = {}
  for (let k = 0; k < SEEDS; k += 1) {
    const config = createRunConfig({ institution, difficulty, seed: `QE-${k}`, simulationVersion: SIMULATION_VERSION })
    const calm = createInitialState(config)
    const stressed: SimulationState = { ...calm, latent: { ...calm.latent, bankingStress: 70, marketVolatility: 40 } }
    for (const [name, first, stress] of ARMS) {
      const base = stress ? stressed : calm
      const hold = play(base, [])
      const arm = play(base, first)
      ;(acc[name] ??= []).push(arm.map((r, i) => ({ long: r.long - hold[i]!.long, spread: r.spread - hold[i]!.spread, core: r.core - hold[i]!.core, u: r.u - hold[i]!.u })))
    }
  }
  console.log(bucket)
  for (const [name, rows] of Object.entries(acc)) {
    const at = (key: keyof Row) => READ.map((m) => g(mean(rows.map((r) => r[m - 1]![key])))).join(' ')
    console.log(`  ${name.padEnd(12)} 10y ${at('long')} | spread ${at('spread')} | core ${at('core')} | u ${at('u')}`)
  }
}
