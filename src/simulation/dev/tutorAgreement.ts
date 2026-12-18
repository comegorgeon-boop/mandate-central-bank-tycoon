/**
 * Does the easy tutor's order agree with the forecast drawn under it?
 * (QUESTIONS #70.)
 *
 * Testers in rounds 7, 8 and 9 read "Raise the rate by 25 bp." over a
 * two-year forecast where that move read "further" from target on both
 * lines. This plays easy mandates following the tutor, and at each meeting
 * where the tutor moves the rate compares its move with holding two years
 * out on the cockpit's own forecast (`projectPath`, as `cockpit/readings.ts`
 * draws it), judged as the lane judges it: closer or further from the zone's
 * middle, on the printed one-decimal figure.
 *
 * Counted per bucket: meetings, meetings where the tutor moves, and of those
 * the moves that read further on both lines ("against") or closer on neither
 * ("not for"). Both futures are measured: `drawn` (the run's own events, the
 * tutor before #70) and `expected` (the forecast's own road).
 *
 * Run with: npx tsx src/simulation/dev/tutorAgreement.ts [seeds] [future,...]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { tutorAdvice, type TutorFuture } from '../policy/tutor.ts'
import { projectPath } from '../policy/projection.ts'
import { inflationTargetFor } from '../scenarios/scenarios.ts'
import type { Institution } from '../types/core.ts'

const ARGV: readonly string[] = (globalThis as { process?: { argv: string[] } }).process?.argv ?? []
const SEEDS = Number(ARGV[2] ?? 40)
const FUTURES = (ARGV[3] ?? 'drawn,expected').split(',') as TutorFuture[]
const HORIZON = 16

const printed = (x: number) => Math.round(x * 10) / 10

/** Closer (+1), further (−1) or level (0) against holding, as the lane reads it. */
export function laneSide(withYou: number, held: number, objective: number): -1 | 0 | 1 {
  if (printed(withYou) === printed(held)) return 0
  return Math.abs(printed(withYou) - objective) < Math.abs(printed(held) - objective) ? 1 : -1
}

export function tutorReading(session: RunSession, bp: number): { core: -1 | 0 | 1; jobs: -1 | 0 | 1 } | null {
  const pkg = { actions: bp === 0 ? [] : [{ instrument: 'policy_rate' as const, magnitude: bp }], communication: null }
  const paths = projectPath(session.state, pkg, ['core_inflation', 'unemployment'], HORIZON)
  if (paths === null) return null
  const core = paths.core_inflation
  const jobs = paths.unemployment
  if (core === undefined || jobs === undefined) return null
  const target = inflationTargetFor(session.state.config)
  const natural = session.state.latent.naturalUnemployment
  return {
    core: laneSide(core.withPackage[HORIZON]!, core.holding[HORIZON]!, target),
    jobs: laneSide(jobs.withPackage[HORIZON]!, jobs.holding[HORIZON]!, natural),
  }
}

if (import.meta.url === `file://${ARGV[1]}`) {
  for (const future of FUTURES) {
    for (const institution of ['fed', 'ecb'] as Institution[]) {
      let meetings = 0
      let moves = 0
      let against = 0
      let notFor = 0
      let met = 0
      const tenures: number[] = []
      for (let seed = 0; seed < SEEDS; seed += 1) {
        let session = startRun(createRunConfig({ institution, difficulty: 'easy', seed: `hold-${seed}`, simulationVersion: SIMULATION_VERSION }))
        for (let m = 0; m < 40 && session.outcome.status === 'active'; m += 1) {
          const advice = tutorAdvice(session, future)
          meetings += 1
          if (advice !== null && advice.basisPoints !== 0) {
            moves += 1
            const r = tutorReading(session, advice.basisPoints)
            if (r !== null) {
              if (r.core <= 0 && r.jobs <= 0) notFor += 1
              if (r.core < 0 && r.jobs < 0) against += 1
            }
          }
          const result = submitMeeting(session, advice?.pkg ?? { actions: [], communication: null })
          if (!result.ok) break
          session = result.session
        }
        if (session.outcome.triggered === 'objective_met') met += 1
        tenures.push(session.state.meetingIndex)
      }
      tenures.sort((a, b) => a - b)
      console.log(
        `${future.padEnd(8)} ${institution}/easy: won ${met}/${SEEDS}, median ${tenures[Math.floor(SEEDS / 2)]} meetings; ` +
          `${meetings} meetings, tutor moves ${moves}, further on both ${against}, closer on neither ${notFor}`,
      )
    }
  }
}
