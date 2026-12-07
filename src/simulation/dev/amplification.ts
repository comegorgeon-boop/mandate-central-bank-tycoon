/**
 * What one decision does, and what one meeting can do, under `EFFECT_GAIN`
 * (config/amplification.ts; QUESTIONS #54).
 *
 * 1. **The lever.** The same seeds twice: a +100 bp move at the first meeting
 *    against none, both arms holding afterwards, so the difference is the
 *    move and nothing else. Core inflation and
 *    unemployment 8 meetings out, by institution and difficulty.
 * 2. **Control.** Under the staff rule: the largest change any one meeting
 *    made to core inflation and to unemployment, and the share of mandates
 *    that ended early. Then the biggest single move the ladder allows, once,
 *    from the opening — does one meeting blow the economy up?
 *
 * Run with: npx tsx src/simulation/dev/amplification.ts [seeds]
 * (set `EFFECT_GAIN` to 1 to read the game as it was).
 */
import { SIMULATION_VERSION } from '../version.ts'
import { EFFECT_GAIN } from '../config/amplification.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting } from '../replay/replayRun.ts'
import { getInstrument, getInstrumentRange } from '../config/instruments.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import type { Difficulty, Institution } from '../types/core.ts'
import type { PolicyPackage } from '../types/policy.ts'
import type { RunSession } from '../replay/replayRun.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process
const SEEDS = Number(process.argv[2] ?? 20)
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)

function move(bp: number): PolicyPackage {
  return { actions: bp === 0 ? [] : [{ instrument: 'policy_rate', magnitude: bp }], communication: null }
}

function play(institution: Institution, difficulty: Difficulty, seed: number, first: (s: RunSession) => PolicyPackage, meetings: number, then: 'staff' | 'hold' = 'staff') {
  const config = createRunConfig({ institution, difficulty, seed: `amplify-${seed}`, simulationVersion: SIMULATION_VERSION })
  let s = startRun(config)
  const path: Array<{ core: number; unemployment: number }> = [{ core: s.state.latent.inflationCore, unemployment: s.state.latent.unemployment }]
  for (let m = 0; m < meetings; m += 1) {
    const r = submitMeeting(s, m === 0 ? first(s) : then === 'hold' ? move(0) : toolkitPackage(s, institution, difficulty))
    if (!r.ok) throw new Error(JSON.stringify(r).slice(0, 300))
    s = r.session
    path.push({ core: s.state.latent.inflationCore, unemployment: s.state.latent.unemployment })
    if (s.outcome.status !== 'active') break
  }
  return { s, path }
}

console.log(`\nEFFECT_GAIN = ${EFFECT_GAIN}, ${SEEDS} seeds`)
console.log('                     +100 bp then hold, 8 meetings out      staff rule                                largest single move, once')
console.log('                     core      unemp.                         max |Δcore|  max |Δunemp|  ended     bp    peak unemp.  ended')
for (const institution of ['fed', 'ecb'] as const) {
  for (const difficulty of ['easy', 'medium', 'hard'] as const) {
    const dCore: number[] = []
    const dU: number[] = []
    const jumpCore: number[] = []
    const jumpU: number[] = []
    let ended = 0
    let endedBig = 0
    const peakBig: number[] = []
    const range = getInstrumentRange(getInstrument('policy_rate')!, difficulty)
    for (let seed = 0; seed < SEEDS; seed += 1) {
      const base = play(institution, difficulty, seed, (s) => toolkitPackage(s, institution, difficulty), 24)
      const still = play(institution, difficulty, seed, () => move(0), 8, 'hold')
      const hike = play(institution, difficulty, seed, () => move(100), 8, 'hold')
      if (still.path.length > 8 && hike.path.length > 8) {
        dCore.push(hike.path[8].core - still.path[8].core)
        dU.push(hike.path[8].unemployment - still.path[8].unemployment)
      }
      for (let i = 1; i < base.path.length; i += 1) {
        jumpCore.push(Math.abs(base.path[i].core - base.path[i - 1].core))
        jumpU.push(Math.abs(base.path[i].unemployment - base.path[i - 1].unemployment))
      }
      if (base.s.outcome.status === 'failed') ended += 1
      const big = play(institution, difficulty, seed, () => move(range.max), 24)
      peakBig.push(Math.max(...big.path.map((p) => p.unemployment)))
      if (big.s.outcome.status === 'failed') endedBig += 1
    }
    const f = (x: number, w = 9) => x.toFixed(2).padStart(w)
    console.log(
      `${institution}/${difficulty}`.padEnd(18) +
        `${f(mean(dCore))}${f(mean(dU))}                      ${f(Math.max(...jumpCore), 11)}${f(Math.max(...jumpU), 13)}   ${String(ended).padStart(3)}/${SEEDS}  ${String(range.max).padStart(5)} ${f(mean(peakBig), 10)}  ${String(endedBig).padStart(5)}/${SEEDS}`,
    )
  }
}
