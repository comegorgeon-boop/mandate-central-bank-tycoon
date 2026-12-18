import {
  inflationTargetFor,
  sustainableRateFor,
  type ObservationSet,
  type RunConfig,
  type SeriesId,
} from '../../../simulation/index.ts'
import { TrendChart, readings } from '../../../components/TrendChart.tsx'

/**
 * The mandate so far, as three lines.
 *
 * The primary interface, and placed where the primary interface belongs:
 * above everything, before any prose. A played mandate reported that by the
 * fifth meeting the player had stopped reading and was looking only at the
 * charts — which is not a failure of attention, it is the correct instinct
 * about what a macroeconomic series is for. The direction of travel decides
 * the policy; the current print rarely does.
 *
 * Three charts rather than one with three lines on it. Inflation is a
 * percentage near two, unemployment a percentage near five and the policy rate
 * a percentage anywhere from zero to eight: sharing an axis would flatten all
 * three into a band, and giving each its own axis on one chart produces a
 * picture that cannot be read without a legend nobody reads. Separate panels
 * with separate scales say more and ask less.
 *
 * Each carries the line it is judged against — the objective, the sustainable
 * rate of unemployment, the neutral rate — because "where is it relative to
 * where it should be" is the only question being asked of any of them, and a
 * chart that leaves the reader to hold the reference in their head is a chart
 * that will be misread.
 */

/*
 * One colour per variable (DESIGN-SYSTEM §1), written out literally so
 * Tailwind and `check:classes` can see every name. The rate is drawn in ink:
 * it is the lever, not a variable judged against a target.
 */
const SWATCH: Readonly<Record<string, string>> = {
  headline_inflation: 'rm-chart-swatch rm-chart-swatch--infl',
  core_inflation: 'rm-chart-swatch rm-chart-swatch--infl',
  unemployment: 'rm-chart-swatch rm-chart-swatch--jobs',
  policy_rate: 'rm-chart-swatch rm-chart-swatch--rate',
}
const INK: Readonly<Record<string, string>> = {
  headline_inflation: 'text-infl-ink',
  core_inflation: 'text-infl-ink',
  unemployment: 'text-jobs-ink',
  policy_rate: 'text-ink',
}
const CHART: Readonly<Record<string, string>> = {
  headline_inflation: 'rm-chart--infl',
  core_inflation: 'rm-chart--infl',
  unemployment: 'rm-chart--jobs',
  policy_rate: 'rm-chart--rate',
}

interface Series {
  readonly id: SeriesId
  readonly label: string
  readonly reference: number | null
  readonly referenceLabel: string
}

function nominalNeutral(observation: ObservationSet): number | null {
  const real = observation.indicators.neutral_rate_estimate?.value ?? null
  const expected = observation.indicators.inflation_expectations_1y?.value ?? null
  return real === null || expected === null ? null : real + expected
}

function seriesFor(
  config: RunConfig,
  observation: ObservationSet,
): readonly Series[] {
  return [
    {
      // The measure the mandate is scored on (QUESTIONS #65, #66): the room
      // printed headline "7.00 % — 5.00 pp above the objective" beside a desk
      // scoring inflation without energy at 3.5 (tester round 7). Headline
      // where a mandate publishes no core.
      id: observation.indicators.core_inflation === undefined ? 'headline_inflation' : 'core_inflation',
      label: observation.indicators.core_inflation === undefined ? 'Inflation' : 'Inflation without energy',
      // The mandate's own objective, not the institution's. A historical
      // mandate may have been run to a different one — 1929-33 to a stable
      // price level — and a dashed line at 2 % would be the chart arguing with
      // the scenario.
      reference: inflationTargetFor(config),
      referenceLabel: 'objective',
    },
    {
      id: 'unemployment',
      label: 'Unemployment',
      reference: sustainableRateFor(config),
      referenceLabel: 'sustainable rate',
    },
    {
      id: 'policy_rate',
      label: 'Policy rate',
      // The neutral rate is an *estimate* and is published as one, so it is
      // read off the observation rather than assumed: at hard it carries the
      // same error as everything else, and drawing a confident line through a
      // number the player has only a noisy read of would be the interface
      // claiming a precision the mode deliberately withholds.
      //
      // In nominal terms: the published estimate is a *real* rate, and the
      // line it is drawn against is nominal. Drawn raw, the panel said
      // "3.19 pp above the neutral rate" beside a stance block reading
      // "accommodative" — found playing ECB medium. Expected inflation a year
      // out converts it, as the stance block does.
      reference: nominalNeutral(observation),
      referenceLabel: 'neutral rate, nominal',
    },
  ]
}

