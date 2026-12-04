import type { ObservationSet } from '../types/observation.ts'
import type { SimulationState } from '../types/state.ts'
import { hasArrived } from '../opening/opening.ts'
import { MEETINGS_PER_YEAR } from '../config/time.ts'
import { publishedView } from './published.ts'
import { readMandate, type MandateReading } from './mandate.ts'

/**
 * **The game says so when it goes well.** (BRIEF phase 2e)
 *
 * The bulletin fires for crises and nothing fired for success: a player who
 * walked inflation into its zone after six meetings of work was told nothing
 * at all, and the next screen looked like every other screen. This is the
 * other half of the bulletin, built on its rules:
 *
 * - **transitions only, never a state.** A gauge *entering* its zone, a
 *   streak *reaching* its length. A line that said "in the zone" at every
 *   meeting it stayed there would be furniture by the third.
 * - **at most one per meeting**, the most significant.
 * - **capped per mandate** (`PER_MANDATE_CAP`), counted on the session where
 *   every cheer passes, as the bulletin's allowance is.
 * - **on the published economy**, like every screen (`published.ts`), and
 *   only on readings the opening has introduced.
 *
 * Pure and decided in the run loop, so a replay cheers at the same meetings.
 */

export type CheerKind = 'into_zone' | 'held_zone' | 'closing_streak'

export interface Cheer {
  readonly kind: CheerKind
  /** One short line. No figure the gauge beside it does not already show. */
  readonly line: string
}

/** Streak state carried on the session between meetings. */
export interface CheerStreaks {
  /** Consecutive meetings the inflation miss has narrowed. */
  readonly closing: number
  /** Consecutive meetings every charged gauge has been in its zone. */
  readonly inZone: number
}

export const NO_STREAKS: CheerStreaks = { closing: 0, inZone: 0 }

/** A career's worth: enough to mark the turns, few enough to mean them. */
export const PER_MANDATE_CAP = 8
/** Narrowing streak that earns a line. */
export const CLOSING_RUN = 3
/** Meetings all in the zone that earn a line — half a year. */
export const HELD_RUN = 4
/** A narrowing smaller than this is noise in the published figure. */
const NARROWING = 0.05

function inZone(reading: MandateReading): boolean {
  return reading.value >= reading.zone.low && (reading.zone.high === null || reading.value <= reading.zone.high)
}

export function readCheer(
  state: SimulationState,
  observed: { readonly now: ObservationSet; readonly before: ObservationSet },
  streaks: CheerStreaks,
  spent: number,
): { readonly cheer: Cheer | null; readonly streaks: CheerStreaks } {
  const config = state.config
  // The decision being judged was taken at the previous meeting; only what
  // had arrived by then is in play.
  const decidedAt = state.meetingIndex - 1
  const charged = (reading: MandateReading): boolean =>
    reading.id === 'inflation' || hasArrived('employment', config, decidedAt)

  const now = readMandate(publishedView(state, observed.now), config).readings.filter(
    (reading) => reading.kind === 'target' && charged(reading),
  )
  const before = readMandate(publishedView(state, observed.before), config).readings.filter(
    (reading) => reading.kind === 'target' && charged(reading),
  )

  const inflationNow = now.find((reading) => reading.id === 'inflation')
  const inflationBefore = before.find((reading) => reading.id === 'inflation')
  const narrowed =
    inflationNow !== undefined &&
    inflationBefore !== undefined &&
    !inZone(inflationNow) &&
    Math.abs(inflationNow.distance) < Math.abs(inflationBefore.distance) - NARROWING
  const allIn = now.length > 0 && now.every(inZone)

  const next: CheerStreaks = {
    closing: narrowed ? streaks.closing + 1 : 0,
    inZone: allIn ? streaks.inZone + 1 : 0,
  }

  if (spent >= PER_MANDATE_CAP || state.meetingIndex < 1) return { cheer: null, streaks: next }

  // Most significant first: arriving beats holding beats approaching.
  const entered = now.find((reading) => {
    const prior = before.find((entry) => entry.id === reading.id)
    return prior !== undefined && inZone(reading) && !inZone(prior)
  })
  if (entered !== undefined) {
    return { cheer: { kind: 'into_zone', line: `${entered.label} is in the zone.` }, streaks: next }
  }
  if (next.inZone === HELD_RUN) {
    return { cheer: { kind: 'held_zone', line: `${HELD_RUN * 2 === MEETINGS_PER_YEAR ? 'Half a year' : `${HELD_RUN} meetings`} in the zone. Hold it.` }, streaks: next }
  }
  if (next.closing === CLOSING_RUN) {
    return {
      cheer: { kind: 'closing_streak', line: `${CLOSING_RUN} meetings closer in a row. It is working.` },
      streaks: next,
    }
  }
  return { cheer: null, streaks: next }
}
