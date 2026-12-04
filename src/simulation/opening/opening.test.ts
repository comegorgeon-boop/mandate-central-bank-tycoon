// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { playRun } from '../replay/replayRun.ts'
import { bankLedger, chargedAt, meetingQuality } from '../scoring/banked.ts'
import { inflationTargetFor } from '../scenarios/scenarios.ts'
import { OPENING, arrivalsAt, elementsAt, hasArrived, inOpening } from './opening.ts'

const fictional = createRunConfig({ institution: 'fed', difficulty: 'medium', seed: 'open', simulationVersion: SIMULATION_VERSION })
const historical = createRunConfig({
  institution: 'fed',
  difficulty: 'hard',
  seed: 'open',
  simulationVersion: SIMULATION_VERSION,
  scenario: 'volcker_1979',
})

describe('the opening', () => {
  it('starts with one figure, one lever, one objective', () => {
    expect(elementsAt(fictional, 0)).toEqual(['inflation'])
  })

  it('adds one element at a time on a fictional mandate', () => {
    for (let meeting = 1; meeting < 12; meeting += 1) {
      expect(arrivalsAt(fictional, meeting).length).toBeLessThanOrEqual(1)
    }
  })

  it('gives every arrival a sentence short enough to read in passing', () => {
    for (const step of OPENING) {
      expect(step.arrival.split(/\s+/).length, step.element).toBeLessThanOrEqual(12)
      expect(step.arrival.trim()).not.toBe('')
    }
  })

  it('is over by the tenth meeting, and in the third on a historical one', () => {
    expect(inOpening(fictional, 9)).toBe(false)
    expect(inOpening(fictional, 8)).toBe(true)
    expect(inOpening(historical, 2)).toBe(false)
  })

  it('never arrives at the first meeting with an announcement', () => {
    expect(arrivalsAt(fictional, 0)).toEqual([])
  })

  it('orders the elements as the brief does: jobs, trade-off, shocks, wager, advisers', () => {
    const order = OPENING.map((step) => step.element)
    expect(order).toEqual(['inflation', 'employment', 'tradeoff', 'shocks', 'wager', 'advisers', 'desk'])
    const at = OPENING.map((step) => step.at)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })
})

describe('you are only charged for what you can see', () => {
  it('charges the first decision on prices alone', () => {
    expect(chargedAt(fictional, 1)).toEqual({ prices: true, jobs: false, stability: false })
    expect(hasArrived('employment', fictional, 0)).toBe(false)
  })

  it('charges jobs from the decision taken when they were on screen', () => {
    expect(chargedAt(fictional, 2).jobs).toBe(true)
    expect(chargedAt(fictional, 4).stability).toBe(true)
    expect(chargedAt(fictional, 3).stability).toBe(false)
  })

  it('banks full marks for a first meeting held at target, whatever unemployment did', () => {
    const session = playRun(fictional, () => ({ actions: [], communication: null }))
    const snapshot = session.state.history[1]
    const atTarget = {
      ...snapshot,
      latent: { ...snapshot.latent, inflationHeadline: inflationTargetFor(fictional), unemployment: 12 },
    }
    const { quality } = meetingQuality(atTarget, 'fed', inflationTargetFor(fictional), chargedAt(fictional, 1))
    expect(quality).toBeCloseTo(1, 6)
  })

  it('charges everything once the opening is over', () => {
    const session = playRun(fictional, () => ({ actions: [], communication: null }))
    const late = bankLedger(session.state).filter((entry) => entry.meetingIndex > 10)
    for (const entry of late) {
      expect(chargedAt(fictional, entry.meetingIndex)).toEqual({ prices: true, jobs: true, stability: true })
    }
  })
})
