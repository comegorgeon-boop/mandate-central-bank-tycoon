import { describe, expect, it } from 'vitest'
import {
  SIMULATION_VERSION,
  createRunConfig,
  startRun,
  submitMeeting,
  validatePolicyPackage,
  type Difficulty,
} from '../../simulation/index.ts'
import { NEWSWORTHY, PLEDGE_HORIZONS, pledgeMoment, pledgeQuestion, pressEcho, pressQuestion } from './pressConference.ts'
import { pricedMoveBp } from './surprise.ts'

const step = (bp: number) => Math.round(bp / 25) * 25

const session = (difficulty: Difficulty, institution: 'fed' | 'ecb' = 'fed') =>
  startRun(createRunConfig({ institution, difficulty, seed: 'PRESS', simulationVersion: SIMULATION_VERSION }))

describe('the press conference', () => {
  it('only where the channel exists: never on easy', () => {
    const s = session('easy')
    const priced = pricedMoveBp(s) ?? 0
    expect(pressQuestion(s, priced + 100)).toBeNull()
  })

  it('only when the decision surprised the market', () => {
    const s = session('medium')
    const priced = pricedMoveBp(s) ?? 0
    expect(pressQuestion(s, priced)).toBeNull()
    expect(pressQuestion(s, priced + NEWSWORTHY - 5)).toBeNull()
    expect(pressQuestion(s, priced + 75)?.question).toMatch(/further than the market expected/)
    expect(pressQuestion(s, priced - 75)?.question).toMatch(/expected .* more from you/)
  })

  it('every answer is a package the engine accepts, on both institutions and both difficulties', () => {
    for (const institution of ['fed', 'ecb'] as const) {
      for (const difficulty of ['medium', 'hard'] as const) {
        const s = session(difficulty, institution)
        const priced = pricedMoveBp(s) ?? 0
        for (const move of [step(priced + 75), step(priced - 75)]) {
          const question = pressQuestion(s, move)
          expect(question, `${institution}/${difficulty}`).not.toBeNull()
          for (const answer of question?.answers ?? []) {
            const pkg = {
              actions: move === 0 ? [] : [{ instrument: 'policy_rate' as const, magnitude: move }],
              communication: answer.communication,
            }
            const validation = validatePolicyPackage(s.state, pkg)
            expect(validation.ok, `${institution}/${difficulty} ${answer.id}: ${validation.rejections[0]?.message}`).toBe(true)
          }
        }
      }
    }
  })

  it('an answer that contradicts the decision is charged by the engine, not refused', () => {
    const s = session('medium')
    const priced = pricedMoveBp(s) ?? 0
    const move = Math.max(25, step(priced + 75))
    const enough = pressQuestion(s, move)?.answers.find((answer) => answer.id === 'enough')
    const validation = validatePolicyPackage(s.state, {
      actions: [{ instrument: 'policy_rate', magnitude: move }],
      communication: enough?.communication ?? null,
    })
    expect(validation.ok).toBe(true)
    expect(validation.contradictions.map((c) => c.code)).toContain('dovish_guidance_with_rate_hike')
  })
})

describe('the press echo', () => {
  const pkg = (move: number, tone: 'hawkish' | 'neutral' | 'dovish') => ({
    actions: [{ instrument: 'policy_rate' as const, magnitude: move }],
    communication: { tone, emphasis: 'inflation' as const, commitment: 'none' as const, channel: 'press_conference' as const },
  })
  it('says nothing without a press conference', () => {
    expect(pressEcho(undefined)).toBeNull()
    expect(pressEcho({ actions: [], communication: null })).toBeNull()
  })
  it('names words that fight or back the decision, and stays quiet on a neutral answer', () => {
    expect(pressEcho(pkg(100, 'dovish'))).toMatch(/fought/)
    expect(pressEcho(pkg(-100, 'hawkish'))).toMatch(/fought/)
    expect(pressEcho(pkg(100, 'hawkish'))).toMatch(/backed/)
    expect(pressEcho(pkg(100, 'neutral'))).toBeNull()
  })
})

describe('the dated objective, asked at the first meeting', () => {
  it('asks on medium and hard when inflation starts far from target, never on easy', () => {
    expect(pledgeQuestion(session('easy'))).toBeNull()
    for (const institution of ['fed', 'ecb'] as const) {
      for (const difficulty of ['medium', 'hard'] as const) {
        const question = pledgeQuestion(session(difficulty, institution))
        expect(question?.question, `${institution}/${difficulty}`).toMatch(/halfway back/)
        const s = session(difficulty, institution)
        for (const answer of question?.answers ?? []) {
          const v = validatePolicyPackage(s.state, { actions: [], communication: answer.communication, pledge: answer.pledge ?? null })
          expect(v.ok).toBe(true)
        }
      }
    }
  })

  it('names halfway, at the horizons offered, and a way to refuse', () => {
    const s = session('medium')
    const question = pledgeQuestion(s)
    const soon = question?.answers.find((a) => a.id === 'soon')
    expect(soon?.pledge?.by).toBe(s.state.meetingIndex + PLEDGE_HORIZONS.soon)
    // Half the miss on inflation without energy, which medium opens 1.5 over (QUESTIONS #52).
    expect(soon?.pledge?.within).toBeGreaterThan(0.5)
    expect(question?.answers.find((a) => a.id === 'nodate')?.pledge).toBeNull()
  })

  it('is asked once: never after the first decision', () => {
    const s = session('medium')
    expect(pledgeQuestion({ ...s, decisions: [{ meetingIndex: 0, package: { actions: [], communication: null } }] })).toBeNull()
  })

  it('reads back the date on the reaction screen', () => {
    expect(pressEcho({ actions: [], communication: null, pledge: { by: 8, within: 2 } })).toBeNull()
    expect(
      pressEcho({
        actions: [],
        communication: { tone: 'neutral', emphasis: 'inflation', commitment: 'weak_bias', channel: 'press_conference' },
        pledge: { by: 8, within: 2 },
      }),
    ).toMatch(/meeting 9/)
  })
})

describe('the dated objective, settled', () => {
  it('is a moment on the reaction screen only at the meeting it settles', () => {
    let s = session('medium')
    const pledge = { by: 3, within: 0.01 } // unreachable: it must be missed at meeting index 3
    const moments: (string | null)[] = []
    for (let i = 0; i < 6 && s.outcome.status === 'active'; i += 1) {
      const r = submitMeeting(s, { actions: [], communication: null, pledge: i === 0 ? pledge : null })
      if (!r.ok) throw new Error('refused')
      s = r.session
      moments.push(pledgeMoment(s)?.line ?? null)
    }
    expect(moments.filter((m) => m !== null)).toHaveLength(1)
    // Due at meeting index 3, paid in the decision taken there: the reaction
    // after the fourth submission.
    expect(moments[3]).toMatch(/Promise missed.*Credibility −/)
  })
})

describe('the press conference cools down', () => {
  it('is not asked at the meeting after one that had it', () => {
    const s = session('medium')
    const priced = pricedMoveBp(s) ?? 0
    const after = {
      ...s,
      decisions: [{ meetingIndex: 0, package: { actions: [], communication: { tone: 'neutral' as const, emphasis: 'inflation' as const, commitment: 'none' as const, channel: 'press_conference' as const } } }],
    }
    expect(pressQuestion(after, step(priced + 100))).toBeNull()
    const quiet = { ...s, decisions: [{ meetingIndex: 0, package: { actions: [], communication: null } }] }
    expect(pressQuestion(quiet, step(priced + 100))).not.toBeNull()
  })
})