export function MandateChartPanel({
  observation,
  config,
}: {
  readonly observation: ObservationSet
  /**
   * The run's own configuration, not just its institution.
   *
   * The two reference lines this panel draws — the objective and the
   * sustainable rate — are properties of the *mandate* rather than of the
   * institution, and a historical one may have been run to different ones.
   */
  readonly config: RunConfig
}) {
  const series = seriesFor(config, observation)
  const plotted = series
    .map((entry) => ({ entry, reading: observation.indicators[entry.id] }))
    .filter(
      (row): row is { entry: Series; reading: NonNullable<typeof row.reading> } =>
        row.reading !== undefined,
    )

  if (plotted.length === 0) return null

  return (
    <section
      aria-labelledby="mandate-chart-heading"
      className="animate-rise in-plate mx-1.5 mt-4 p-4 sm:p-5"
      data-mandate-charts=""
    >
      <h2
        id="mandate-chart-heading"
        className="rm-title"
      >
        The mandate so far
      </h2>

      {/* Said once, above all three, and only while it is true of all three:
          a per-series copy of this sentence turned the opening panel into a
          column of identical apologies. */}
      {plotted.every(({ reading }) => readings(reading.trend) < 2) && (
        <p className="mt-1 text-xs text-ink-soft">
          No trends yet — two published readings are needed before a line means
          anything.
        </p>
      )}

      <div className="mt-3 grid gap-5 sm:grid-cols-3">
        {plotted.map(({ entry, reading }) => {
          const value = reading.value
          const gap = value === null || entry.reference === null
            ? null
            : value - entry.reference
          return (
            <div key={entry.id}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="in-label text-ink">
                  <span aria-hidden="true" className={SWATCH[entry.id]} />
                  {entry.label}
                </span>
                <span className={`in-num text-2xl ${INK[entry.id]}`}>
                  {/* One decimal, as the board and the order print it (QUESTIONS #70). */}
                  {value === null ? '—' : value.toFixed(1)}
                  <span className="ml-0.5 text-xs font-bold">%</span>
                </span>
              </div>
              <p className="mt-1 text-xs text-ink-soft">
                {/* Three different nulls, and conflating them misleads. No
                    *reading* means the release did not arrive — routine, and
                    the chart behind it still has history. No *reference* means
                    the estimate it is judged against is itself unpublished,
                    which happens to the neutral rate at hard. */}
                {value === null
                  ? 'No release this meeting. The chart holds what was published before.'
                  : entry.reference === null
                    ? `The ${entry.referenceLabel} is not published this meeting.`
                    : Math.abs(gap!) < 0.05
                      ? `On the ${entry.referenceLabel}.`
                      : `${Math.abs(Math.round(value! * 10) / 10 - entry.reference!).toFixed(1)} pt ${gap! > 0 ? 'above' : 'below'} the ${entry.referenceLabel}.`}
              </p>
              <div className={`mt-1.5 ${CHART[entry.id]}`}>
                <TrendChart
                  label={entry.label}
                  values={reading.trend}
                  reference={entry.reference}
                  referenceLabel={entry.referenceLabel}
                />
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
