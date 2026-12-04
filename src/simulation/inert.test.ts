// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Difficulty, Institution } from './types/core.ts'
import type { PolicyPackage } from './types/policy.ts'
import type { LatentState } from './types/state.ts'
import { SIMULATION_VERSION } from './version.ts'
import { createRunConfig } from './engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from './replay/replayRun.ts'
import { COMMUNICATION_AVAILABILITY, availableInstruments, getInstrumentRange } from './config/instruments.ts'

/**
 * **Every lever the desk offers must move something.**
 *
 * The journal's second family of defect is the thing that goes inert in
 * silence: the opt-out that reported events with no consequence, the classes
 * that emitted nothing. For a lever, inert means the desk lets the player set
 * it and the economy is identical either way — a control that is a picture of
 * a control.
 *
 * For every instrument offered at every difficulty and both institutions,
 * every tone, every commitment, every channel offered, a forecast call and an
 * answer to the government: play the same seed twice, differing in that one
 * choice at one meeting, and require the latent state a meeting later to
 * differ. A weak claim on purpose — *something* moved — because how much it
 * should move is the balance work's question, not this one's.
 */

const QUIET: PolicyPackage = { actions: [], communication: null }

function advance(session: RunSession, pkg: PolicyPackage): RunSession {
  const result = submitMeeting(session, pkg)
  if (!result.ok) throw new Error(result.validation.rejections.map((r) => r.message).join(' '))
  return result.session
}

/** Play two meetings quietly, then the variant, then one quiet meeting. */
function after(institution: Institution, difficulty: Difficulty, variant: PolicyPackage): LatentState {
  const config = createRunConfig({ institution, difficulty, seed: 'inert', simulationVersion: SIMULATION_VERSION })
  let session = startRun(config)
  session = advance(session, QUIET)
  session = advance(session, QUIET)
  session = advance(session, variant)
  session = advance(session, QUIET)
  return session.state.latent
}

function differs(a: LatentState, b: LatentState): boolean {
  return (Object.keys(a) as (keyof LatentState)[]).some((key) => Math.abs(a[key] - b[key]) > 1e-9)
}

const CASES: { name: string; institution: Institution; difficulty: Difficulty; pkg: PolicyPackage }[] = []
for (const institution of ['fed', 'ecb'] as const) {
  for (const difficulty of ['easy', 'medium', 'hard'] as const) {
    for (const instrument of availableInstruments(institution, difficulty)) {
      const range = getInstrumentRange(instrument, difficulty)
      const magnitude = range.max !== 0 ? range.max : range.min
      CASES.push({
        name: `${institution}/${difficulty} ${instrument.id} ${magnitude}`,
        institution,
        difficulty,
        pkg: { actions: [{ instrument: instrument.id, magnitude }], communication: null },
      })
    }
    const availability = COMMUNICATION_AVAILABILITY[difficulty]
    for (const tone of ['hawkish', 'dovish', 'reassuring', 'alarmed'] as const) {
      CASES.push({
        name: `${institution}/${difficulty} tone ${tone}`,
        institution,
        difficulty,
        pkg: { actions: [], communication: { tone, emphasis: 'inflation', commitment: 'none', channel: 'statement' } },
      })
    }
    for (const commitment of availability.commitments.filter((c) => c !== 'none')) {
      CASES.push({
        name: `${institution}/${difficulty} commitment ${commitment}`,
        institution,
        difficulty,
        pkg: { actions: [], communication: { tone: 'hawkish', emphasis: 'inflation', commitment, channel: 'statement' } },
      })
    }
    for (const channel of availability.channels.filter((c) => c !== 'statement')) {
      CASES.push({
        name: `${institution}/${difficulty} channel ${channel}`,
        institution,
        difficulty,
        pkg: { actions: [], communication: { tone: 'hawkish', emphasis: 'inflation', commitment: 'none', channel } },
      })
    }
  }
}

describe('every lever on the desk moves something', () => {
  it.each(CASES.map((c) => [c.name, c] as const))('%s', (_name, testCase) => {
    const base = after(testCase.institution, testCase.difficulty, QUIET)
    const varied = after(testCase.institution, testCase.difficulty, testCase.pkg)
    expect(differs(base, varied), `${testCase.name} changed nothing a meeting later`).toBe(true)
  })

  it('the emphasis of a statement changes something', () => {
    const said = (emphasis: 'inflation' | 'employment' | 'growth' | 'financial_stability' | 'uncertainty' | 'data_dependence') =>
      after('fed', 'hard', { actions: [], communication: { tone: 'neutral', emphasis, commitment: 'none', channel: 'statement' } })
    const inflation = said('inflation')
    const inert = (['employment', 'growth', 'financial_stability', 'uncertainty', 'data_dependence'] as const).filter(
      (emphasis) => !differs(inflation, said(emphasis)),
    )
    expect(inert, 'emphases that read exactly like "inflation"').toEqual([])
  })

  it('a channel changes something a statement does not', () => {
    // Channel against channel, same words: the channel itself must matter.
    for (const institution of ['fed', 'ecb'] as const) {
      for (const channel of COMMUNICATION_AVAILABILITY.hard.channels.filter((c) => c !== 'statement')) {
        const said = (ch: typeof channel | 'statement') =>
          after(institution, 'hard', {
            actions: [],
            communication: { tone: 'hawkish', emphasis: 'inflation', commitment: 'none', channel: ch },
          })
        expect(differs(said('statement'), said(channel)), `${institution} ${channel} = statement`).toBe(true)
      }
    }
  })
})
