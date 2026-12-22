/**
 * What the drawn drift costs a meeting screen (QUESTIONS #77): milliseconds
 * for one state, the cockpit asking once per meeting (memoised).
 *
 * Run with: npx tsx src/simulation/dev/drawnCost.ts
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun } from '../replay/replayRun.ts'
import { drawnDrift } from '../policy/drawnDrift.ts'

for (const [institution, difficulty] of [['ecb', 'medium'], ['fed', 'medium'], ['fed', 'easy'], ['ecb', 'hard']] as const) {
  const s = startRun(createRunConfig({ institution, difficulty, seed: `cost-${institution}`, simulationVersion: SIMULATION_VERSION }))
  const t = performance.now()
  drawnDrift(s.state, 16)
  console.log(`${institution}/${difficulty}: ${(performance.now() - t).toFixed(0)} ms`)
}
