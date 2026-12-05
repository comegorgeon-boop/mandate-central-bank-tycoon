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

  it('the engine accepts a package carrying a pledge and ignores it', () => {
    const a = play(4, 6)
    let b = startRun(a.state.config)
    for (let i = 0; i < 4; i += 1) {
      const r = submitMeeting(b, { actions: [], communication: null })
      if (!r.ok) throw new Error('refused')
      b = r.session
    }
    expect(a.state.latent).toEqual(b.state.latent)
  })
})
