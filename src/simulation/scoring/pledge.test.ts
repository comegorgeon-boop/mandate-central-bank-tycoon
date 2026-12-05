import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION, createRunConfig, startRun, submitMeeting, type RunSession } from '../index.ts'
import { pledgeOf, settlePledge } from './pledge.ts'
import { inflationTargetFor } from '../scenarios/scenarios.ts'

function play(meetings: number, pledgeBy: number): RunSession {
  let session = startRun(createRunConfig({ institution: 'fed', difficulty: 'medium', seed: 'PLEDGE', simulationVersion: SIMULATION_VERSION }))
  for (let i = 0; i < meetings && session.outcome.status === 'active'; i += 1) {
    const result = submitMeeting(session, {
      actions: [],
      communication: null,
      pledge: i === 0 ? { by: pledgeBy, within: 2.5 } : null,
    })
    if (!result.ok) throw new Error(result.validation.rejections[0]?.message)
    session = result.session
  }
  return session
}

describe('the dated objective', () => {
  it('travels in the decisions, so the end of the mandate can find it', () => {
    expect(pledgeOf(play(2, 6).decisions)).toEqual({ by: 6, within: 2.5 })
  })

  it('is due until its date has been reached', () => {
    const session = play(2, 40)
    expect(settlePledge(session.state, { by: 40, within: 2.5 }).verdict).toBe('due')
  })

  it('is met at the first meeting inside the band, and missed otherwise once due', () => {
    const session = play(8, 6)
    const target = inflationTargetFor(session.state.config)
    const inside = session.state.history.find(
      (s) => s.meetingIndex > 0 && s.meetingIndex <= 6 && Math.abs(s.latent.inflationHeadline - target) <= 2.5,
    )
    const settled = settlePledge(session.state, { by: 6, within: 2.5 })
    if (inside === undefined) {
      expect(settled).toEqual({ by: 6, verdict: 'missed', metAt: null })
    } else {
      expect(settled).toEqual({ by: 6, verdict: 'met', metAt: inside.meetingIndex })
    }
  })

  it('the engine pays a kept pledge and charges a missed one, once, and touches nothing else', () => {
    const run = (pledge: { by: number; within: number } | null, meetings: number) => {
      let session = startRun(createRunConfig({ institution: 'fed', difficulty: 'medium', seed: 'PLEDGE', simulationVersion: SIMULATION_VERSION }))
      const credibility: number[] = []
      for (let i = 0; i < meetings; i += 1) {
        const r = submitMeeting(session, { actions: [], communication: null, pledge: i === 0 ? pledge : null })
        if (!r.ok) throw new Error('refused')
        session = r.session
        credibility.push(session.state.latent.credibility)
      }
      return { session, credibility }
    }
    const none = run(null, 6)
    // Unreachable band: missed when the date (meeting index 3) is reached,
    // charged in the package applied at that meeting (the fourth submission).
    const missed = run({ by: 3, within: 0.001 }, 6)
    expect(missed.credibility.slice(0, 3)).toEqual(none.credibility.slice(0, 3))
    expect(missed.credibility[3]).toBeLessThan(none.credibility[3] ?? 0)
    expect(missed.session.state.pledge).toBeNull()
    // Trivially wide band: kept at the first meeting after it was named.
    const kept = run({ by: 3, within: 50 }, 3)
    expect(kept.credibility[0]).toEqual(none.credibility[0])
    expect(kept.credibility[1]).toBeGreaterThan(none.credibility[1] ?? 100)
    // A pledge named after the first meeting is not recorded.
    let late = startRun(none.session.state.config)
    for (let i = 0; i < 3; i += 1) {
      const r = submitMeeting(late, { actions: [], communication: null, pledge: i === 1 ? { by: 3, within: 50 } : null })
      if (!r.ok) throw new Error('refused')
      late = r.session
    }
    expect(late.state.latent).toEqual(run(null, 3).session.state.latent)
  })
})
