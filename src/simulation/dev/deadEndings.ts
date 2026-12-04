/**
 * How close does each ending come to firing?
 *
 *     npx tsx src/simulation/dev/deadEndings.ts
 *
 * For every bucket and every chair of the soak (wreckers included), the
 * longest run of consecutive failing meetings each condition reached, against
 * the run it needs. An ending whose best run is short of its need under every
 * chair, including the ones that drive the dial into the wall, is dead — and
 * the soak test (`src/soak/soak.test.ts`) is what keeps it from coming back.
 */
import { createRunConfig } from '../engine/initialState.ts'
import { playRun } from '../replay/replayRun.ts'
import { SIMULATION_VERSION } from '../version.ts'
import { allBuckets, bucketName, chairPackage, POLICIES } from '../../soak/soak.ts'
import { getDifficulty } from '../config/difficulty.ts'
import { thresholdsFor } from '../scenarios/scenarios.ts'

const WATCHED = ['deflation_spiral', 'depression', 'fragmentation_crisis', 'loss_of_monetary_control'] as const
const NEED_KEY: Record<string, string> = {
  deflation_spiral: 'deflationSpiral',
  depression: 'depression',
  fragmentation_crisis: 'fragmentationCrisis',
  loss_of_monetary_control: 'lossOfMonetaryControl',
}

for (const bucket of allBuckets()) {
  const best: Record<string, { held: number; who: string; end: string }> = {}
  let need: Record<string, number> = {}
  for (const policy of POLICIES) {
    for (let index = 0; index < 20; index += 1) {
      const seed = `dead-${policy}-${index}`
      const config = createRunConfig({
        institution: bucket.institution,
        difficulty: bucket.difficulty,
        seed,
        simulationVersion: SIMULATION_VERSION,
        scenario: bucket.scenario ?? undefined,
      })
      const thresholds = thresholdsFor(config) as unknown as Record<string, { meetingsToFail: number }>
      const patience = getDifficulty(config.difficulty).breachPatience
      need = Object.fromEntries(WATCHED.map((id) => [id, thresholds[NEED_KEY[id]].meetingsToFail + patience]))
      const held: Record<string, number> = {}
      const session = playRun(config, (current) => {
        for (const id of WATCHED) {
          held[id] = Math.max(held[id] ?? 0, current.outcome.breachCounters[id] ?? 0)
        }
        return chairPackage(policy, current, config, seed)
      })
      for (const id of WATCHED) {
        held[id] = Math.max(held[id] ?? 0, session.outcome.breachCounters[id] ?? 0)
        if ((best[id]?.held ?? -1) < held[id]) {
          best[id] = { held: held[id], who: policy, end: session.outcome.triggered ?? 'completed' }
        }
      }
    }
  }
  console.log(
    bucketName(bucket).padEnd(24),
    WATCHED.map((id) => `${id.split('_')[0].slice(0, 5)} ${best[id]?.held ?? 0}/${need[id]} (${best[id]?.who}→${best[id]?.end})`).join('  '),
  )
}
