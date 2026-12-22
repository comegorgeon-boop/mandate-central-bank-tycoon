/**
 * Do markets lean toward rises? (QUESTIONS #77)
 *
 * Round 11's strategist read "markets expect +72 / +55 / +67 / +68 / +71 bp"
 * at meeting after meeting, so every hold was a surprise and nerves climbed.
 * This plays the competent toolkit chair and the taylor-like hand chair and
 * prints, per bucket: the mean move markets priced for the meeting
 * (`pricedMoveBp`, as the desk prints it), the mean move made, the mean
 * surprise (made − priced), the share of meetings priced at a rise of 25 bp
 * or more, and the share of meetings where the chair's move was a surprise of
 * 25 bp or more. Energy's part is printed beside it: the mean headline −
 * core gap, since the markets' benchmark reads headline.
 *
 * Run with: npx tsx src/simulation/dev/marketLean.ts [seeds]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import { pricedMoveBp } from '../../features/meeting/surprise.ts'
import { ratePackage } from '../../features/meeting/cockpit/readings.ts'
import { taylorMove } from './forecastTrace.ts'
import type { Difficulty, Institution } from '../types/core.ts'
import type { PolicyPackage } from '../types/policy.ts'

const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2)
const SEEDS = Number(argv[0] ?? 16)
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)
const share = (xs: boolean[]) => `${Math.round((100 * xs.filter(Boolean).length) / Math.max(1, xs.length))} %`

for (const [institution, difficulty] of [['fed', 'medium'], ['ecb', 'medium'], ['fed', 'easy'], ['fed', 'hard']] as [Institution, Difficulty][]) {
  for (const who of ['toolkit', 'taylor'] as const) {
    const priced: number[] = []
    const made: number[] = []
    const energy: number[] = []
    for (let s = 0; s < SEEDS; s += 1) {
      let session: RunSession = startRun(createRunConfig({ institution, difficulty, seed: `lean-${s}`, simulationVersion: SIMULATION_VERSION }))
      for (let m = 0; m < 64 && session.outcome.status === 'active'; m += 1) {
        const pkg: PolicyPackage = who === 'taylor' ? ratePackage(taylorMove(session)) : toolkitPackage(session, institution, difficulty)
        const p = pricedMoveBp(session)
        const move = Math.round((pkg.actions.find((a) => a.instrument === 'policy_rate')?.magnitude ?? 0))
        if (p !== null && m > 0) {
          priced.push(p)
          made.push(move)
          energy.push(session.state.latent.inflationHeadline - session.state.latent.inflationCore)
        }
        const r = submitMeeting(session, pkg)
        if (!r.ok) break
        session = r.session
      }
    }
    const surprise = made.map((m, i) => m - priced[i]!)
    console.log(`${institution}/${difficulty} ${who.padEnd(7)} n ${priced.length}: priced ${mean(priced).toFixed(0)} bp, made ${mean(made).toFixed(0)} bp, surprise ${mean(surprise).toFixed(0)} bp; priced a rise ≥25: ${share(priced.map((p) => p >= 25))}, a cut ≤−25: ${share(priced.map((p) => p <= -25))}; |surprise| ≥25: ${share(surprise.map((x) => Math.abs(x) >= 25))}; energy ${mean(energy).toFixed(2)} pt`)
  }
}
