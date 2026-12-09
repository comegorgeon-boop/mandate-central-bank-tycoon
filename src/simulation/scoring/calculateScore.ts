import type { Difficulty, Institution } from '../types/core.ts'
import type { LatentSnapshot, SimulationState } from '../types/state.ts'
import type {
  EndConditionResult,
  ScoreBreakdown,
  ScoreComponent,
  ScoreComponentId,
} from '../types/scoring.ts'
import { SCORING_VERSION } from '../version.ts'
import { clamp } from '../config/bounds.ts'
import { inflationTargetFor, scenarioOf } from '../scenarios/scenarios.ts'
import { getDifficulty } from '../config/difficulty.ts'
import { SPREADS, VOLATILITY } from '../config/model.ts'
import { MEETINGS_PER_YEAR, YEARS_PER_MEETING } from '../config/time.ts'
import {
  COHESION_TOLERANCE,
  CONDUCT_GATE,
  MAX_SCORE,
  MISSED_OBJECTIVE_CREDIT,
  POLICY_VOLATILITY_ALLOWANCE_PER_YEAR,
  PRICE_STABILITY_GATE,
  SCORE_SCALES,
  SCORE_WEIGHTS,
  SHOCK_RESPONSE,
  STRESS_PENALTY_FLOOR,
  SUPPLY_REGIME,
  VALUATION_TOLERANCE,
} from '../config/scoring.ts'
import { supplyRegimePressure, unemploymentGap } from '../engine/indices.ts'
import { cohesionChannels } from './cohesionPenalty.ts'
// The equity index is read through its own series definition rather than
// recomputed here, so the number the scorecard judges is the number the player
// watched all mandate.
import { EQUITY_BASE, getSeries } from '../observation/series.ts'

/**
 * Scoring, from 0 to 10,000.
 *
 * Every component is measured over the whole path, not the final turn: a run
 * that ends at target after four years of chaos does not score like one that
 * held the line throughout.
 *
 * Institution weights differ in the way their mandates do. For the Fed, price
 * stability and employment carry equal substantial weight. For the ECB, price
 * stability dominates, and a persistent failure on inflation additionally
 * pulls the whole score down through a multiplicative gate, so employment and
 * growth cannot buy their way past it.
 */

/**
 * The records bucket a run belongs to. Buckets are never compared.
 *
 * **The scoring version is in the key, and it had to be.** The key carried the
 * *engine* version only, on the reasoning that a run replays differently when
 * the model moves. That is true and it is not sufficient: when the score is
 * the banked total rather than the graded one, the same mandate stores 5,437
 * where it used to store 1,741, and a records page keyed on the engine alone
 * would rank those against each other — a leaderboard of which build a run
 * happened to be played on. See `version.ts`, `SCORING_VERSION` 2.0.0.
 */
export function scoreBucketKey(
  institution: Institution,
  difficulty: Difficulty,
  simulationVersion: string,
): string {
  return `${institution}:${difficulty}:${simulationVersion}:s${SCORING_VERSION}`
}

/** Maps a path statistic onto 0..1: 1 is perfect, `scale` is one e-fold down. */
function performance(statistic: number, scale: number): number {
  if (!Number.isFinite(statistic)) return 0
  return Math.exp(-((statistic / scale) ** 2))
}

function rootMeanSquare(values: readonly number[]): number {
  if (values.length === 0) return 0
  let total = 0
  for (const value of values) total += value * value
  return Math.sqrt(total / values.length)
}


function mean(values: readonly number[]): number {
  if (values.length === 0) return 0
  let total = 0
  for (const value of values) total += value
  return total / values.length
}

