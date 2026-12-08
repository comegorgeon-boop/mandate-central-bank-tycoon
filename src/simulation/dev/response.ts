/**
 * How the economy answers a sustained ±200 bp move (QUESTIONS #62).
 *
 * Three arms on the same seed: hold the opening rate for ever, move +200 bp
 * at the first meeting and hold there, move −200 bp and hold there. The
 * difference between arms is the rate and nothing else (same shocks). Read
 * at meetings 4, 8, 16, 24, 32: core inflation, unemployment, the output gap,
 * five-year expectations, the anchor, credibility.
 *
 * Run with: npx tsx src/simulation/dev/response.ts [fed/medium:SEED ...]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting } from '../replay/replayRun.ts'
import type { Difficulty, Institution } from '../types/core.ts'
import type { PolicyPackage } from '../types/policy.ts'
import type { RunSession } from '../replay/replayRun.ts'

const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2)
const cells =
  argv.length > 0
    ? argv
    : [
        'fed/medium:YCW8-E369',
        'ecb/medium:7JPU-PRKM',
        'fed/easy:R4NV-TQKL',
        'fed/medium:W4WX-6XBD',
        'fed/medium:RESP-1',
        'ecb/medium:RESP-2',
        'fed/hard:RESP-3',
        'ecb/easy:RESP-4',
      ]
const READ = [4, 8, 16, 24, 32]

function pkg(bp: number): PolicyPackage {
  return {
    actions: bp === 0 ? [] : [{ instrument: 'policy_rate', magnitude: bp }],
    communication: null,
  }
}

type Row = {
  m: number
  rate: number
  core: number
  u: number
  gap: number
  eS: number
  eL: number
  anc: number
  cred: number
}

function play(institution: Institution, difficulty: Difficulty, seed: string, bp: number): Row[] {
  const config = createRunConfig({ institution, difficulty, seed, simulationVersion: SIMULATION_VERSION })
  let s: RunSession = startRun(config)
  const rows: Row[] = []
  for (let m = 1; m <= 32; m += 1) {
    const r = submitMeeting(s, pkg(m === 1 ? bp : 0))
    if (!r.ok) break
    s = r.session
    const l = s.state.latent
    rows.push({
      m,
      rate: l.policyRate,
      core: l.inflationCore,
      u: l.unemployment,
      gap: l.outputGap,
      eS: l.expectedInflationShort,
      eL: l.expectedInflationLong,
      anc: l.anchoring,
      cred: l.credibility,
    })
    if (s.outcome.status !== 'active') break
  }
  return rows
}

const f = (x: number | undefined, d = 2) =>
  x === undefined || Number.isNaN(x) ? '     -' : x.toFixed(d).padStart(6)
const summary: Record<string, { core: number[]; u: number[] }> = { up: { core: [], u: [] }, down: { core: [], u: [] } }
for (const cell of cells) {
  const [id, seed] = cell.split(':')
  const [institution, difficulty] = id.split('/') as [Institution, Difficulty]
  const hold = play(institution, difficulty, seed, 0)
  const up = play(institution, difficulty, seed, 200)
  const down = play(institution, difficulty, seed, -200)
  console.log(`\n${cell}  (rows: hold ${hold.length}, +200 ${up.length}, -200 ${down.length})`)
  console.log(
    '  m  | hold  core     u   gap    eS    eL   anc  cred | +200 Δcore    Δu  Δgap   ΔeL  Δanc | -200 Δcore    Δu  Δgap   ΔeL  Δanc',
  )
  for (const m of READ) {
    const h = hold[m - 1]
    if (!h) continue
    const a = up[m - 1]
    const b = down[m - 1]
    const d = (x: Row | undefined, k: keyof Row) => (x ? x[k] - h[k] : undefined)
    if (m === 16) {
      if (a) { summary.up.core.push(a.core - h.core); summary.up.u.push(a.u - h.u) }
      if (b) { summary.down.core.push(b.core - h.core); summary.down.u.push(b.u - h.u) }
    }
    console.log(
      `  ${String(m).padStart(2)} |     ${f(h.core)}${f(h.u)}${f(h.gap)}${f(h.eS)}${f(h.eL)}${f(h.anc)}${f(h.cred, 0)} |     ${f(d(a, 'core'))}${f(d(a, 'u'))}${f(d(a, 'gap'))}${f(d(a, 'eL'))}${f(d(a, 'anc'))} |     ${f(d(b, 'core'))}${f(d(b, 'u'))}${f(d(b, 'gap'))}${f(d(b, 'eL'))}${f(d(b, 'anc'))}`,
    )
  }
}
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)
console.log(
  `\nMean at meeting 16 over the cells above: +200 → core ${mean(summary.up.core).toFixed(2)}, unemployment ${mean(summary.up.u).toFixed(2)}; -200 → core ${mean(summary.down.core).toFixed(2)}, unemployment ${mean(summary.down.u).toFixed(2)}`,
)

// The same on 20 plain seeds per bucket, every arm alive at the reading.
console.log('\nbucket        n8  +200@8 core   u   eL  anc | -200@8 core   u   eL  anc |  n16 +200@16 core   u  anc | -200@16 core   u  anc')
for (const bucket of ['fed/easy', 'ecb/easy', 'fed/medium', 'ecb/medium', 'fed/hard', 'ecb/hard']) {
  const [institution, difficulty] = bucket.split('/') as [Institution, Difficulty]
  const at: Record<number, { up: Row[]; down: Row[]; hold: Row[] }> = { 8: { up: [], down: [], hold: [] }, 16: { up: [], down: [], hold: [] } }
  for (let k = 0; k < 20; k += 1) {
    const seed = `RESP-${k}`
    const hold = play(institution, difficulty, seed, 0)
    const up = play(institution, difficulty, seed, 200)
    const down = play(institution, difficulty, seed, -200)
    for (const m of [8, 16]) {
      if (hold[m - 1] && up[m - 1] && down[m - 1]) {
        at[m].hold.push(hold[m - 1]); at[m].up.push(up[m - 1]); at[m].down.push(down[m - 1])
      }
    }
  }
  const d = (m: number, arm: 'up' | 'down', k: keyof Row) => mean(at[m][arm].map((r, i) => r[k] - at[m].hold[i][k]))
  const g = (x: number) => x.toFixed(2).padStart(6)
  console.log(`${bucket.padEnd(12)} ${String(at[8].hold.length).padStart(3)}      ${g(d(8, 'up', 'core'))}${g(d(8, 'up', 'u'))}${g(d(8, 'up', 'eL'))}${g(d(8, 'up', 'anc'))} |      ${g(d(8, 'down', 'core'))}${g(d(8, 'down', 'u'))}${g(d(8, 'down', 'eL'))}${g(d(8, 'down', 'anc'))} | ${String(at[16].hold.length).padStart(3)}       ${g(d(16, 'up', 'core'))}${g(d(16, 'up', 'u'))}${g(d(16, 'up', 'anc'))} |       ${g(d(16, 'down', 'core'))}${g(d(16, 'down', 'u'))}${g(d(16, 'down', 'anc'))}`)
}
