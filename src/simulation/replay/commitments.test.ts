import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { replayRun, startRun, submitMeeting, type RunSession } from './replayRun.ts'
import { decodeDecisionLog, encodeDecisionLog, type DecisionLog } from './decisionLog.ts'
import type { PolicyPackage } from '../types/policy.ts'

/**
 * The package's smaller commitments survive a save and a resume.
 *
 * The forecast wager and the answer to a demand pay in credibility, and the
 * dated objective is judged at the end; the log format used to drop all
 * three, so a mandate resumed after a reload replayed as if they had never
 * been made.
 */

function logOf(session: RunSession): DecisionLog {
  const { config } = session.state
  return {
    simulationVersion: SIMULATION_VERSION,
    institution: config.institution,
    difficulty: config.difficulty,
    mode: config.mode,
    scenario: config.scenario,
    seed: config.seed,
    decisions: session.decisions,
  }
}

describe('the commitments in the decision log', () => {
  it('a mandate with wagers and a pledge replays to the same state after a round trip', () => {
    let session = startRun(createRunConfig({ institution: 'fed', difficulty: 'medium', seed: 'ROUND-TRIP', simulationVersion: SIMULATION_VERSION }))
    for (let i = 0; i < 6 && session.outcome.status === 'active'; i += 1) {
      const printed = session.observation.indicators.headline_inflation?.value ?? 3
      const pkg: PolicyPackage = {
        actions: i % 2 === 0 ? [{ instrument: 'policy_rate', magnitude: 25 }] : [],
        communication: i === 0 ? { tone: 'neutral', emphasis: 'inflation', commitment: 'weak_bias', channel: 'press_conference' } : null,
        call: i % 3 === 0 ? { centre: Math.round(printed * 100) / 100, band: i === 0 ? 'tight' : 'even' } : null,
        pledge: i === 0 ? { by: 8, within: 2.5 } : null,
      }
      const result = submitMeeting(session, pkg)
      if (!result.ok) throw new Error(result.validation.rejections[0]?.message)
      session = result.session
    }

    const decoded = decodeDecisionLog(encodeDecisionLog(logOf(session)))
    if (!decoded.ok) throw new Error(decoded.error)
    expect(decoded.log.decisions[0]?.package.pledge).toEqual({ by: 8, within: 2.5 })
    expect(decoded.log.decisions[0]?.package.call?.band).toBe('tight')

    const replayed = replayRun(decoded.log)
    if (!replayed.ok) throw new Error(replayed.error)
    expect(replayed.session.state.latent).toEqual(session.state.latent)
  })

  it('every commitment round-trips on its own, and a package without them encodes as before', () => {
    const packages: PolicyPackage[] = [
      { actions: [], communication: null, demandResponse: 'yield' },
      { actions: [], communication: null, demandResponse: 'resist' },
      { actions: [{ instrument: 'policy_rate', magnitude: -50 }], communication: null, call: { centre: 2.35, band: 'wide' } },
      { actions: [], communication: null, procedure: 'reserve_target', pledge: { by: 12, within: 1.75 } },
    ]
    const base = { simulationVersion: SIMULATION_VERSION, institution: 'fed', difficulty: 'hard', mode: 'fictional', scenario: null, seed: 's' } as const
    const decoded = decodeDecisionLog(
      encodeDecisionLog({ ...base, decisions: packages.map((pkg, meetingIndex) => ({ meetingIndex, package: pkg })) }),
    )
    if (!decoded.ok) throw new Error(decoded.error)
    decoded.log.decisions.forEach((entry, i) => expect(entry.package).toEqual(packages[i]))

    const plain = encodeDecisionLog({ ...base, decisions: [{ meetingIndex: 0, package: { actions: [{ instrument: 'policy_rate', magnitude: 25 }], communication: null } }] })
    expect(plain).not.toContain('#')
  })

  it('a malformed commitments block is refused, not guessed', () => {
    const base = { simulationVersion: SIMULATION_VERSION, institution: 'fed', difficulty: 'hard', mode: 'fictional', scenario: null, seed: 's' } as const
    const good = encodeDecisionLog({ ...base, decisions: [{ meetingIndex: 0, package: { actions: [], communication: null, demandResponse: 'yield' } }] })
    expect(decodeDecisionLog(good.replace('#dy', '#dz')).ok).toBe(false)
  })
})