/** Financial stress penalty for one snapshot, in index points. */
function stressPenalty(snapshot: LatentSnapshot, institution: Institution): number {
  const latent = snapshot.latent
  const fragmentationPenalty =
    institution === 'ecb'
      ? Math.max(0, (latent.fragmentation - 150) / 10)
      : Math.max(0, latent.fragmentation - 35)

  return (
    Math.max(0, latent.bankingStress - STRESS_PENALTY_FLOOR) +
    12 * Math.max(0, latent.creditSpread - 2 * SPREADS.base) +
    0.35 * Math.max(0, latent.marketVolatility - VOLATILITY.base * 2.5) +
    fragmentationPenalty
  )
}

/**
 * Response to large shocks.
 *
 * The distinction the engine rewards is the textbook one. A demand shock
 * moves output and inflation the same way and should be leaned against. The
 * first-round effect of a supply shock moves them opposite ways and should
 * largely be looked through — the job is to keep expectations anchored, not
 * to crush output to offset a price level that has already moved.
 */
function shockResponseScore(state: SimulationState): {
  readonly raw: number
  readonly episodes: number
} {
  const history = state.history
  const lookAhead = 2
  const rewards: number[] = []

  for (let i = 0; i + lookAhead < history.length; i += 1) {
    const now = history[i].latent
    const later = history[i + lookAhead].latent

    if (Math.abs(now.demandShock) > SHOCK_RESPONSE.largeShockThreshold) {
      // Leaning against demand means the real stance moves with the shock.
      const stanceMove =
        later.policyRate -
        later.expectedInflationShort -
        (now.policyRate - now.expectedInflationShort)
      rewards.push(
        SHOCK_RESPONSE.demandLeanReward *
          clamp(Math.sign(now.demandShock) * (stanceMove / 0.5), -1, 1),
      )
    }

    if (now.supplyShock > SHOCK_RESPONSE.largeShockThreshold) {
      const anchorHeld = later.anchoring >= now.anchoring - 0.05 ? 1 : -0.5
      const outputSacrifice = Math.max(0, now.outputGap - later.outputGap - 1.5)
      rewards.push(
        SHOCK_RESPONSE.supplyLookThroughReward * anchorHeld -
          SHOCK_RESPONSE.anchoringPenalty * clamp(outputSacrifice / 2, 0, 1),
      )
    }
  }

  if (rewards.length === 0) {
    return { raw: SHOCK_RESPONSE.neutralScore, episodes: 0 }
  }
  return {
    raw: clamp(0.5 + 0.5 * mean(rewards), 0, 1),
    episodes: rewards.length,
  }
}

/**
 * The component weights this mandate is actually judged on.
 *
 * Under cost-push pressure, weight moves out of price stability and into
 * anchoring and shock response — the objective a committee is really held to
 * when returning inflation to target is not available. See `SUPPLY_REGIME`.
 *
 * The moved weight is redistributed rather than discarded, so the set still
 * sums to one and a supply-shocked mandate is judged on the same total as any
 * other. It is a different question, not an easier one.
 */
function regimeWeights(
  base: Readonly<Record<ScoreComponentId, number>>,
  history: readonly LatentSnapshot[],
): { readonly weights: Readonly<Record<ScoreComponentId, number>>; readonly share: number } {
  const pressure =
    history.length === 0 ? 0 : mean(history.map((s) => supplyRegimePressure(s.latent)))
  // Saturating, not linear: a mandate cannot spend all of itself at the peak of
  // a shock, so the raw mean tops out around a third even when cost-push was
  // the whole story. See `SUPPLY_REGIME.shareAtFullShift`.
  const share = clamp(pressure / SUPPLY_REGIME.shareAtFullShift, 0, 1)
  if (share <= 0) return { weights: base, share: 0 }

  const moved = base.price_stability * SUPPLY_REGIME.maxShift * share
  return {
    share,
    weights: {
      ...base,
      price_stability: base.price_stability - moved,
      anchoring: base.anchoring + moved * SUPPLY_REGIME.anchoringShare,
      shock_response:
        base.shock_response + moved * (1 - SUPPLY_REGIME.anchoringShare),
    },
  }
}

