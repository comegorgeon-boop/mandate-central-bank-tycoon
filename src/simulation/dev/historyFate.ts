/**
 * How often does history survive its own scenario, and what ends it?
 *
 *     npx tsx src/simulation/dev/historyFate.ts
 *
 * Replays each scenario's historical rate path on many seeds (the standard of
 * `features/result/theStandard.ts`) and tallies how it ends, with the meeting.
 * `scenarios/historySurvives.test.ts` is the guardrail; this is the microscope.
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { playRun } from '../replay/replayRun.ts'
import { calculateScore } from '../scoring/calculateScore.ts'
import { buildTheStandard } from '../../features/result/theStandard.ts'
import { SCENARIOS } from './../scenarios/scenarios.ts'

const RUNS = 20
for (const scenario of SCENARIOS) {
  const tally = new Map<string, number[]>()
  for (let index = 0; index < RUNS; index += 1) {
    const config = createRunConfig({
      institution: scenario.institution,
      difficulty: scenario.rules,
      seed: `fate-${index}`,
      simulationVersion: SIMULATION_VERSION,
      scenario: scenario.id,
    })
    const session = playRun(config, () => ({ actions: [], communication: null }))
    const standard = buildTheStandard(session, calculateScore(session.state, session.outcome))!
    const key = standard.replay.completed ? 'completed' : (standard.replay.endedAs ?? '?')
    tally.set(key, [...(tally.get(key) ?? []), standard.replay.meetings])
  }
  console.log(
    scenario.id.padEnd(24),
    [...tally.entries()].map(([k, m]) => `${k} ${m.length}${k === 'completed' ? '' : ` @m${m.join(',')}`}`).join(' | '),
  )
}
