import { describe, expect, it } from 'vitest'
import {
  SIMULATION_VERSION,
  createRunConfig,
  startRun,
  validatePolicyPackage,
  type Difficulty,
} from '../../simulation/index.ts'
import { NEWSWORTHY, pressEcho, pressQuestion } from './pressConference.ts'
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
  it('names words that fight, back, or stay out of the decision', () => {
    expect(pressEcho(pkg(100, 'dovish'))).toMatch(/fought/)
    expect(pressEcho(pkg(-100, 'hawkish'))).toMatch(/fought/)
    expect(pressEcho(pkg(100, 'hawkish'))).toMatch(/backed/)
    expect(pressEcho(pkg(100, 'neutral'))).toMatch(/promised nothing/)
  })
})
