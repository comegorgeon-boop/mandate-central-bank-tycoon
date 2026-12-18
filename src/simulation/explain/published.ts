import type { SeriesId, ObservationSet } from '../types/observation.ts'
import type { LatentState, SimulationState } from '../types/state.ts'

/**
 * The economy as it was **published** — the only economy a player sees.
 *
 * > "Maintain two layers of state: a latent true economic state, used by the
 * > simulation; an observed information set, shown to the player. Never leak
 * > latent state through the client UI." — the original specification
 *
 * and the briefing's own fifth point says the same to the player: *you will
 * never see the economy as it is, only as it was measured.*
 *
 * It was not true. The board's three gauges, the order line ("the only thing
 * you have to read"), the dispatches and the bulletin's before-and-after all
 * read `state.latent` — the true economy, including the natural rate of
 * unemployment, which no statistical agency publishes. Meanwhile every panel
 * read the observation set. So the same screen carried two inflations: 4.9 %
 * on the gauge and 5.1 % on the Prices panel, in the first capture of the
 * winter's five-minute walk (JOURNAL 30). At easy the gap is small; at hard,
 * where the whole difficulty is that the readings are noisy, lagged and
 * revised, the board was quietly handing the player the answer.
 *
 * This builds a `LatentState`-shaped view with the displayable fields
 * overwritten by what was published, so the existing explainers keep their
 * signatures and simply stop seeing the truth:
 *
 * - inflation, core, unemployment, growth, long-run expectations — the latest
 *   published value; if this release is missing, the previous one; if both,
 *   the last value in the published trend.
 * - **the natural rate of unemployment** — the estimate in force when the
 *   mandate opened, held: the agency's figure, not the drifting truth.
 *
 * What it does not touch: the drivers of the inflation decomposition (supply
 * shock, demand, expectations shares). Those are the staff's *explanation* and
 * are labelled as one; whether they too should be estimated rather than true
 * is QUESTIONS #30.
 */

export function latestPublished(observation: ObservationSet, id: SeriesId): number | null {
  const reading = observation.indicators[id]
  if (reading === undefined) return null
  if (reading.value !== null) return reading.value
  if (reading.previous !== null) return reading.previous
  for (let index = reading.trend.length - 1; index >= 0; index -= 1) {
    const value = reading.trend[index]
    if (value !== null) return value
  }
  return null
}

export function publishedView(state: SimulationState, observation: ObservationSet): LatentState {
  const latent = state.latent
  const opening = state.history[0]?.latent ?? latent
  // Falling back to the opening, never to the truth: at the first meeting the
  // two are the same, and after it a series with nothing published at all
  // shows what was known when the mandate began.
  const pick = (id: SeriesId, fallback: number): number => latestPublished(observation, id) ?? fallback
  return {
    ...latent,
    inflationHeadline: pick('headline_inflation', opening.inflationHeadline),
    inflationCore: pick('core_inflation', opening.inflationCore),
    unemployment: pick('unemployment', opening.unemployment),
    realGrowth: pick('real_growth', opening.realGrowth),
    expectedInflationLong: pick('inflation_expectations', opening.expectedInflationLong),
    expectedInflationShort: pick('inflation_expectations_1y', opening.expectedInflationShort),
    naturalUnemployment: opening.naturalUnemployment,
  }
}
