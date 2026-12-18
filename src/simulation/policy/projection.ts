import type { SeriesId } from '../types/observation.ts'
import type { PolicyPackage } from '../types/policy.ts'
import type { SimulationState } from '../types/state.ts'
import { advanceExpectedState as advanceTrueState, applyEffects } from '../engine/advanceTrueState.ts'
import type { ResolvedEventRecord } from '../types/events.ts'
import { applyPolicyPackage } from '../engine/applyPolicyPackage.ts'
import { getSeries } from '../observation/series.ts'
import { inflationTargetFor } from '../scenarios/scenarios.ts'

/**
 * What this package is expected to do, against doing nothing.
 *
 * The learning mandate's whole promise is that a decision is legible: you can
 * anticipate, then compare with what actually happens. That needs a projection
 * of the *package* — the rate, the words and every standing instrument
 * together — and not of one channel at a time.
 *
 * It is computed by **running the engine twice**. Once with the package, once
 * holding everything where it is, from the same state, and differencing the
 * two. Nothing is estimated, curve-fitted or hand-written: the number the
 * player is shown is the model's own answer to "what does this do", produced
 * by the same code that will produce the answer they get.
 *
 * Two properties make it honest rather than a promise:
 *
 * **Procedural events are switched off in both arms.** They are on in the run
 * the player is actually living, and leaving them on here would fold the luck
 * of the next few meetings into a figure labelled "the effect of your
 * decision". With them off, the two arms share a seed and every random draw,
 * so the difference between them is caused by the package alone — exactly the
 * discipline `testing/harness.ts` uses for every calibration measurement in
 * this project. The copy says so: this is *ceteris paribus*, and the economy
 * will not oblige.
 *
 * **It is the expected path, not one draw of the weather** (QUESTIONS #66).
 * Every random innovation is at its mean (`advanceExpectedState`): the shocks
 * already in the economy fade at their own pace and nothing new arrives. It
 * used to run the live generator forward, which made each meeting's figure a
 * fresh draw of the next two years, moving by points from one meeting to the
 * next with nothing new in the economy. The usual-miss band says how far the
 * weather usually takes the outcome from it.
 *
 * **It never touches the live run.** Both arms are advanced from copies, and
 * the states they produce are discarded. The player's own random sequence is
 * untouched, because nothing is ever written back.
 */

/** How far ahead the projection looks, in meetings. */
export const PROJECTION_HORIZON = 4

/** One projected series, with the counterfactual beside it. */
export interface ProjectedSeries {
  readonly seriesId: SeriesId
  readonly label: string
  readonly unit: string
  readonly decimals: number
  /** Where it stands today. */
  readonly now: number
  /** Where it lands in `PROJECTION_HORIZON` meetings under this package. */
  readonly withPackage: number
  /** Where it lands if the committee changes nothing at all. */
  readonly holding: number
}

export interface PackageProjection {
  readonly horizonMeetings: number
  readonly series: readonly ProjectedSeries[]
  /** True when the package does nothing the projection could show. */
  readonly unchanged: boolean
}

/**
 * The series worth projecting.
 *
 * Deliberately short. The point is to let the player form an expectation they
 * can check, and an expectation about eight numbers is not an expectation. One
 * from each half of the mandate, plus the fastest channel — which is where the
 * effect shows up before either half of the mandate moves at all, and seeing
 * that is half the lesson.
 */
const PROJECTED: readonly SeriesId[] = [
  'headline_inflation',
  'unemployment',
  'market_expected_rate',
]

/** Advances a copy `meetings` times with no player input and no events. */
function coast(state: SimulationState, meetings: number): SimulationState {
  let current = state
  for (let meeting = 0; meeting < meetings; meeting += 1) {
    const applied = applyPolicyPackage(current, { actions: [], communication: null })
    // A hold can only be rejected by a bound the player is already inside, so
    // this is a guard rather than a case: if it ever fires, showing a partial
    // projection would be worse than showing none.
    if (!applied.ok) return current
    current = advanceTrueState(applied.state)
  }
  return current
}

/**
 * Both paths, meeting by meeting, in one pass (QUESTIONS #65): the cockpit's
 * projection over two years. `projectSeries` called once per step coasted the
 * whole way each time, which at sixteen steps is sixteen times the work for
 * the same numbers. Index 0 is today; `withPackage[h]` equals
 * `projectSeries(state, pkg, ids, h)`'s `withPackage`.
 */
export function projectPath(
  state: SimulationState,
  pkg: PolicyPackage,
  seriesIds: readonly SeriesId[],
  horizonMeetings: number,
): Readonly<Record<string, { readonly withPackage: readonly number[]; readonly holding: readonly number[] }>> | null {
  const applied = applyPolicyPackage(state, pkg)
  if (!applied.ok) return null
  const defs = seriesIds.map((id) => getSeries(id)).filter((d) => d !== undefined)
  const out: Record<string, { withPackage: number[]; holding: number[] }> = {}
  for (const d of defs) out[d.id] = { withPackage: [d.read(state.latent)], holding: [d.read(state.latent)] }
  let mine = advanceTrueState(applied.state)
  let held = coast(state, 1)
  for (let h = 1; h <= horizonMeetings; h += 1) {
    if (h > 1) {
      mine = coast(mine, 1)
      held = coast(held, 1)
    }
    for (const d of defs) {
      out[d.id].withPackage.push(d.read(mine.latent))
      out[d.id].holding.push(d.read(held.latent))
    }
  }
  return out
}

