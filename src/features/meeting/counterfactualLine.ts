import {
  FROZEN_LABEL,
  inflationTargetFor,
  type FrozenSet,
  type SeriesAttribution,
  type SimulationState,
} from '../../simulation/index.ts'

/**
 * One line saying what your policy has actually done.
 *
 * The player's complaint, and it was the right one: nothing on screen showed
 * the effect of any instrument except the rate, and the one thing the game
 * said about the rate under a supply shock was that it did not work. This is
 * the answer, and it is exact rather than estimated — the engine is
 * deterministic, so the counterfactual is a second run of the real thing with
 * the same shocks and a different decision log. See
 * `simulation/counterfactual/counterfactual.ts`.
 *
 * **One line, and it replaces text rather than adding it.** The screen's
 * problem is that there is too much on it; an exact counterfactual printed
 * underneath three paragraphs of hedging would be one more thing not to read.
 * It takes the slot the "your decision" entry used to occupy.
 *
 * What it says is chosen by what actually moved. A mandate whose tightening is
 * holding inflation down gets the inflation line; one whose easing is holding
 * unemployment down gets that one; one whose policy has not yet reached
 * anything is told so plainly, because "it has not arrived yet" is a fact
 * about the lag and not a failure — and it is the single most useful thing a
 * player can know in the first four meetings.
 */

/** Below this, in the series' own units, nothing has arrived worth saying. */
const ARRIVED = 0.05

/** A lever has to carry this share of the total before it is worth naming. */
const DOMINANT_SHARE = 0.55

export interface CounterfactualLine {
  readonly headline: string
  readonly detail: string
  /** True when the policy has visibly done something. */
  readonly arrived: boolean
  /** Not arrived, but the market path has moved: the lag, at its first step. */
  readonly marketsMoved?: boolean
  /**
   * Doing nothing would already have ended the mandate (QUESTIONS #62): from
   * then on there is no economy to compare with, only that ending.
   */
  readonly nothingEnded?: { readonly meeting: number; readonly label: string }
  /**
   * Where doing nothing stands today, so the claim can be checked (QUESTIONS
   * #66): its rate (the one found at meeting 1), its belief in the target and
   * its real rate. "8.9 pt lower" grew like a counter while the screen's
   * inflation sat still (tester round 7), with nothing on screen saying why.
   */
  readonly nothing?: { readonly rate: number; readonly anchor: number; readonly realRate: number; readonly core: number }
  /**
   * What the figure is judged against (QUESTIONS #70): the lead series'
   * objective, and your rate today beside doing nothing's. "Your policy +0.5
   * pt" sat in an alarm pink over "2.0 % on target", and "0.4 pt higher than
   * if you had never moved the rate" stood for twelve meetings with the rate
   * back where doing nothing has it (tester round 9).
   */
  readonly judged?: { readonly objective: number; readonly rateNow: number; readonly rateNothing: number }
  /**
   * The other mandate figure, where your policy moved it too (QUESTIONS #73):
   * said in words beside the lead, so the screen shows both halves of what
   * the policy is doing without a second figure.
   */
  readonly also?: { readonly series: 'inflation without energy' | 'unemployment'; readonly value: number }
  /**
   * The recap in one figure (BRIEF 2d): the difference your decisions have
   * made to the series they moved most, and what that series is. Null when
   * nothing has arrived — the recap then says so in words, because "the lag"
   * is the lesson, not a zero.
   */
  readonly figure: {
    readonly value: number
    readonly decimals: number
    readonly unit: string
    readonly series: string
    /** Where it is, and where it would be had you done nothing. */
    readonly actual: number
    readonly counterfactual: number
  } | null
}

/**
 * The line with doing nothing's own figures beside it (QUESTIONS #66), and
 * what it is judged against (#70): the board's own objective, the opening's
 * sustainable rate for unemployment (`explain/published.ts`), not the true
 * one, which drifts (QUESTIONS #77: "7.6 against 7.0, further from target"
 * under a printed target of 7.5).
 */
export function withNothing(line: CounterfactualLine | null, arm: SimulationState | undefined, real?: SimulationState): CounterfactualLine | null {
  if (line === null || arm === undefined) return line
  const l = arm.latent
  const objective =
    real === undefined ? null : line.figure?.series === 'inflation without energy' ? inflationTargetFor(real.config) : line.figure?.series === 'unemployment rate' ? (real.history[0]?.latent ?? real.latent).naturalUnemployment : null
  return {
    ...line,
    nothing: { rate: l.policyRate, anchor: l.anchoring * 100, realRate: l.policyRate - l.expectedInflationShort, core: l.inflationCore },
    ...(objective === null || real === undefined ? {} : { judged: { objective, rateNow: real.latent.policyRate, rateNothing: l.policyRate } }),
  }
}

/** "; unemployment higher too", the other half of the mandate in words (QUESTIONS #73). */
export function alsoWords(line: CounterfactualLine | null): string {
  const also = line?.also
  if (also === undefined) return ''
  return `; ${also.series} ${also.value > 0 ? 'higher' : 'lower'} than doing nothing's`
}

