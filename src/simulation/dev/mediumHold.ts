/**
 * Does competent play hold a medium mandate? (BRIEF, PHASE 2bis, point 7.)
 *
 * The player's complaint, measured earlier: competent play at ecb/medium was
 * revoked around meeting eleven. With medium made omniscient (no noise, no
 * publication lag, no revisions), it must hold the large majority of
 * mandates. Prints, per institution and difficulty, how many of 40 seeded
 * mandates competent play survives to the cap, the median tenure, and the
 * endings.
 *
 * Run with: npx tsx src/simulation/dev/mediumHold.ts [cap]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting } from '../replay/replayRun.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import type { Difficulty, Institution } from '../types/core.ts'

const SEEDS = 40
// Node's argv, read without the node types the app build does not carry.
const ARGV: readonly string[] = (globalThis as { process?: { argv: string[] } }).process?.argv ?? []
const CAP = Number(ARGV[2] ?? 32)

export function holdRate(institution: Institution, difficulty: Difficulty, seeds = SEEDS, cap = CAP) {
  const tenures: number[] = []
  const endings: Record<string, number> = {}
  const failedAt: string[] = []
  let held = 0
  for (let seed = 0; seed < seeds; seed += 1) {
    const config = createRunConfig({ institution, difficulty, seed: `hold-${seed}`, simulationVersion: SIMULATION_VERSION })
    let session = startRun(config)
    for (let meeting = 0; meeting < cap; meeting += 1) {
      const result = submitMeeting(session, toolkitPackage(session, institution, difficulty))
      if (!result.ok) break
      session = result.session
      if (session.outcome.status !== 'active') break
    }
    const status = session.outcome.status
    const reason = status === 'active' ? 'serving' : `${status}:${String(session.outcome.triggered)}`
    endings[reason] = (endings[reason] ?? 0) + 1
    if (status === 'failed') failedAt.push(`${reason.split(':')[1]}@${session.state.meetingIndex}`)
    if (status === 'active' || status === 'completed') held += 1
    tenures.push(session.state.meetingIndex)
  }
  tenures.sort((a, b) => a - b)
  return { held, median: tenures[Math.floor(seeds / 2)], endings, failedAt }
}

if (import.meta.url === `file://${ARGV[1]}`) {
  for (const difficulty of (ARGV[3]?.split(',') ?? ['easy', 'medium', 'hard']) as Difficulty[]) {
    for (const institution of ['fed', 'ecb'] as const) {
      const r = holdRate(institution, difficulty)
      console.log(`${institution}/${difficulty}: held ${r.held}/${SEEDS} to ${CAP}, median tenure ${r.median}`, JSON.stringify(r.endings), r.failedAt.join(' '))
    }
  }
}
