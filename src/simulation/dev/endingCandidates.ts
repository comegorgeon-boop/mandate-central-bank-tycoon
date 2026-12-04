/**
 * Candidate thresholds for an ending, measured before any is chosen.
 *
 *     npx tsx src/simulation/dev/endingCandidates.ts
 *
 * The share of mandates in which each candidate would have held for its run
 * of consecutive meetings, under each chair of the soak. Re-read from history,
 * so it slightly overstates (a mandate that would have ended earlier is still
 * counted to its real end) — the calibration this informs is then checked by
 * the soak itself. The council_lost repair (QUESTIONS #23) is the precedent:
 * a good ending is never under competence, sometimes under neglect, often
 * under the wreckers.
 */
import { createRunConfig } from '../engine/initialState.ts'
import { playRun } from '../replay/replayRun.ts'
import { SIMULATION_VERSION } from '../version.ts'
import { allBuckets, bucketName, chairPackage, POLICIES, type Bucket } from '../../soak/soak.ts'
import { getDifficulty } from '../config/difficulty.ts'
import type { LatentState } from '../types/state.ts'

interface Candidate {
  readonly name: string
  readonly buckets: (b: Bucket) => boolean
  readonly run: number
  readonly holds: (l: LatentState, leniency: number) => boolean
}

const ecb = (b: Bucket) => b.institution === 'ecb'
const CANDIDATES: readonly Candidate[] = [
  { name: 'frag > 400·len ×2', buckets: (b) => ecb(b) && b.scenario === null, run: 2, holds: (l, k) => l.fragmentation > 400 * k },
  { name: 'frag > 450·len ×2', buckets: (b) => ecb(b) && b.scenario === null, run: 2, holds: (l, k) => l.fragmentation > 450 * k },
  { name: 'euro: frag > 480 ×3', buckets: (b) => b.scenario === 'euro_crisis_2010', run: 3, holds: (l) => l.fragmentation > 480 },
  { name: 'euro: frag > 450 ×3', buckets: (b) => b.scenario === 'euro_crisis_2010', run: 3, holds: (l) => l.fragmentation > 450 },
  { name: 'anch < .25 & miss>2 ×3', buckets: (b) => b.scenario === null, run: 3, holds: (l) => l.anchoring < 0.25 && Math.abs(l.expectedInflationLong - 2) > 2 },
  { name: 'anch < .20 & miss>1.5 ×3', buckets: (b) => b.scenario === null, run: 3, holds: (l) => l.anchoring < 0.2 && Math.abs(l.expectedInflationLong - 2) > 1.5 },
  { name: '1929 dep g<-15 u>10 ×6', buckets: (b) => b.scenario === 'great_contraction_1929', run: 6, holds: (l) => l.outputGap < -15 && l.unemployment - l.naturalUnemployment > 10 },
  { name: '1929 dep g<-14 u>9 ×6', buckets: (b) => b.scenario === 'great_contraction_1929', run: 6, holds: (l) => l.outputGap < -14 && l.unemployment - l.naturalUnemployment > 9 },
  { name: '1929 defl i<-10 & e<0 ×4', buckets: (b) => b.scenario === 'great_contraction_1929', run: 4, holds: (l) => l.inflationHeadline < -10 && l.expectedInflationLong < 0 },
  { name: '1929 defl i<-9 & e<0 ×4', buckets: (b) => b.scenario === 'great_contraction_1929', run: 4, holds: (l) => l.inflationHeadline < -9 && l.expectedInflationLong < 0 },
]

for (const candidate of CANDIDATES) {
  const shares: string[] = []
  for (const policy of POLICIES) {
    let hit = 0
    let total = 0
    for (const bucket of allBuckets().filter(candidate.buckets)) {
      const leniency = getDifficulty(bucket.difficulty).thresholdLeniency
      for (let index = 0; index < 30; index += 1) {
        const seed = `cand-${policy}-${index}`
        const config = createRunConfig({
          institution: bucket.institution,
          difficulty: bucket.difficulty,
          seed,
          simulationVersion: SIMULATION_VERSION,
          scenario: bucket.scenario ?? undefined,
        })
        const session = playRun(config, (current) => chairPackage(policy, current, config, seed))
        let streak = 0
        let fired = false
        for (const snapshot of session.state.history) {
          streak = candidate.holds(snapshot.latent, leniency) ? streak + 1 : 0
          if (streak >= candidate.run) fired = true
        }
        total += 1
        if (fired) hit += 1
        void bucketName
      }
    }
    shares.push(`${policy} ${((hit / total) * 100).toFixed(0)}%`)
  }
  console.log(candidate.name.padEnd(28), shares.join('  '))
}
