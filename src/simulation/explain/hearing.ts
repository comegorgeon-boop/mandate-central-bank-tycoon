import type { SimulationState } from '../types/state.ts'
import { COUNCIL, TENURE, hearingBar, meetingsLeftInTerm, termOf } from '../config/tenure.ts'
import { getDifficulty } from '../config/difficulty.ts'
import { inflationTargetFor } from '../scenarios/scenarios.ts'
import { DRIVER, mainDriver, pressureTerms, type PressureDriver } from '../politics/pressure.ts'

/**
 * What ends a mandate, readable while it can still be changed (QUESTIONS #62).
 *
 * The round-5 strategist was not reappointed at meeting 32 on "political
 * pressure 100, credibility 28 against a bar of 68", and saw both figures for
 * the first time on the result screen. The bar is the hearing's own rule
 * (`hearingBar`), read off political pressure as the engine keeps it. The
 * pressure is not a survey, but it is not secret either: it is what the
 * government, the press and the hearing's own committee are saying about the
 * bank, which a chair reads in the papers. Credibility is a published survey,
 * so the screen sets the published figure against this bar.
 */
export interface HearingOutlook {
  /** Meetings until the hearing, counting this one: 1 means it follows this decision. */
  readonly meetingsLeft: number
  /** Credibility the hearing will ask for, at today's pressure. */
  readonly bar: number
  /** Political pressure, 0 to 100. */
  readonly pressure: number
  /**
   * What is raising it most, and what eases it (QUESTIONS #65): "rising" for
   * twenty-five meetings with no driver and no lever (tester round 6).
   */
  readonly driver: { readonly id: PressureDriver; readonly word: string; readonly eases: string } | null
}

/**
 * The hearing in words, read on credibility against the bar as each prints,
 * rounded: "57 against a bar of 57" lost, so equal prints are "on the edge",
 * not "clears". A narrow margin is said before the last meeting, so the flip
 * from "clears the bar" to "below the bar" is never the first warning.
 */
export function hearingWord(credibility: number, bar: number): { readonly word: string; readonly state: 'good' | 'watch' | 'bad' } {
  const margin = Math.round(credibility) - Math.round(bar)
  if (margin >= 8) return { word: 'clears the bar', state: 'good' }
  if (margin >= 3) return { word: 'clears narrowly', state: 'watch' }
  if (margin >= 1) return { word: 'on the edge', state: 'watch' }
  // "below the bar: credibility 62 · bar 62" read as a misprint (tester round 12): a tie is said as one, and that it loses.
  if (margin === 0) return { word: 'level with the bar: a tie loses', state: 'bad' }
  return { word: 'below the bar', state: 'bad' }
}

/** The meter's name: when the hearing is, in words, close enough to act on. */
export function hearingName(meetingsLeft: number): string {
  if (meetingsLeft <= 1) return 'Hearing next'
  if (meetingsLeft <= 8) return 'Hearing soon'
  return 'Reappointment'
}

/** The Fed's next hearing, or null where there is none to face. */
export function hearingOutlook(state: SimulationState): HearingOutlook | null {
  const { config, meetingIndex } = state
  if (config.scenario !== null) return null
  if (getDifficulty(config.difficulty).tutorialGoal !== null) return null
  const tenure = TENURE[config.institution]
  if (!tenure.renewable) return null
  // The last term ends on the horizon, not at a hearing.
  if (termOf(config.institution, meetingIndex) >= tenure.maxTerms) return null
  const pressure = state.latent.politicalPressure
  const main = mainDriver(pressureTerms(state.latent, inflationTargetFor(config), state.stance.transmissionProtection))
  return {
    meetingsLeft: meetingsLeftInTerm(config.institution, meetingIndex),
    bar: hearingBar(pressure),
    pressure,
    driver: main === null ? null : { id: main.id, ...DRIVER[main.id] },
  }
}

/** The ECB's Council: how many meetings running a bloc has voted against you. */
export interface CouncilStrain {
  readonly held: number
  readonly toFail: number
}

export function councilStrain(state: SimulationState): CouncilStrain | null {
  if (state.config.institution !== 'ecb' || state.config.scenario !== null) return null
  return { held: state.councilDissent, toFail: COUNCIL.meetingsToFail }
}
