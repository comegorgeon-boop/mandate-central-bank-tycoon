// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { playRun } from '../replay/replayRun.ts'
import { calculateScore } from '../scoring/calculateScore.ts'
import { buildTheStandard } from '../../features/result/theStandard.ts'
import { SCENARIOS } from './scenarios.ts'

/**
 * **What actually happened must be survivable.**
 *
 * Every scenario's threshold overrides carry the same sentence — "set by
 * replaying the historical path and requiring it to survive" — and nothing
 * checked it. Winter 2026 (BRIEF phase 1) measured it for the first time on
 * twenty seeds: 1929 survived 13, 1972-74 13, 1979-83 9. The property had
 * drifted; Volcker's capitulation bar had been raised once for exactly this
 * reason and had drifted back. QUESTIONS #29 has the table.
 *
 * Two claims, of different strength:
 *
 * 1. **Most seeds.** The replay draws the seed's own minor shocks on top of
 *    the dated calendar, so history can end on an unlucky seed — that is the
 *    model, not a threshold. The floor is what was measured after the repair,
 *    so the next drift below it fails the build. Raise it as fits improve.
 * 2. **Never on the endings made reachable in phase 1.** Depression and
 *    deflation in 1929, fragmentation in 2010 were moved from out of reach to
 *    "worse than history". If history itself ever reaches one of them, the
 *    move was wrong.
 */
const SEEDS = Array.from({ length: 20 }, (_, index) => `fate-${index}`)

/** Completions out of 20, measured on this build. A floor, not a target. */
const FLOOR: Readonly<Record<string, number>> = {
  great_contraction_1929: 12,
  nixon_burns_1972: 12,
  volcker_1979: 13,
  lehman_2008: 18,
  euro_crisis_2010: 17,
  transitory_fed_2021: 16,
  transitory_ecb_2021: 17,
}

const NEVER_ON_HISTORY = ['Deflation spiral', 'Depression-level collapse', 'Sovereign fragmentation crisis']

describe.each(SCENARIOS.map((scenario) => [scenario.id, scenario] as const))(
  '%s: the historical path serves its term',
  (id, scenario) => {
    it('completes on at least its measured floor, and never on a phase-1 ending', () => {
      const endings: string[] = []
      for (const seed of SEEDS) {
        const config = createRunConfig({
          institution: scenario.institution,
          difficulty: scenario.rules,
          seed,
          simulationVersion: SIMULATION_VERSION,
          scenario: scenario.id,
        })
        const session = playRun(config, () => ({ actions: [], communication: null }))
        const standard = buildTheStandard(session, calculateScore(session.state, session.outcome))
        expect(standard, `${id} built no standard`).not.toBeNull()
        endings.push(standard!.replay.completed ? 'completed' : (standard!.replay.endedAs ?? 'ended'))
      }
      const completed = endings.filter((e) => e === 'completed').length
      expect(
        completed,
        `${id}: history completed ${completed}/20 (${endings.filter((e) => e !== 'completed').join(', ')}). ` +
          'A threshold or the model has drifted below what was measured.',
      ).toBeGreaterThanOrEqual(FLOOR[id] ?? 20)
      expect(endings.filter((e) => NEVER_ON_HISTORY.includes(e))).toEqual([])
    }, 60_000)
  },
)
