/**
 * Does applying the tutor to the letter win every easy mandate? (BRIEF,
 * PHASE 2bis, point 3: "un joueur automatique qui suit le conseiller gagne
 * 100 % des mandats faciles".)
 *
 * Measured December 2026: 40/40 on fed and on ecb, on the `hold` and the
 * `tutor` seed sets alike.
 *
 * Run with: npx tsx src/simulation/dev/tutorHold.ts [seeds] [prefix]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { tutorAdvice } from '../policy/tutor.ts'
import type { Institution } from '../types/core.ts'

const ARGV: readonly string[] = (globalThis as { process?: { argv: string[] } }).process?.argv ?? []
const SEEDS = Number(ARGV[2] ?? 40)
/** Seed prefix: both `hold` and `tutor` sets were measured at 40/40 each. */
const PREFIX = ARGV[3] ?? 'hold'

export function followTutor(institution: Institution, seed: string): RunSession {
  let session = startRun(createRunConfig({ institution, difficulty: 'easy', seed, simulationVersion: SIMULATION_VERSION }))
  for (let meeting = 0; meeting < 40; meeting += 1) {
    const advice = tutorAdvice(session)
    const result = submitMeeting(session, advice?.pkg ?? { actions: [], communication: null })
    if (!result.ok) break
    session = result.session
    if (session.outcome.status !== 'active') break
  }
  return session
}

if (import.meta.url === `file://${ARGV[1]}`) {
  for (const institution of ['fed', 'ecb'] as const) {
    const endings: Record<string, number> = {}
    const lost: string[] = []
    let met = 0
    const tenures: number[] = []
    for (let seed = 0; seed < SEEDS; seed += 1) {
      const session = followTutor(institution, `${PREFIX}-${seed}`)
      const ending = String(session.outcome.triggered)
      endings[ending] = (endings[ending] ?? 0) + 1
      if (ending === 'objective_met') met += 1
      else lost.push(`${seed}:${ending}@${session.state.meetingIndex}`)
      tenures.push(session.state.meetingIndex)
    }
    tenures.sort((a, b) => a - b)
    console.log(`${institution}/easy: objective met ${met}/${SEEDS}, median ${tenures[Math.floor(SEEDS / 2)]} meetings`, JSON.stringify(endings), lost.join(' '))
  }
}