/** ", closer to target" or ", further from target"; nothing when level (QUESTIONS #70). */
export function toward(verdict: ReturnType<typeof policyVerdict>): string {
  if (verdict === null || verdict.tone === 'level') return ''
  return verdict.tone === 'closer' ? ', closer to target' : ', further from target'
}

/** Within this of doing nothing's rate, your rate is "the same": half the desk's smallest step. */
const SAME_RATE = 0.125

/**
 * Whether your policy's figure helped (QUESTIONS #70): closer to the series'
 * objective than doing nothing, further, or level, on the printed figures;
 * and whether it is what earlier moves left, your rate being back at doing
 * nothing's. The colour follows the objective, not the sign: +0.5 pt of
 * inflation is good news below target and bad news above it.
 */
export function policyVerdict(
  line: CounterfactualLine | null,
  figure: CounterfactualLine['figure'],
): { readonly tone: 'closer' | 'further' | 'level'; readonly residue: boolean } | null {
  const judged = line?.judged
  if (figure === null || judged === undefined) return null
  const round = (x: number) => Number(x.toFixed(figure.decimals))
  const you = Math.abs(round(figure.actual) - judged.objective)
  const nothing = Math.abs(round(figure.counterfactual) - judged.objective)
  const tone = Math.abs(you - nothing) < 10 ** -figure.decimals / 2 ? 'level' : you < nothing ? 'closer' : 'further'
  return { tone, residue: Math.abs(judged.rateNow - judged.rateNothing) < SAME_RATE }
}

/** The line once doing nothing would already have ended the mandate (#62). */
export function endedLine(ended: { readonly meeting: number; readonly label: string }): CounterfactualLine {
  const label = ended.label.charAt(0).toLowerCase() + ended.label.slice(1)
  return {
    arrived: true,
    figure: null,
    nothingEnded: ended,
    headline: `Doing nothing would have ended your mandate at meeting ${ended.meeting}`,
    detail:
      `Replayed without your decisions, the same shocks end it there: ${label}. ` +
      'From that meeting there is no economy left to compare yours with.',
  }
}

function signed(value: number, decimals: number): string {
  return `${value > 0 ? '+' : '−'}${Math.abs(value).toFixed(decimals)}`
}

/** The lever doing most of the work, where one clearly is. */
function dominantLever(
  attribution: SeriesAttribution,
): { readonly lever: FrozenSet; readonly share: number } | null {
  const entries = Object.entries(attribution.byLever) as [FrozenSet, number][]
  if (entries.length === 0 || Math.abs(attribution.total) < ARRIVED) return null

  // Only levers pushing the same way as the total. A lever pulling against it
  // is a real and interesting fact, but it is not "what is doing this".
  const sameWay = entries.filter(
    ([, value]) => value * attribution.total > 0,
  )
  if (sameWay.length === 0) return null

  const [lever, value] = sameWay.reduce((best, entry) =>
    Math.abs(entry[1]) > Math.abs(best[1]) ? entry : best,
  )
  const share = Math.abs(value) / Math.abs(attribution.total)
  return share >= DOMINANT_SHARE ? { lever, share } : null
}

