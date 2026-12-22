import {
  committeeViews,
  committeeVote,
  drawnDrift,
  forecastDrift,
  forecastMiss,
  holdForecastShift,
  eventForecastPart,
  latestPublished,
  projectPath,
  type CommitteeVote,
  type MandateReading,
  type PolicyPackage,
  type RunSession,
} from '../../../simulation/index.ts'
import { shown as printed, type State } from '../../../components/instrument/parts.tsx'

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
  // Judged on the figure as printed, against the zone as printed: 4.7 % read
  // "on target" at one meeting and "a bit high" at the next with the same
  // 4.7 on screen, because 4.66 and 4.74 straddle an edge of 4.70 (tester
  // round 6). One decimal, as the gauge prints it.
  // `toFixed`, as `fmt` prints (QUESTIONS #77): Math.round put 2.55 at 2.6
  // where the tile printed 2.5, so "2.5 % a bit high" stood beside a goal
  // whose zone ends at 2.5 (round 11).
  const shown = (x: number) => Number(x.toFixed(1))
  const value = shown(reading.value)
  const high = reading.zone.high === undefined || reading.zone.high === null ? Infinity : shown(reading.zone.high)
  if (value >= shown(reading.zone.low) && value <= high) return { state: 'good', word: 'on target' }
  const miss = Math.abs(value - reading.objective)
  const side = value > reading.objective ? 'high' : 'low'
  if (miss <= 1) return { state: 'watch', word: `a bit ${side}` }
  if (miss <= 3) return { state: 'bad', word: `too ${side}` }
  return { state: 'bad', word: `far too ${side}` }
}

/** Rising, flat or falling against the previous published reading. */
export function headingOf(now: number, before: number | undefined): -1 | 0 | 1 {
  if (before === undefined || Math.abs(now - before) < 0.05) return 0
  return now > before ? 1 : -1
}

/**
 * Meetings ahead the projection runs: two years (QUESTIONS #65). A rate move
 * builds for six to eight quarters, and at one year the cockpit showed a
 * fraction of it: a +75 moved the one-year figure by 0.1–0.4 pt, which the
 * testers read as "my moves are worth nothing". Drawn every `STEP` meetings.
 */
export const HORIZON = 16
export const STEP = 2

