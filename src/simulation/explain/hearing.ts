import type { SimulationState } from '../types/state.ts'
import { COUNCIL, TENURE, hearingBar, meetingsLeftInTerm, termOf } from '../config/tenure.ts'
import { getDifficulty } from '../config/difficulty.ts'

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
  return {
    meetingsLeft: meetingsLeftInTerm(config.institution, meetingIndex),
    bar: hearingBar(pressure),
    pressure,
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
