import type { Architecture } from '../euro/architecture.ts'
import type { ScenarioId } from './scenario.ts'

/** The two playable institutions. They differ in mandate, tools and scoring. */
export type Institution = 'fed' | 'ecb'

/** Difficulty changes the decision problem, not just the damage multiplier. */
export type Difficulty = 'easy' | 'medium' | 'hard'

/**
 * Future-mode extension point. Only 'fictional' is implemented in the MVP;
 * the other members exist so scenario providers can be added without
 * reshaping the engine's public types.
 */
export type GameMode = 'fictional' | 'historical' | 'alternate_history'

/** Everything needed to reproduce a run, together with the ordered decisions. */
export interface RunConfig {
  readonly simulationVersion: string
  readonly institution: Institution
  readonly difficulty: Difficulty
  readonly seed: string
  readonly mode: GameMode
  /** Number of scheduled policy meetings in this mandate. */
  readonly meetingCount: number
  /**
   * The historical scenario being played, if any.
   *
   * A scenario replaces the opening state with a sourced table and the
   * measurement regime with what was knowable in that year; `difficulty` then
   * supplies only the rules of the game — instrument ranges, the information
   * ladder, the scoring weights — and is never chosen by the player on a
   * scenario. See `simulation/scenarios/scenarios.ts`.
   */
  readonly scenario: ScenarioId | null
  /**
   * `false` when the player chose the full desk from the first meeting.
   * Absent means the mandate opens small and the rest arrives an element at a
   * time (`opening/opening.ts`). Part of the config, not a display setting,
   * because the banked score charges only what has arrived — so it must
   * replay, and it travels in the decision log.
   */
  readonly opening?: false
  /**
   * What the governments have built around the currency, in the euro-area
   * campaign (`euro/architecture.ts`). Absent everywhere else, which is the
   * engine exactly as it was. Part of the config because it changes the
   * dynamics, so it must replay.
   */
  readonly architecture?: Architecture
  /**
   * The difficulty the player chose before taking a historical chair, where
   * it differs from the scenario's own rules.
   *
   * A scenario keeps its rules (`difficulty` above): the instruments, the
   * measurement and the thresholds are the year's. What follows the player's
   * choice is only how much of a hidden quantity is shown — today, the
   * anchor in a scenario that declares it uncertain (QUESTIONS #39): seen as
   * it is up to medium, through a noisy survey on hard. Before it, the
   * campaign's difficulty choice never reached the chair at all.
   */
  readonly chairDifficulty?: Difficulty
}

/**
 * Recorded whenever a computed value had to be clamped back into its
 * documented bounds, or came out non-finite.
 *
 * Clamping keeps the simulation running, but instability is never hidden:
 * these entries are surfaced in the developer tooling and the postmortem.
 *
 * `saturated` is the one kind that is *not* instability: a 0-100 index reached
 * the top or bottom of its own scale, which is a state the model is built to
 * have opinions about rather than a sign that the integrator came apart. It is
 * still recorded so it stays inspectable, and deliberately not reported as a
 * fault. See `config/bounds.ts`'s `SATURATING`.
 */
export interface DiagnosticEvent {
  /** Internal step index at which the clamp fired. */
  readonly step: number
  readonly variable: string
  readonly rawValue: number
  readonly clampedValue: number
  readonly kind: 'min' | 'max' | 'non_finite' | 'saturated'
}

/** A discrete time position inside a run. */
export interface TimePosition {
  /** Number of policy meetings already held. */
  readonly meetingIndex: number
  /** Number of internal sub-steps elapsed since the start of the run. */
  readonly stepIndex: number
  /** Elapsed simulated time, in years. */
  readonly timeYears: number
}