export interface Path {
  /** Index 0 is now; then one point every `STEP` meetings, to `HORIZON`. */
  readonly withYou: readonly number[]
  readonly without: readonly number[]
  /**
   * How far the projection usually misses at each point (two times in three
   * the outcome lands inside), measured (`config/forecastBand.ts`).
   */
  readonly band: readonly number[]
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
 * Where inflation without energy and unemployment go over the next two
 * years, with this move and if you hold: the engine run from copies, events
 * off, so the gap is the move alone, with the band its usual miss.
 */
export function projectionOf(session: RunSession, pkg: PolicyPackage, now: { readonly inflation: number; readonly jobs: number }): Projection | null {
  const paths = projectPath(session.state, pkg, ['core_inflation', 'unemployment'], HORIZON)
  if (paths === null) return null
  const core = paths.core_inflation
  const jobs = paths.unemployment
  if (core === undefined || jobs === undefined) return null
  const difficulty = session.state.config.difficulty
  // Today is the published figure; the steps are the engine's, moved by the
  // same gap so a path starts where the gauge stands.
  // The events' mean drift rides on both paths (QUESTIONS #70): the forecast
  // is the expected road, events included on average, so holding is not read
  // as a promise that no shock will come. A move's gap to holding is unchanged.
  // Since QUESTIONS #77 the drift and the band are drawn from this economy's
  // own futures (`drawnDrift`): a stressed economy draws more and costlier
  // shocks than the pooled mean, and its miss is wider. The pooled tables
  // stay as the fallback (a historical mandate: zero drift, measured band).
  const own = drawnDrift(session.state, HORIZON)
  const drift = (series: 'core' | 'jobs', h: number) => (own === null ? forecastDrift(difficulty, series, h, true) : own[series][h] ?? 0)
  const at = (xs: readonly number[], shift: number, series: 'core' | 'jobs') => [xs[0]! + shift, ...Array.from({ length: HORIZON / STEP }, (_, i) => xs[(i + 1) * STEP]! + shift + drift(series, (i + 1) * STEP))]
  const ci = now.inflation - core.withPackage[0]!
  const cj = now.jobs - jobs.withPackage[0]!
  const band = (series: 'core' | 'jobs') => [0, ...Array.from({ length: HORIZON / STEP }, (_, i) => (own === null ? forecastMiss(difficulty, series, (i + 1) * STEP) : (series === 'core' ? own.coreBand : own.jobsBand)[(i + 1) * STEP] ?? 0))]
  return {
    inflation: { withYou: at(core.withPackage, ci, 'core'), without: at(core.holding, ci, 'core'), band: band('core') },
    jobs: { withYou: at(jobs.withPackage, cj, 'jobs'), without: at(jobs.holding, cj, 'jobs'), band: band('jobs') },
  }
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
  return committeeVote(committeeViews(session.observation, institution, difficulty), move, institution)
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

/**
 * What moved the two-year "if you hold" figure for inflation since the last
 * meeting, in one line (QUESTIONS #66): "+2.1 since last meeting: Wage round
 * settles well above expectations". Null when it moved under a tenth of what
 * the gauge prints, or at the first meeting. A rise that is followed by a
 * higher hold figure always names the news that did it, and its own part.
 */
export function holdShiftLine(session: RunSession): string | null {
  const previous = session.previousState ?? null
  const last = session.decisions.at(-1)
  if (previous === null || last === undefined) return null
  const shift = holdForecastShift(previous, last.package, session.state, 'core_inflation', HORIZON)
  if (shift === null) return null
  // As the lane prints it: the published figure today, the engine's steps.
  const shown = (value: number, published: number | undefined, latent: number) => value + (published === undefined ? 0 : published - latent)
  const before = shown(shift.before, (session.previousObservation === null ? undefined : (latestPublished(session.previousObservation, 'core_inflation') ?? undefined)), shift.startBefore)
  const now = shown(shift.now, (latestPublished(session.observation, 'core_inflation') ?? undefined), shift.startNow)
  // `shown`, not Number(fmt()): fmt prints a typographic minus (#66's NaN).
  const total = printed(now) - printed(before)
  if (Math.abs(total) < 0.25) return null
  const news = total - shift.move
  // The event named is one that pushed the forecast the way it moved, the
  // largest such (QUESTIONS #70); none, and the line says "the news since".
  const records = [...(session.majorEvent === null ? [] : [session.majorEvent]), ...session.minorEvents]
  const pushing = records
    .map((record) => ({ record, part: eventForecastPart(session.state, record, 'core_inflation', HORIZON) ?? 0 }))
    .filter((entry) => Math.sign(entry.part) === Math.sign(total) && Math.abs(entry.part) >= 0.05)
    .sort((a, b) => Math.abs(b.part) - Math.abs(a.part))
  const event = pushing[0]?.record.title ?? null
  // In words, not figures: the lane above already prints both hold figures,
  // and the phone default screen has a budget of 13 (QUESTIONS #66).
  const moved = Math.abs(shift.move) >= 0.05
  // The decision carries it: say so, and nothing else.
  // Named as the forecast it is (QUESTIONS #68): "If you hold: down since
  // last meeting, the economy ran cooler" over an inflation print that had
  // risen read as a claim about today's figure (tester round 8), and "ran
  // cooler" was a guess the engine had not made.
  const where = `Two-year forecast if you hold: ${total > 0 ? 'higher' : 'lower'} than last meeting's`
  // A hold is not a move (QUESTIONS #70): "mostly your last move" after a
  // hold named the statement or the tools that moved it as a rate move.
  const rateMoved = last.package.actions.some((action) => action.instrument === 'policy_rate' && action.magnitude !== 0)
  const toolsMoved = last.package.actions.some((action) => action.instrument !== 'policy_rate')
  const yourLast = rateMoved ? 'your last move' : toolsMoved ? 'your last tools' : 'your last statement'
  if (moved && Math.abs(shift.move) >= Math.abs(news)) return `${where}, mostly ${yourLast}`
  const cause = event !== null ? event.charAt(0).toLowerCase() + event.slice(1) : 'the news since'
  const yours = !moved ? '' : Math.sign(shift.move) === Math.sign(total) ? `, and ${yourLast}` : `, against ${yourLast}`
  return `${where}: ${cause}${yours}`
}