export function counterfactualLine(
  attributions: readonly SeriesAttribution[],
  meetingIndex: number,
): CounterfactualLine | null {
  if (attributions.length === 0) return null

  // The series your policy has moved most, measured against its own published
  // precision so a tenth of a point of inflation outranks a tenth of a point
  // of an index that swings by ten.
  const ranked = [...attributions].sort(
    (a, b) =>
      Math.abs(b.total) * 10 ** b.decimals - Math.abs(a.total) * 10 ** a.decimals,
  )
  // Only the mandate's two figures lead (test round 3: "market-implied rate,
  // 1 year 0.1 pt higher" read as jargon on the cockpit and the effect). The
  // market path moving alone is the lag, and is said as such below.
  const mandate = ranked.filter((entry) => entry.seriesId === 'core_inflation' || entry.seriesId === 'unemployment')
  // The one your policy moved most leads, compared as printed; inflation on a
  // tie (QUESTIONS #73). Core used to lead whenever it had moved at all, so
  // "Your policy: 0.1 pt" stood for whole mandates over an unemployment rate
  // the same policy held 0.7 pt away from doing nothing's (tester round 10).
  const printed = (entry: SeriesAttribution) => Math.round(Math.abs(entry.total) * 10 ** entry.decimals)
  const core = mandate.find((entry) => entry.seriesId === 'core_inflation')
  const jobs = mandate.find((entry) => entry.seriesId === 'unemployment')
  const objective =
    core !== undefined && Math.abs(core.total) >= ARRIVED && (jobs === undefined || printed(core) >= printed(jobs)) ? core : undefined
  const lead = objective ?? mandate.filter((entry) => Math.abs(entry.total) >= ARRIVED)[0] ?? mandate[0] ?? ranked[0]
  const second = mandate.find((entry) => entry !== lead && Math.abs(entry.total) >= 0.15)
  const marketsMoved = ranked.some((entry) => entry.seriesId === 'market_expected_rate' && Math.abs(entry.total) >= ARRIVED)

  if (Math.abs(lead.total) < ARRIVED || lead.seriesId === 'market_expected_rate') {
    return {
      arrived: false,
      marketsMoved,
      figure: null,
      // Said of *your policy*, never of prices and jobs: those may well have
      // moved on their own, and "prices and jobs have not moved yet" under
      // "4.0 %, down from 4.6" denied what the screen showed (naive tester,
      // round 4). What has not arrived is your share of the move.
      headline: marketsMoved
        ? 'Your policy has moved markets, not yet prices and jobs'
        : meetingIndex < 3
          ? 'Nothing you have done has reached prices or jobs yet'
          : 'Your policy is not moving prices or jobs yet',
      detail:
        'Replayed without your decisions, this economy is where it already ' +
        'is. That is the lag, not a failure of the instrument: a rate change ' +
        'peaks quarters after it is made, and the meetings before it lands ' +
        'look exactly like this one.',
    }
  }

  // Named as the board names it, so the line and the gauge are one figure.
  const noun = lead.seriesId === 'core_inflation' ? 'inflation without energy' : lead.label.toLowerCase()
  const dominant = dominantLever(lead)
  const unit = lead.unit.startsWith('%') ? '%' : lead.unit
  const show = (value: number): string => `${value.toFixed(lead.decimals)} ${unit}`

  const headline =
    lead.total < 0
      ? `Without ${FROZEN_LABEL.everything}, ${noun} would be at ${show(lead.counterfactual)}`
      : `${noun[0].toUpperCase()}${noun.slice(1)} is ${signed(lead.total, lead.decimals)} higher than if you had never moved the rate`

  const detail =
    `It is at ${show(lead.actual)}. The difference of ` +
    `${signed(lead.total, lead.decimals)} is exactly what your decisions have ` +
    'delivered so far — the same shocks, replayed without them.' +
    (dominant === null
      ? ' No single lever accounts for most of it; it is the package.'
      : ` Most of it is ${FROZEN_LABEL[dominant.lever]}: ${Math.round(dominant.share * 100)} % of the total.`)

  return {
    arrived: true,
    headline,
    detail,
    // A difference between two percentages is in points: "+0.92 %" read as a rate.
    figure: { value: lead.total, decimals: lead.decimals, unit: unit === '%' ? 'pt' : unit, series: noun, actual: lead.actual, counterfactual: lead.counterfactual },
    ...(second === undefined
      ? {}
      : { also: { series: second.seriesId === 'core_inflation' ? 'inflation without energy' : 'unemployment', value: second.total } }),
  }
}

/**
 * The recap's figure as the screens print it (QUESTIONS #66): the gap between
 * the two figures shown, each rounded as it is printed, read from the
 * published value. The effect screen and the desk's "Your policy" printed
 * "0.2 pt lower" and "−0.1 pt" for one meeting (tester round 7): one rounded
 * the two figures, the other the unrounded gap. Null when both print the same.
 */
export function printedFigure(
  figure: CounterfactualLine['figure'],
  shown: number | null,
): CounterfactualLine['figure'] {
  if (figure === null) return null
  const you = shown ?? figure.actual
  const round = (x: number) => Number(x.toFixed(figure.decimals))
  const gap = round(you) - round(you - figure.value)
  if (Math.abs(gap) < 10 ** -figure.decimals / 2) return null
  return { ...figure, value: gap, actual: you, counterfactual: you - figure.value }
}

/**
 * Doing nothing's figure as the screen prints it: your printed figure minus
 * the printed gap, both at one decimal (QUESTIONS #77). The series carry two
 * decimals, so "3.4 %, −0.1 pt" printed doing nothing at 3.5 on the effect
 * screen (one decimal, then the unrounded gap) and 3.6 on the next desk (two
 * decimals, then the gap): round 11 saw both, at meeting 4 of one run.
 */
export function nothingPrinted(figure: { readonly actual: number; readonly value: number }): number {
  const one = (x: number) => Number(x.toFixed(1)) + 0
  return one(one(figure.actual) - one(figure.value))
}

/**
 * The same thing for a second series, where one is worth adding.
 *
 * Used only by the postmortem, which has the room. The meeting screen gets one
 * line and no more.
 */
export function counterfactualLines(
  attributions: readonly SeriesAttribution[],
): readonly string[] {
  return attributions
    .filter((entry) => Math.abs(entry.total) >= ARRIVED)
    .map(
      (entry) =>
        `${entry.label}: ${entry.actual.toFixed(entry.decimals)} against ` +
        `${entry.counterfactual.toFixed(entry.decimals)} without your policy, ` +
        `a difference of ${signed(entry.total, entry.decimals)}.`,
    )
}
