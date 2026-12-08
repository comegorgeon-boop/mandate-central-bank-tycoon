export type ScoreComponentId =
  | 'price_stability'
  | 'employment_output'
  | 'financial_stability'
  | 'market_prosperity'
  | 'cohesion'
  | 'anchoring'
  | 'credibility'
  | 'shock_response'
  | 'policy_volatility'
  | 'completion'

export interface ScoreComponent {
  readonly id: ScoreComponentId
  readonly label: string
  /** Normalised performance on this component, 0..1. */
  readonly raw: number
  readonly weight: number
  /** raw * weight. */
  readonly contribution: number
  /** Plain-English explanation shown in the postmortem. */
  readonly explanation: string
  /**
   * What was measured, in the component's own units and a few words
   * ("inflation 1.4 pt from 2.0 % on average"), for a line that has room for
   * one fact. `raw` is a normalised mark, and printed as "23 % met" it read as
   * a share of meetings on target (naive tester, round 4).
   */
  readonly gist: string
}

export interface ScoreBreakdown {
  /** Final score, 0..10000. */
  readonly score: number
  readonly components: readonly ScoreComponent[]
  /** Sum of contributions before gate and multiplier, 0..1. */
  readonly weightedTotal: number
  /**
   * ECB-only safeguard, 0..1. A persistent failure on inflation caps the
   * total so employment and growth cannot compensate for it. Always 1 for
   * the Fed's coequal dual mandate.
   */
  readonly priceStabilityGate: number
  /**
   * Both institutions, 0..1. Erratic, self-contradictory policy — heavy
   * churn, a pattern of words contradicting decisions, broken guidance
   * promises — caps the total independent of how the real economy absorbed
   * it. See `config/scoring.ts`'s `CONDUCT_GATE`.
   */
  readonly conductGate: number
  /**
   * Share of the mandate spent under cost-push pressure, 0..1.
   *
   * Above zero, the objective the mandate was judged on has moved: weight
   * leaves `price_stability` for `anchoring` and `shock_response`, because
   * returning inflation to target was not available. See `config/scoring.ts`'s
   * `SUPPLY_REGIME`. The postmortem reads this to say so in words.
   */
  readonly supplyRegimeShare: number
  readonly difficultyMultiplier: number
  /** institution:difficulty:simulationVersion. Records never mix buckets. */
  readonly bucketKey: string
  readonly simulationVersion: string
  readonly scoringVersion: string
}

export type EndConditionId =
  | 'mandate_completed'
  /** Easy only: the tutorial's two objectives, held long enough. */
  | 'objective_met'
  /** Easy only: the tutorial ran its length without the objectives being met. */
  | 'objective_missed'
  | 'inflation_spiral'
  | 'deflation_spiral'
  | 'depression'
  | 'banking_crisis'
  | 'fragmentation_crisis'
  | 'currency_dysfunction'
  | 'loss_of_monetary_control'
  | 'dismissed'
  /**
   * Scenario only: real rates left below zero while the anchor was adrift.
   *
   * Not unpopularity and not a bad quarter. The real policy rate back below
   * zero while long-run expectations are still far above target, held long
   * enough that it is a policy rather than a slip — which is the trap of 1980
   * and the one thing Volcker did not do twice.
   */
  | 'gave_in'
  /**
   * Fed only: the term ran out and the appointment was not renewed.
   *
   * The ordinary way a Fed chairmanship ends, and historically the *only*
   * sanction ever actually used — no Chair has been removed, and two were
   * declined a further term. See `config/tenure.ts`.
   */
  | 'not_reappointed'
  /** Fed only: the hearing was passed and a further term begins. */
  | 'reappointed'
  /**
   * ECB only: the Governing Council stopped following you.
   *
   * There is no reappointment to lose and the Treaty makes removal all but
   * impossible, so political pressure has nothing to act on. What ends an ECB
   * presidency is losing your own committee — Weber in February 2011, Stark
   * in September 2011, both over the Securities Markets Programme.
   */
  | 'council_lost'

export type RunStatus = 'active' | 'completed' | 'failed'

/**
 * One contributing factor in an end state.
 *
 * The postmortem reports a ranked chain rather than a single cause: a complex
 * crisis is never attributed to one player action alone.
 */
export interface CausalFactor {
  readonly label: string
  /** Normalised share of the outcome, 0..1. Contributions sum to 1. */
  readonly contribution: number
  readonly detail: string
}

export interface EndConditionWarning {
  readonly id: EndConditionId
  readonly label: string
  readonly message: string
  readonly severity: 'watch' | 'severe'
  /** Consecutive meetings the failing test has already held. */
  readonly meetingsHeld: number
  /**
   * Consecutive meetings required before the run actually ends — or **null
   * for a warning that never ends it**. Null rather than a large number,
   * because a large number gets printed ("held for 2 of the 99 meetings") and
   * because the type then makes every screen that states a countdown decide
   * what to say about one that does not exist.
   */
  readonly meetingsToTrigger: number | null
}

export interface EndConditionResult {
  readonly status: RunStatus
  readonly triggered: EndConditionId | null
  readonly label: string | null
  readonly summary: string | null
  readonly causalChain: readonly CausalFactor[]
  readonly warnings: readonly EndConditionWarning[]
  /**
   * Consecutive-breach counters per condition, carried into the next call.
   * Failures require a condition to hold for several meetings, so a single
   * bad reading never ends a run.
   */
  readonly breachCounters: Readonly<Record<string, number>>
}
