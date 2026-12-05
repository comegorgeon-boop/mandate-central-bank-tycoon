import type { RunConfig } from '../types/core.ts'

/**
 * The opening: a game that is really smaller at the start.
 *
 * > "Complexité progressive, pas dévoilement progressif. […] Le jeu doit être
 * > réellement plus petit au début : première réunion, UN chiffre
 * > (l'inflation), UN levier (le taux), UN objectif (2 %). Puis chaque élément
 * > arrive un par un, annoncé en une phrase qui dit pourquoi maintenant."
 * > — BRIEF, phase 2
 *
 * Not a tutorial mode and not a fold. A fold is the same information with a
 * click in front of it, and the player knows something is missing. Here the
 * missing thing *does not exist yet* for the player — and, because a game
 * that hid a reading and still charged for it would be a trap, **the banked
 * score only counts what has been introduced** (`scoring/banked.ts`).
 *
 * One schedule, read by the score and by every screen. It lives in the
 * engine for that reason: two copies of "when does employment arrive" — one
 * in a component, one in the scorer — is the defect this project has recorded
 * as "one quantity stated in two places".
 *
 * Indices are zero-based meeting indices, as `state.meetingIndex` counts.
 */

export type OpeningElement =
  /** The inflation gauge with its landing zone, the dial, the order line. */
  | 'inflation'
  /** The employment gauge, and unemployment in the score. */
  | 'employment'
  /** What a move buys and costs: the consequence row, the priced path. */
  | 'tradeoff'
  /** Live shocks, bulletins, the dispatch wire — and financial stability in the score. */
  | 'shocks'
  /** The forecast call: a wager in credibility. */
  | 'wager'
  /** The advisers: the room, the debate, the scoreboard. */
  | 'advisers'
  /** Every instrument the difficulty allows, the panels, the press. */
  | 'desk'

export interface OpeningStep {
  readonly element: OpeningElement
  /** The meeting index at which it arrives, on a fictional mandate. */
  readonly at: number
  /** On a historical mandate, which starts in the middle of a story. */
  readonly atInScenario: number
  /** The one sentence that announces it: why now. Imperative, short. */
  readonly arrival: string
}

export const OPENING: readonly OpeningStep[] = [
  {
    element: 'inflation',
    at: 0,
    atInScenario: 0,
    arrival: 'One number, one dial. Bring inflation into the zone.',
  },
  {
    element: 'employment',
    at: 1,
    atInScenario: 1,
    arrival: 'Your rate moves jobs too — and from now on they count.',
  },
  {
    element: 'tradeoff',
    at: 2,
    atInScenario: 1,
    arrival: 'Every move now has a price. Read it before you pay it.',
  },
  {
    element: 'shocks',
    at: 3,
    atInScenario: 1,
    arrival: 'The world pushes back: shocks land between meetings.',
  },
  {
    element: 'wager',
    at: 5,
    atInScenario: 2,
    arrival: 'You can now bet your credibility on a forecast.',
  },
  {
    element: 'advisers',
    at: 7,
    atInScenario: 2,
    arrival: 'Your committee wants a word. Open the room when in doubt.',
  },
  {
    element: 'desk',
    at: 9,
    atInScenario: 2,
    arrival: 'The whole desk is yours.',
  },
]

/**
 * **Abandoned, December 2026 (BRIEF, PHASE 2bis, point 2).** The player, after
 * playing it: eight meetings with the rate alone against an inflation that was
 * mostly energy, which the rate barely touches — boredom — and then the whole
 * desk at once — drowning. Every instrument is on the desk from the first
 * meeting; difficulty is now information and guidance, never tools. The
 * schedule is kept as data (the arrival sentences, and old decision logs that
 * carry `opening: false`), but nothing arrives later than meeting zero.
 */
function arrivesAt(step: OpeningStep, config: RunConfig): number {
  void step
  void config
  return 0
}

/** True once this element has arrived. */
/** The meeting index at which an element arrives in this mandate. */
export function arrivalOf(element: OpeningElement, config: RunConfig): number {
  const step = OPENING.find((entry) => entry.element === element)
  return step === undefined ? 0 : arrivesAt(step, config)
}

export function hasArrived(element: OpeningElement, config: RunConfig, meetingIndex: number): boolean {
  const step = OPENING.find((entry) => entry.element === element)
  return step === undefined || meetingIndex >= arrivesAt(step, config)
}

/** Everything on the table at this meeting. */
export function elementsAt(config: RunConfig, meetingIndex: number): readonly OpeningElement[] {
  return OPENING.filter((step) => meetingIndex >= arrivesAt(step, config)).map((step) => step.element)
}

/**
 * What arrives at exactly this meeting, with its sentence. Empty most
 * meetings, and always empty once the opening is over. Several can arrive at
 * once on a historical mandate; the screen announces the first and lists the
 * rest.
 */
export function arrivalsAt(config: RunConfig, meetingIndex: number): readonly OpeningStep[] {
  if (meetingIndex === 0) return []
  return OPENING.filter((step) => arrivesAt(step, config) === meetingIndex)
}

/** True while some element is still to come. */
export function inOpening(config: RunConfig, meetingIndex: number): boolean {
  return OPENING.some((step) => meetingIndex < arrivesAt(step, config))
}

/** The meeting the last element arrives, for copy that needs to say so. */
export function openingLength(config: RunConfig): number {
  return Math.max(...OPENING.map((step) => arrivesAt(step, config)))
}
