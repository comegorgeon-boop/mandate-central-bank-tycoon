import {
  committeeViews,
  committeeVote,
  projectSeries,
  type CommitteeVote,
  type MandateReading,
  type PolicyPackage,
  type RunSession,
} from '../../../simulation/index.ts'
import type { State } from '../../../components/instrument/parts.tsx'

/**
 * What the cockpit reads off the session, as pure functions. Published
 * figures only: nothing here touches the true economy.
 */

/**
 * The honest word for where a target reading is.
 *
 * Measured from the objective, not from the edge of the zone: a test player
 * read "a bit high" beside 3.5 % against a 2 % goal and was right to object.
 * Inside the zone it is on target; within a point of the objective it is "a
 * bit" off; within three points it is "too" high or low; beyond, "far too".
 */
export function verdictOf(reading: Pick<MandateReading, 'kind' | 'value' | 'objective' | 'zone'>): { readonly state: State; readonly word: string } {
  if (reading.kind === 'guard') {
    if (reading.value <= reading.zone.low) return { state: 'bad', word: 'shrinking' }
    if (reading.value < 1) return { state: 'watch', word: 'weak' }
    return { state: 'good', word: 'growing' }
  }
  const high = reading.zone.high ?? Infinity
  if (reading.value >= reading.zone.low && reading.value <= high) return { state: 'good', word: 'on target' }
  const miss = Math.abs(reading.value - reading.objective)
  const side = reading.value > reading.objective ? 'high' : 'low'
  if (miss <= 1) return { state: 'watch', word: `a bit ${side}` }
  if (miss <= 3) return { state: 'bad', word: `too ${side}` }
  return { state: 'bad', word: `far too ${side}` }
}

/** Rising, flat or falling against the previous published reading. */
export function headingOf(now: number, before: number | undefined): -1 | 0 | 1 {
  if (before === undefined || Math.abs(now - before) < 0.05) return 0
  return now > before ? 1 : -1
}

/** Meetings ahead the projection runs: a rate peaks quarters after it is made. */
export const HORIZON = 8

export interface Path {
  /** Index 0 is now; 1..HORIZON are meetings ahead. */
  readonly withYou: readonly number[]
  readonly without: readonly number[]
}

export interface Projection {
  readonly inflation: Path
  readonly jobs: Path
}

export function ratePackage(move: number, extra: PolicyPackage['actions'] = []): PolicyPackage {
  return {
    actions: [...(move === 0 ? [] : [{ instrument: 'policy_rate', magnitude: move } as const]), ...extra],
    communication: null,
  }
}

/**
 * Where inflation without energy and unemployment go over the next eight
 * meetings, with this move and doing nothing: the engine run from copies,
 * events off, so the gap is the move alone (the same data as `TradeOff`).
 */
export function projectionOf(session: RunSession, pkg: PolicyPackage, now: { readonly inflation: number; readonly jobs: number }): Projection | null {
  const iw: number[] = [now.inflation]
  const ih: number[] = [now.inflation]
  const uw: number[] = [now.jobs]
  const uh: number[] = [now.jobs]
  for (let h = 1; h <= HORIZON; h += 1) {
    const series = projectSeries(session.state, pkg, ['core_inflation', 'unemployment'], h)
    if (series === null) return null
    const core = series.find((x) => x.seriesId === 'core_inflation')
    const jobs = series.find((x) => x.seriesId === 'unemployment')
    if (core === undefined || jobs === undefined) return null
    iw.push(core.withPackage)
    ih.push(core.holding)
    uw.push(jobs.withPackage)
    uh.push(jobs.holding)
  }
  return { inflation: { withYou: iw, without: ih }, jobs: { withYou: uw, without: uh } }
}

export interface Scale {
  readonly min: number
  readonly max: number
}

/** A scale fixed for the meeting, wide enough for the knob at either end. */
export function scaleOf(paths: readonly (readonly number[])[], low: number, high: number): Scale {
  const all = paths.flat()
  return { min: Math.min(low, ...all) - 0.3, max: Math.max(high, ...all) + 0.3 }
}

/**
 * How the committee would vote on this move — the engine's own vote, on the
 * figures the committee has in front of it, so the meter and the record that
 * follows the decision can never disagree.
 */
export function likelyVote(session: RunSession, move: number): CommitteeVote {
  const { institution, difficulty } = session.state.config
  return committeeVote(committeeViews(session.observation, institution, difficulty), move)
}

/** The committee in one word, for the meter's lid. */
export function committeeWord(vote: CommitteeVote): string {
  const total = vote.inFavour + vote.against
  if (total === 0) return 'no vote'
  if (vote.against === 0) return 'all with you'
  if (vote.inFavour > vote.against) return 'majority'
  if (vote.inFavour === vote.against) return 'split'
  return 'against you'
}

/** A reserve in one word, for a meter shown without its figure. */
export function reserveWord(value: number): string {
  if (value >= 70) return 'strong'
  if (value >= 45) return 'fair'
  if (value >= 25) return 'thin'
  return 'critical'
}
