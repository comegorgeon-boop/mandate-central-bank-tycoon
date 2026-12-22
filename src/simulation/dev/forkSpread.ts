/**
 * How far apart the decisive fork's answers land (testers rounds 8–10: "all
 * three options show the same bar"). Plays medium and easy mandates with the
 * competent rule and, at every fork, prints the three outcomes.
 *
 * Run with: npx tsx src/simulation/dev/forkSpread.ts [seeds]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting } from '../replay/replayRun.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import { decisiveFork } from '../policy/toolOffers.ts'
import type { Difficulty, Institution } from '../types/core.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process
const SEEDS = Number(process.argv[2] ?? 12)
for (const [institution, difficulty] of [['fed', 'easy'], ['fed', 'medium'], ['ecb', 'medium']] as [Institution, Difficulty][]) {
  let forks = 0
  let flat = 0
  const lines: string[] = []
  for (let s = 0; s < SEEDS; s += 1) {
    let session = startRun(createRunConfig({ institution, difficulty, seed: `fork-${s}`, simulationVersion: SIMULATION_VERSION }))
    for (let m = 0; m < 64 && session.outcome.status === 'active'; m += 1) {
      const fork = decisiveFork(session, 0)
      if (fork !== null) {
        forks += 1
        const outs = fork.options.map((o) => o.outcome)
        const spread = Math.max(...outs) - Math.min(...outs)
        if (spread < 10 ** -fork.decimals) flat += 1
        if (lines.length < 6) lines.push(`  ${fork.eventId} now ${fork.now.toFixed(2)} → ${fork.options.map((o) => `${o.id} ${o.outcome.toFixed(fork.decimals + 1)} (core ${o.later.core.toFixed(2)}, u ${o.later.unemployment.toFixed(2)})`).join(' · ')}`)
      }
      const r = submitMeeting(session, toolkitPackage(session, institution, difficulty))
      if (!r.ok) break
      session = r.session
    }
  }
  console.log(`${institution}/${difficulty}: ${forks} forks, ${flat} with outcomes equal at the printed decimals`)
  for (const line of lines) console.log(line)
}