/**
 * The projection primitive: any package, any set of series.
 *
 * Both arms are advanced from copies of `state` and then discarded, so the
 * live run's random sequence is untouched however many times this is called.
 * Series the institution does not publish are dropped rather than reported as
 * zero — a fragmentation spread means nothing to a single-sovereign mandate.
 */
export function projectSeries(
  state: SimulationState,
  pkg: PolicyPackage,
  seriesIds: readonly SeriesId[],
  horizonMeetings: number = PROJECTION_HORIZON,
): readonly ProjectedSeries[] | null {
  const applied = applyPolicyPackage(state, pkg)
  if (!applied.ok) return null

  const institution = state.config.institution
  // The package's first meeting, then the committee sitting on its hands; and
  // the same from a state where it never acted at all.
  const withPackage = coast(advanceTrueState(applied.state), horizonMeetings - 1)
  const holding = coast(state, horizonMeetings)

  const series: ProjectedSeries[] = []
  for (const seriesId of seriesIds) {
    const definition = getSeries(seriesId)
    if (definition === undefined) continue
    if (!definition.institutions.includes(institution)) continue
    series.push({
      seriesId,
      label: definition.label,
      unit: definition.unit,
      decimals: definition.decimals,
      now: definition.read(state.latent),
      withPackage: definition.read(withPackage.latent),
      holding: definition.read(holding.latent),
    })
  }
  return series
}

export function projectPackage(
  state: SimulationState,
  pkg: PolicyPackage,
  horizonMeetings: number = PROJECTION_HORIZON,
): PackageProjection | null {
  const series = projectSeries(state, pkg, PROJECTED, horizonMeetings)
  if (series === null) return null

  const unchanged = series.every(
    (entry) =>
      Math.abs(entry.withPackage - entry.holding) < 10 ** -entry.decimals / 2,
  )

  return { horizonMeetings, series, unchanged }
}

/** The inflation objective this projection should be read against. */
export function projectionTarget(state: SimulationState): number {
  return inflationTargetFor(state.config)
}

/** What moved the two-year "if you hold" figure since the last meeting (QUESTIONS #66). */
export interface HoldShift {
  /** The figure the last meeting showed for holding, `horizon` meetings out. */
  readonly before: number
  /** The figure this meeting shows. */
  readonly now: number
  /** The last decision's part: its effect on that date, against holding then. */
  readonly move: number
  /** Everything else: what happened since (shocks, events) and the window moving on a meeting. */
  readonly news: number
  /** Where the series stood at each meeting, as the engine read it (index 0 of each path). */
  readonly startBefore: number
  readonly startNow: number
}

/**
 * Takes the change in the hold forecast apart (QUESTIONS #66).
 *
 * Tester round 7: "A rate rise raised the forecast"; "a projection that holds
 * still, or names what moved it ('+2.1 pt since last meeting: wage round')".
 * The projection is the expected path now, so it moves only when something
 * moves it: the decision taken (`move`, the with-package path against the
 * hold path a meeting further out, from the state it was taken on), or the
 * news since (`news`, the rest). A rise can raise the hold figure only
 * through `news`, and then the cockpit says which news.
 */
export function holdForecastShift(
  previous: SimulationState,
  pkg: PolicyPackage,
  current: SimulationState,
  seriesId: SeriesId,
  horizon: number,
): HoldShift | null {
  const then = projectPath(previous, pkg, [seriesId], horizon + 1)?.[seriesId]
  const nowPath = projectPath(current, { actions: [], communication: null }, [seriesId], horizon)?.[seriesId]
  if (then === undefined || nowPath === undefined) return null
  const before = then.holding[horizon]
  const now = nowPath.holding[horizon]
  const withMove = then.withPackage[horizon + 1]
  const heldThen = then.holding[horizon + 1]
  if (before === undefined || now === undefined || withMove === undefined || heldThen === undefined) return null
  const move = withMove - heldThen
  return { before, now, move, news: now - before - move, startBefore: then.holding[0] ?? before, startNow: nowPath.holding[0] ?? now }
}

/**
 * One event's part in the hold forecast (QUESTIONS #70): the forecast from
 * today's state, less the forecast from the same state with that event's
 * immediate effects taken back and its queued consequences dropped. Its sign
 * says which way the event pushed the forecast, so the cockpit never names an
 * event as the reason for a move it pushed the other way ("higher than last
 * meeting's: import route reopens and gas prices retrace", tester round 9).
 * Approximate: the immediate effects have run through one meeting of the
 * economy already, and are taken back at their face value.
 */
export function eventForecastPart(
  state: SimulationState,
  record: ResolvedEventRecord,
  seriesId: SeriesId,
  horizon: number,
): number | null {
  const undone = applyEffects(state.latent, record.immediate.map((effect) => ({ ...effect, delta: -effect.delta })))
  const without: SimulationState = { ...state, latent: undone, pendingEffects: state.pendingEffects.filter((entry) => entry.eventId !== record.eventId) }
  const hold: PolicyPackage = { actions: [], communication: null }
  const withIt = projectPath(state, hold, [seriesId], horizon)?.[seriesId]?.holding[horizon]
  const withoutIt = projectPath(without, hold, [seriesId], horizon)?.[seriesId]?.holding[horizon]
  if (withIt === undefined || withoutIt === undefined) return null
  return withIt - withoutIt
}
