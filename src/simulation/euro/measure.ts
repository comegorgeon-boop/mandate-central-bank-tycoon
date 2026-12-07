/**
 * What an architecture does, measured: the same shocks played on the same
 * seed under two architectures, so the only difference is what was built.
 *
 * Used by the neutrality test (no lever is free) and by the campaign's
 * reference strategies. Pure, seeded, no events: the engine's own draws are
 * identical across architectures because the member channel consumes none.
 */

import type { MemberId } from '../config/members.ts'
import type { SimulationState } from '../types/state.ts'
import { SIMULATION_VERSION } from '../version.ts'
import { advanceTrueState } from '../engine/advanceTrueState.ts'
import { applyPolicyPackage } from '../engine/applyPolicyPackage.ts'
import { createInitialState, createRunConfig } from '../engine/initialState.ts'
import { dispersion, shockMember } from '../engine/members.ts'
import { sovereigntyCost, type Architecture } from './architecture.ts'
import { EFFECT_GAIN } from '../config/amplification.ts'

/**
 * Three worlds, each the one a different lever is built for.
 * - calm: no shock of its own; insurance sits unused and costs its price.
 * - asymmetric: one heavily indebted member falls into a deep recession.
 * - panic: area-wide fear of redenomination, spreads blow out.
 */
export type ShockSet = 'calm' | 'asymmetric' | 'panic'

export const SHOCK_SETS: readonly ShockSet[] = ['calm', 'asymmetric', 'panic']

/** How many meetings a measurement lasts: two years. */
const MEETINGS = 16

/** Meetings over which a panic keeps being re-applied: one year. */
const PANIC_MEETINGS = 8

/** Sovereignty is charged at this many cohesion points per tenth of a rung. */
export const SOVEREIGNTY_PRICE = 0.06

export interface Measured {
  /** Mean member cohesion loss over the window (output, jobs, spreads). */
  readonly cohesionLoss: number
  /** Highest spread any member reached, bp. */
  readonly worstSpread: number
  /** Sovereignty the architecture costs, tenths of a rung. */
  readonly sovereignty: number
  /** Cohesion loss plus sovereignty at its price: lower is better. */
  readonly total: number
}

function seeded(state: SimulationState, shocks: ShockSet): SimulationState {
  if (shocks === 'calm') return state
  if (shocks === 'asymmetric') {
    const target: MemberId = 'it'
    const gap = shockMember(state.members, target, 'outputGapOffset', -4)
    const jobs = shockMember(gap.members, target, 'unemploymentOffset', 2.5)
    return {
      ...state,
      members: jobs.members,
      latent: {
        ...state.latent,
        outputGap: state.latent.outputGap + gap.aggregate,
        unemployment: state.latent.unemployment + jobs.aggregate,
      },
    }
  }
  return {
    ...state,
    latent: {
      ...state.latent,
      fragmentation: Math.max(state.latent.fragmentation, 360),
      marketVolatility: Math.max(state.latent.marketVolatility, 45),
      debtPressure: Math.max(state.latent.debtPressure, 70),
    },
  }
}

/** Plays `shocks` under `architecture` on `seed`, the committee holding. */
export function measure(
  architecture: Architecture,
  shocks: ShockSet,
  seed: string,
): Measured {
  const config = createRunConfig({
    institution: 'ecb',
    difficulty: 'medium',
    seed,
    simulationVersion: SIMULATION_VERSION,
    architecture,
  })
  let state = seeded(
    createInitialState(config, { openingEvent: false, tutorialDamage: false }),
    shocks,
  )

  let loss = 0
  let worst = 0
  for (let meeting = 0; meeting < MEETINGS; meeting += 1) {
    // A panic is sustained, not a single print: fear is re-applied for the
    // first year, which is what lets a spread ceiling actually bind.
    if (shocks === 'panic' && meeting > 0 && meeting < PANIC_MEETINGS) {
      state = seeded(state, 'panic')
    }
    const applied = applyPolicyPackage(state, { actions: [], communication: null })
    if (!applied.ok) break
    state = advanceTrueState(applied.state)
    const spreads = state.members.map((member) => member.spread)
    const range = spreads.length === 0 ? 0 : Math.max(...spreads) - Math.min(...spreads)
    worst = Math.max(worst, ...spreads)
    loss +=
      dispersion(state.members, 'outputGapOffset') +
      0.6 * dispersion(state.members, 'unemploymentOffset') +
      range / 100
  }

  const cohesionLoss = loss / MEETINGS
  const sovereignty = sovereigntyCost(architecture)
  return {
    cohesionLoss,
    worstSpread: worst,
    sovereignty,
    // The price grows with what the architecture does (config/amplification.ts).
    total: cohesionLoss + EFFECT_GAIN * SOVEREIGNTY_PRICE * sovereignty,
  }
}
