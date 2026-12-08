import { createContext, useContext } from 'react'
import type {
  Difficulty,
  Institution,
  MeetingResult,
  PolicyPackage,
  RunSession,
  ScoreBreakdown,
} from '../../simulation/index.ts'
import type { Architecture, ScenarioId } from '../../simulation/index.ts'
import type { LedgerEntry } from '../policy/instrumentLedger.ts'
import type { SettledPromise } from '../policy/settledPromise.ts'
import type { CounterfactualArms, NothingWatch } from './counterfactualRun.ts'
import type { MoveLedger } from './moveLedger.ts'
import type { Scoreboard } from './doctrineScoreboard.ts'
import type { RecordEntry } from '../records/storage.ts'

/**
 * The run currently being played, held in memory only.
 *
 * This build has no persistence: reloading the page ends the run. The routes
 * guard on that by redirecting back to setup when no run is open.
 */
export interface ActiveRun {
  readonly runId: string
  readonly session: RunSession
  /**
   * Projections still waiting to be checked against what actually happened.
   *
   * Interface state rather than run state: it is derived from decisions the
   * engine already records, and it exists so a player can be told what the dial
   * they moved four meetings ago produced. See `policy/instrumentLedger.ts`.
   */
  readonly ledger: readonly LedgerEntry[]
  /**
   * A promise the last decision settled, if it settled one.
   *
   * Derived here rather than in the engine for the same reason as the ledger:
   * `submitMeeting` is on the path of every sweep and every replay, and none of
   * them needs to know that a screen would like to say well done.
   */
  readonly settled: SettledPromise | null
  /**
   * The same mandate with each lever held still, advanced in lockstep.
   *
   * What makes "without your rises, inflation would be at 6.2 %" an exact
   * statement rather than an estimate. See `counterfactualRun.ts`.
   */
  readonly arms: CounterfactualArms
  /** Where doing nothing would have ended the mandate, if it has (#62). */
  readonly nothing: NothingWatch
  /**
   * Which school has been right, and how often.
   *
   * Settled by the counterfactual rather than by opinion — see
   * `doctrineScoreboard.ts`.
   */
  readonly scoreboard: Scoreboard
  /**
   * Set when this run was just rebuilt from a save, and cleared by the next
   * decision: the meeting screen greets a returning player with where they
   * were (BRIEF 2d) exactly once.
   */
  readonly resumed?: true
  /**
   * Each notable move followed on its own arm: what it did at once, and what
   * an earlier one is doing now. See `moveLedger.ts` (QUESTIONS #60).
   */
  readonly moves: MoveLedger
}

/** A run that has reached its end state, with its score already computed. */
export interface FinishedRun {
  readonly runId: string
  readonly session: RunSession
  readonly score: ScoreBreakdown
  /**
   * The mandate-long record of which school was right when it disagreed.
   *
   * Carried across rather than recomputed, because it can only be built
   * meeting by meeting from the states the decisions were actually taken in.
   */
  readonly scoreboard: Scoreboard
  /**
   * The best score this device had in this bucket **before** this mandate.
   *
   * Captured by the provider at the moment the run ends, which is the only
   * moment it can be: `recordResult` writes this run into the records
   * immediately, so anything reading them afterwards — including the result
   * screen — sees a history that already contains the run it is trying to
   * compare against. The achievements panel learned this the hard way, where
   * the same ordering meant nothing could ever be marked as earned for the
   * first time.
   *
   * Null when this is the first mandate of its kind on this device.
   */
  readonly previousBest: RecordEntry | null
}

export interface StartRunOptions {
  readonly institution: Institution
  readonly difficulty: Difficulty
  readonly seed: string
  /**
   * A historical scenario, which then decides the institution, the rules and
   * the length — and is never accompanied by a difficulty the player chose.
   */
  readonly scenario?: ScenarioId | null
  /** `false`: the full desk from the first meeting. See `RunConfig.opening`. */
  readonly opening?: false
  /** The euro-area campaign's architecture. See `RunConfig.architecture`. */
  readonly architecture?: Architecture
}

/** How a resume turned out, so the home page can say why it failed. */
export type ResumeResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly error: string }

export interface RunContextValue {
  readonly active: ActiveRun | null
  readonly finished: FinishedRun | null
  /** Opens a new run at its first meeting, discarding any previous one. */
  readonly begin: (options: StartRunOptions) => void
  /**
   * Plays one meeting. Returns the engine's verdict so the caller can show
   * rejections; a rejected package leaves the run untouched.
   */
  readonly submit: (pkg: PolicyPackage) => MeetingResult
  /**
   * Replays a saved mandate back to where it was left.
   *
   * A save is the decision log and nothing else, so resuming *is* replaying:
   * the same configuration and the same ordered packages reproduce the same
   * world, meeting for meeting, because the engine is deterministic. See
   * `features/records/storage.ts` for why that is the format.
   */
  readonly resume: () => ResumeResult
  /** Clears both the active and the finished run. */
  readonly reset: () => void
}

export const RunContext = createContext<RunContextValue | null>(null)

export function useRun(): RunContextValue {
  const value = useContext(RunContext)
  if (value === null) {
    throw new Error('useRun must be used inside a RunProvider.')
  }
  return value
}