/** Cumulative rate churn and direction reversals over the run. */
function policyChurn(state: SimulationState): {
  readonly churn: number
  readonly reversals: number
} {
  const history = state.history
  let churn = 0
  let reversals = 0
  let previousDirection = 0

  for (let i = 1; i < history.length; i += 1) {
    const move = history[i].latent.policyRate - history[i - 1].latent.policyRate
    churn += Math.abs(move)
    const direction = Math.sign(move)
    if (direction !== 0) {
      if (previousDirection !== 0 && direction !== previousDirection) reversals += 1
      previousDirection = direction
    }
  }

  return { churn, reversals }
}

export function calculateScore(
  state: SimulationState,
  outcome: EndConditionResult,
): ScoreBreakdown {
  const difficulty = getDifficulty(state.config.difficulty)
  const target = inflationTargetFor(state.config)
  const history = state.history
  // What the mandate is judged on, which is not fixed: under a cost-push
  // regime the objective itself moves. See `SUPPLY_REGIME`.
  const { weights, share: supplyRegimeShare } = regimeWeights(
    SCORE_WEIGHTS[state.config.institution],
    history,
  )

  // ---- Price stability ----------------------------------------------------
  //
  // Measured honestly and in full, in every regime. What a cost-push shock
  // changes is not how far inflation sat from target — that is a fact — but
  // how much of the verdict the fact carries. See `SUPPLY_REGIME`.
  // Inflation without energy, as the banked score (#52), the gauge and easy's
  // ending read it (QUESTIONS #65). Headline weighed 0.6 here, so the report's
  // "biggest loss" billed a chair for energy every screen had called "out of
  // your reach" (tester round 6, ECB 2021–23: price stability 0 %).
  const coreMisses = history.map((s) => s.latent.inflationCore - target)
  const priceRmse = rootMeanSquare(coreMisses)
  const priceRaw = performance(priceRmse, SCORE_SCALES.priceStabilityRmse)

  // ---- Employment and output ---------------------------------------------
  const unemploymentMisses = history.map((s) => unemploymentGap(s.latent))
  const outputMisses = history.map((s) => s.latent.outputGap)
  const employmentRmse =
    0.6 * rootMeanSquare(unemploymentMisses) + 0.4 * rootMeanSquare(outputMisses)
  const employmentRaw = performance(employmentRmse, SCORE_SCALES.employmentRmse)

  // ---- Financial stability -----------------------------------------------
  const stress = mean(history.map((s) => stressPenalty(s, state.config.institution)))
  const financialRaw = performance(stress, SCORE_SCALES.financialStress)

  // ---- Market prosperity --------------------------------------------------
  //
  // Distinct from financial *stability*, which scores stress: banking strain,
  // spreads, volatility, fragmentation. None of those is the value of the
  // assets households actually own, so an index that halved over a mandate
  // moved nothing in this scorecard at all — which is what a player watching
  // it fall from 1000 to 500 correctly suspected.
  //
  // Two terms, deliberately asymmetric. Wealth destroyed is charged in full;
  // froth is charged at a fraction, because a market above fair value is a
  // risk that has not happened yet while a market below its base is a loss
  // that has. Charging them alike would say a bubble and a crash are the same
  // mistake. Charging froth at zero would make this a component that rewards
  // inflating one, which is the failure mode a "market prosperity" line in a
  // central bank's scorecard invites and the reason it is weighted below both
  // halves of the mandate.
  const dislocation = mean(
    history.map((snapshot) =>
      Math.max(
        0,
        Math.abs(snapshot.latent.assetPricePressure) - VALUATION_TOLERANCE,
      ),
    ),
  )
  const prosperityRaw = performance(dislocation, SCORE_SCALES.marketProsperity)
  // What the player actually watched, for the explanation. The index is a
  // financial-conditions proxy and the score is not read off it directly —
  // rewarding a high one would reward loose policy, in this model and in the
  // world — but "the index halved" is the observation that prompted the
  // component and the report has to speak to it.
  const equitySeries = getSeries('equity_index')
  const equityLevel =
    equitySeries === undefined
      ? EQUITY_BASE
      : mean(history.map((snapshot) => equitySeries.read(snapshot.latent)))
  const equityShortfall = Math.max(0, 1 - equityLevel / EQUITY_BASE) * 100

  // ---- Cohesion -----------------------------------------------------------
  //
  // The ECB's problem and nobody else's: one rate for members whose inflation,
  // unemployment and borrowing costs differ. An area held together is one
  // where the objective means something; an area two points apart on inflation
  // has no single rate of inflation for a target to be about.
  //
  // Read off the latent members rather than the published national statistics,
  // for the same reason the tutorial's goal is: this is a fact about the
  // economy the mandate produced, not about how well it was measured. A
  // scorecard that graded dispersion on noisy releases would reward a mandate
  // for a quiet quarter of measurement error.
  //
  // Built in `scoring/cohesionPenalty.ts` rather than here, because the
  // committed script that calibrates `COHESION_TOLERANCE` against this number
  // was computing a different statistic from these same three lines — a
  // standard deviation where the score charges a weighted mean absolute
  // deviation. One place, now, and everything that needs the penalty calls it.
  const cohesion = cohesionChannels(history)
  const cohesionPenalty = cohesion.total
  // Only the part the chair could have done something about. See
  // `COHESION_TOLERANCE`: the area is structurally dispersed and always will
  // be, and scoring that is scoring the weather.
  const cohesionCharged = Math.max(0, cohesionPenalty - COHESION_TOLERANCE)
  const cohesionRaw = performance(cohesionCharged, SCORE_SCALES.cohesion)

  // ---- Expectations anchoring --------------------------------------------
  const anchorMisses = history.map((s) => s.latent.expectedInflationLong - target)
  const anchoringRmse = rootMeanSquare(anchorMisses)
  const anchoringRaw = performance(anchoringRmse, SCORE_SCALES.anchoringRmse)

  // ---- Credibility and communication consistency -------------------------
  const averageCredibility = mean(history.map((s) => s.latent.credibility))
  const consistency = clamp(1 - 0.06 * state.guidance.brokenPromises, 0.5, 1)
  const credibilityRaw =
    performance(100 - averageCredibility, SCORE_SCALES.credibilityShortfall) *
    consistency

  // ---- Shock response -----------------------------------------------------
  const shock = shockResponseScore(state)

  // ---- Policy volatility --------------------------------------------------
  const difficultyId = state.config.difficulty
  const { churn, reversals } = policyChurn(state)
  const yearsServed = Math.max(YEARS_PER_MEETING, state.timeYears)
  // A historical scenario sets its own, from the path that actually prevailed:
  // the modern allowance describes a committee that is not doing what this one
  // is doing, and against it every mandate here — the real one included —
  // scores a steadiness gate of 0.03 and the score stops measuring anything.
  const allowancePerYear =
    scenarioOf(state.config)?.churnAllowancePerYear ??
    POLICY_VOLATILITY_ALLOWANCE_PER_YEAR[difficultyId]
  const allowance = allowancePerYear * yearsServed
  const excess = Math.max(0, churn - allowance) + 0.25 * reversals
  const volatilityRaw = performance(excess, SCORE_SCALES.policyVolatility)

  // ---- Survival and completion -------------------------------------------
  //
  // A tutorial that ran its length without reaching its objective has
  // *finished* but has not *succeeded*, and the two must not score alike. Both
  // return `status: 'completed'` — nothing collapsed, the run simply ended —
  // so reading the status alone gave a player who never repaired the economy
  // the same full marks as one who repaired it in twelve meetings.
  /*
   * `completion` became **tenure**, and the change is not a rename.
   *
   * The old component paid for *reaching a scheduled end*, which under a
   * survival structure is a thing that no longer exists: you serve until you
   * are revoked. Reading `status === 'completed'` now means "served every
   * term and passed every hearing", the rarest outcome in the game, so paying
   * it 1 and everything else `served * 0.6` would make the component a lottery
   * on an eight-year career.
   *
   * What replaces it is how long you actually held the office, as a share of
   * the horizon. `MISSED_OBJECTIVE_CREDIT` survives only where it still means
   * something — a tutorial that ran its length without repairing the economy
   * genuinely *finished*, and that is a statement about a mode with a real
   * cap. Everywhere else it has no referent and is gone.
   *
   * The player's own instruction on the rest of it is answered in
   * `scoring/banked.ts`: the score that counts is now banked meeting by
   * meeting, so neither this component nor any other averaged one can pay a
   * player for being dismissed early.
   */
  const served = clamp(state.meetingIndex / state.config.meetingCount, 0, 1)
  const completionRaw =
    outcome.triggered === 'objective_missed' ? MISSED_OBJECTIVE_CREDIT : served

  const definitions: readonly {
    id: ScoreComponentId
    label: string
    raw: number
    explanation: string
    gist: string
  }[] = [
    {
      id: 'price_stability',
      label: 'Price stability',
      raw: priceRaw,
      gist: `inflation ${priceRmse.toFixed(1)} pt from ${target.toFixed(1)} % on average`,
      explanation:
        `Inflation sat ${priceRmse.toFixed(2)} points from the ${target.toFixed(1)} % objective on average over the mandate, without energy.` +
        (supplyRegimeShare > 0.05
          ? // Plain words; the share is how far the weight moved toward anchor and damage.
            ` Much of it was costs pushed up from outside, which no rate removes, so this line weighs less here: you were judged more on expectations and on the damage done.`
          : '') +
        // Said plainly rather than left to be inferred from a small number.
        // Measured over 150 mandates a bucket, the median hard mandate scores
        // 0.02 here and a rule reading the latent state directly and closing
        // the whole Taylor gap every meeting improves the inflation RMSE by
        // only 8 %: the miss is the shocks, not the policy. That is the mode's
        // character and it is kept, so the one thing it must not be is a
        // silent haircut. See docs/BALANCE.md, "price stability at hard is out
        // of reach".
        (supplyRegimeShare >= 0.999 && priceRaw < 0.2
          ? ' Nobody brings inflation all the way back through pressure this strong: what counts here is how far from target it sat.'
          : ''),
    },
    {
      id: 'employment_output',
      label: 'Employment and output',
      raw: employmentRaw,
      // A weighted root-mean-square: "a typical meeting" is the plain reading.
      gist: `jobs and output ${employmentRmse.toFixed(1)} pt from sustainable on average`,
      explanation: `Jobs and output sat ${employmentRmse.toFixed(2)} points from what the economy can sustain, in a typical meeting.`,
    },
    {
      id: 'financial_stability',
      label: 'Financial stability',
      raw: financialRaw,
      gist: stress < 0.05 ? 'banks and markets quiet throughout' : `stress ${stress.toFixed(1)} pt above quiet on average`,
      explanation:
        // Plain words: the penalty is an excess over quiet levels and has no ceiling.
        stress < 0.05
          ? 'Banks, credit spreads and market swings stayed at their quiet levels.'
          : // A small excess is good news, and this line can head "What went
            // well" (test round 3 read "ran above" there as a fault listed
            // as a success): near, not above, below a point.
            stress < 1
            ? `Banks, credit spreads and market swings stayed near their quiet levels: an average excess of ${stress.toFixed(1)} points.`
            : `Banks, credit spreads and market swings ran above their quiet levels: an average excess of ${stress.toFixed(1)} points.`,
    },
    {
      id: 'market_prosperity',
      label: 'Financial market prosperity',
      raw: prosperityRaw,
      gist: dislocation < 0.5 ? 'valuations within their band' : `valuations ${dislocation.toFixed(1)} pt outside their band on average`,
      explanation:
        `The ${equitySeries?.label ?? 'equity index'} averaged ` +
        `${equityShortfall < 1 ? 'at or above' : `${equityShortfall.toFixed(0)} % below`} ` +
        `its neutral level. Scored on how far valuations sat from what the ` +
        `economy underneath them could support: ` +
        (dislocation < 0.5
          ? equityShortfall >= 10
            ? // Low and fair is not a contradiction, but it read as one under
              // "What went well" (REPRISE): say why a low index costs nothing.
              'the economy underneath was weak too, so prices that low were fair, not a crash you caused — nothing was charged here.'
            : 'they stayed within the band, so nothing was charged here.'
          : `${dislocation.toFixed(1)} points outside that band on average.`),
    },
    {
      id: 'cohesion',
      label: 'Cohesion of the currency area',
      raw: cohesionRaw,
      gist: `members ${cohesionPenalty.toFixed(1)} pt apart on average`,
      explanation:
        `Members' inflation, jobs and spreads sat ${cohesionPenalty.toFixed(2)} points apart on average` +
        (cohesionCharged < 0.05
          ? ': no wider than such different economies always are, so nothing was charged.'
          : `; ${cohesionCharged.toFixed(2)} of that was wider than such different economies always are.`) +
        ' One rate has to serve all of them.',
    },
    {
      id: 'anchoring',
      label: 'Expectations anchoring',
      raw: anchoringRaw,
      gist: `long-run expectations ${anchoringRmse.toFixed(1)} pt from target on average`,
      explanation: `Long-run inflation expectations stayed ${anchoringRmse.toFixed(2)} points from target on average.`,
    },
    {
      id: 'credibility',
      label: 'Credibility and consistency',
      raw: credibilityRaw,
      gist: `credibility ${averageCredibility.toFixed(0)} of 100 on average`,
      explanation:
        `Credibility averaged ${averageCredibility.toFixed(0)} out of 100` +
        (state.guidance.brokenPromises === 0
          ? '.'
          : state.guidance.brokenPromises === 1
            ? ', with one promise broken without cause.'
            : `, with ${state.guidance.brokenPromises} promises broken without cause.`),
    },
    {
      id: 'shock_response',
      label: 'Response to large shocks',
      raw: shock.raw,
      gist: shock.episodes === 0 ? 'no big shock to answer' : `${shock.episodes === 1 ? 'one meeting' : `${shock.episodes} meetings`} under a big shock, ${shock.raw >= 0.75 ? 'met the textbook way' : shock.raw >= 0.5 ? 'partly met the textbook way' : 'mostly met against the textbook'}`,
      explanation:
        shock.episodes === 0
          ? 'No shock large enough to test the reaction function arrived during this mandate.'
          : `${shock.episodes === 1 ? 'One meeting' : `${shock.episodes} meetings`} under a big shock: a demand shock is met by moving the rate against it; a supply shock is mostly looked through, keeping expectations in place without crushing output.`,
    },
    {
      id: 'policy_volatility',
      label: 'Policy steadiness',
      raw: volatilityRaw,
      gist: `the rate moved ${churn.toFixed(1)} pt in all, ${reversals === 1 ? 'one reversal' : `${reversals} reversals`}`,
      explanation:
        `The rate moved ${churn.toFixed(2)} points in all and changed direction ` +
        `${reversals === 1 ? 'once' : `${reversals} times`}; up to ${allowance.toFixed(2)} points of movement cost nothing.`,
    },
    {
      id: 'completion',
      label: 'Tenure',
      raw: completionRaw,
      gist: `${state.meetingIndex} of ${state.config.meetingCount} meetings served`,
      explanation:
        outcome.triggered === 'objective_met'
          ? `The objective was reached and held, after ${state.meetingIndex} meetings.`
          : outcome.triggered === 'objective_missed'
            ? `${state.meetingIndex} meetings were served without the objective being reached.`
            : `You held the office for ${state.meetingIndex} meetings — ` +
              `${(state.meetingIndex / MEETINGS_PER_YEAR).toFixed(1)} years.`,
    },
  ]

  const components: ScoreComponent[] = definitions
    // A component this institution does not have is dropped, not shown at
    // nought. The Fed has regions, not members with their own sovereign
    // borrowing costs, and a scorecard line reading "cohesion 0 %" would be
    // reporting a failure at something that does not exist.
    .filter((definition) => weights[definition.id] > 0)
    .map((definition) => {
      const weight = weights[definition.id]
      const raw = clamp(definition.raw, 0, 1)
      return {
        id: definition.id,
        label: definition.label,
        raw,
        weight,
        contribution: raw * weight,
        explanation: definition.explanation,
        gist: definition.gist,
      }
    })

  const weightedTotal = components.reduce(
    (total, component) => total + component.contribution,
    0,
  )

  // The ECB safeguard. The Fed's mandate is coequal, so its gate is always 1.
  //
  // Its floor rises with the cost-push regime, for the same reason the weights
  // move: the gate exists so that strong employment cannot buy past a *failure*
  // on inflation, and a price level pushed up by a shock no instrument reaches
  // is not that failure. Softened, never removed — the gate still bites hardest
  // on the mandates that let the anchor go with it.
  let priceStabilityGate = 1
  if (state.config.institution === 'ecb' && priceRaw < PRICE_STABILITY_GATE.threshold) {
    const floor =
      PRICE_STABILITY_GATE.floor +
      (1 - PRICE_STABILITY_GATE.floor) * SUPPLY_REGIME.maxShift * supplyRegimeShare
    priceStabilityGate =
      floor + (1 - floor) * (priceRaw / PRICE_STABILITY_GATE.threshold)
  }

  // The conduct gate. Both institutions, and now every difficulty: erratic,
  // self-contradictory policy guts the score independent of how the real
  // economy absorbed it — see CONDUCT_GATE's own doc comment for why this has
  // to be a gate on the decisions themselves rather than trusted to the
  // weighted blend above.
  //
  // It applied at easy alone until the two populations were measured at every
  // difficulty. They separate by six to twenty times everywhere; what medium
  // and hard needed was not exemption but a free allowance matched to the
  // conduct their own noise legitimately produces. Until then, sabotage was
  // very nearly free above easy: measured on this build before the change, a
  // deliberately sabotaging mandate scored 6331 against competent play's 7446
  // on fed/medium, and on ecb/medium it beat competent play outright.
  const billedContradictionCost = Math.max(
    0,
    state.contradictionCost - CONDUCT_GATE.freeContradictionCost[difficultyId],
  )
  const billedBrokenPromises = Math.max(
    0,
    state.guidance.brokenPromises - CONDUCT_GATE.freeBrokenPromises[difficultyId],
  )
  const conductGate = Math.max(
    CONDUCT_GATE.floor,
    Math.exp(-Math.max(0, churn - allowance) / CONDUCT_GATE.churnScale) *
      Math.exp(-billedContradictionCost / CONDUCT_GATE.contradictionScale) *
      Math.exp(-billedBrokenPromises / CONDUCT_GATE.brokenPromiseScale),
  )

  const scaled = clamp(
    weightedTotal * priceStabilityGate * conductGate * difficulty.scoreMultiplier,
    0,
    1,
  )

  return {
    score: Math.round(scaled * MAX_SCORE),
    components,
    weightedTotal,
    priceStabilityGate,
    conductGate,
    supplyRegimeShare,
    difficultyMultiplier: difficulty.scoreMultiplier,
    bucketKey: scoreBucketKey(
      state.config.institution,
      state.config.difficulty,
      state.config.simulationVersion,
    ),
    simulationVersion: state.config.simulationVersion,
    scoringVersion: SCORING_VERSION,
  }
}
