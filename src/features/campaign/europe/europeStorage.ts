import { EUROPE_STOPS, cardsOf, nextStop, type EraId, type EuropeDecision, type EuropeRun } from '../../../simulation/index.ts'

/** Where the player is in Build Europe (docs/CAMPAGNE-EUROPE.md, part 3). */
export type EuropePhase =
  | 'difficulty'
  | 'arrival'
  | 'moment'
  | 'cards'
  | 'vote'
  | 'effect'
  | 'run'
  | 'recap'
  | 'final'

export interface EuropeState {
  readonly phase: EuropePhase
  readonly run: EuropeRun
  /** The cards ticked on the cards screen, not yet proposed. */
  readonly selected: readonly string[]
  /** The eras already recapped. */
  readonly recapped: readonly EraId[]
}

const KEY = 'mandate.campaign.europe.v1'
const PHASES: readonly EuropePhase[] = ['difficulty', 'arrival', 'moment', 'cards', 'vote', 'effect', 'run', 'recap', 'final']
// 'founding' was missing: a reload forgot the 1950–1990 recap was seen, and it came back at
// nearly every later "Next stop" (test round 4; QUESTIONS #58).
const ERA_IDS: readonly EraId[] = ['founding', 'maastricht', 'euro', 'future']
const REFUSALS = ['abandon', 'revote', 'optOut'] as const

function validDecision(raw: unknown): EuropeDecision | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { stop, cards, onRefusal } = raw as { stop?: unknown; cards?: unknown; onRefusal?: unknown }
  const found = EUROPE_STOPS.find((s) => s.id === stop)
  if (found === undefined || !Array.isArray(cards)) return null
  if (!cards.every((id) => typeof id === 'string' && cardsOf(found).some((c) => c.id === id))) return null
  const refusal = REFUSALS.find((r) => r === onRefusal)
  return { stop: found.id, cards: cards as string[], ...(refusal === undefined ? {} : { onRefusal: refusal }) }
}

export function freshState(seed: string, difficultyChosen: boolean): EuropeState {
  return { phase: difficultyChosen ? 'arrival' : 'difficulty', run: { seed, decisions: [] }, selected: [], recapped: [] }
}

/**
 * The run so far. A newcomer who has not chosen a difficulty starts on the
 * difficulty screen; one who has, at the arrival. A run under way resumes at
 * its screen; the years running resume at their start.
 */
export function loadEurope(seed: string, difficultyChosen: boolean): EuropeState {
  const fresh = freshState(seed, difficultyChosen)
  try {
    const raw = globalThis.localStorage?.getItem(KEY)
    if (raw === null || raw === undefined) return fresh
    const parsed = JSON.parse(raw) as { phase?: unknown; run?: { seed?: unknown; decisions?: unknown }; selected?: unknown; recapped?: unknown }
    const phase = PHASES.find((candidate) => candidate === parsed.phase)
    const runSeed = parsed.run?.seed
    const start = (parsed.run as { start?: unknown } | undefined)?.start
    const decisions = Array.isArray(parsed.run?.decisions) ? parsed.run.decisions.map(validDecision) : null
    if (phase === undefined || typeof runSeed !== 'string' || decisions === null || decisions.some((d) => d === null)) return fresh
    const selected = Array.isArray(parsed.selected) ? parsed.selected.filter((s): s is string => typeof s === 'string') : []
    const recapped = Array.isArray(parsed.recapped) ? ERA_IDS.filter((era) => (parsed.recapped as unknown[]).includes(era)) : []
    return {
      phase: phase === 'difficulty' ? fresh.phase : phase,
      run: { seed: runSeed, decisions: decisions as EuropeDecision[], ...(start === 1950 ? { start: 1950 as const } : {}) },
      selected,
      recapped,
    }
  } catch {
    return fresh
  }
}

export function saveEurope(state: EuropeState): void {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(state))
  } catch {
    // Not remembered; the run continues in this tab.
  }
}

/** Whether Build Europe has been played to its end at least once. */
export function europePlayed(): boolean {
  try {
    const raw = globalThis.localStorage?.getItem(KEY)
    return raw !== null && raw !== undefined && (JSON.parse(raw) as { phase?: unknown }).phase === 'final'
  } catch {
    return false
  }
}

/** A Build Europe game under way, as the home page's "Carry on" names it. */
export interface EuropeInProgress {
  readonly seed: string
  readonly start: 1950 | 1991
  /** Decisions taken so far. */
  readonly decisions: number
  /** The last stop decided ("1992, Maastricht"), or null before the first. */
  readonly lastStop: string | null
}

/**
 * The game under way, if any: started (past the arrival) and not yet at its
 * final screen. The home page offered "Carry on" for a mandate and nothing for
 * a Europe half built (tester round 8). Reverse: stop calling it in HomePage.
 */
export function europeInProgress(): EuropeInProgress | null {
  try {
    const raw = globalThis.localStorage?.getItem(KEY)
    if (raw === null || raw === undefined) return null
  } catch {
    return null
  }
  const state = loadEurope('', true)
  if (state.run.seed === '' || state.phase === 'arrival' || state.phase === 'difficulty' || state.phase === 'final') return null
  const last = EUROPE_STOPS.find((s) => s.id === state.run.decisions.at(-1)?.stop)
  // At a stop's moment or cards the game is at the next stop, not the last (tester round 9: "last stop 1970" at 1972).
  const at = state.phase === 'moment' || state.phase === 'cards' ? nextStop(state.run)?.stop : undefined
  return {
    seed: state.run.seed,
    start: state.run.start ?? 1991,
    decisions: state.run.decisions.length,
    lastStop: at !== undefined ? `now at ${at.year}, ${at.title}` : last === undefined ? null : `last stop ${last.year}, ${last.title}`,
  }
}

/** The band game's last result, carried back to the stop that offered it (tester round 10, QUESTIONS #74). */
export interface BandResult {
  readonly chapter: 'snake' | 'ems'
  /** What happened to your currency, in words ("You left the band, and took your rate back."). */
  readonly ending: string
  readonly cost: number
  readonly adviser: number
  /** What the adviser did, in one sentence. */
  readonly adviserText: string
}

const BAND_KEY = 'mandate.campaign.band.v1'

export function saveBandResult(result: BandResult): void {
  try {
    globalThis.localStorage?.setItem(BAND_KEY, JSON.stringify(result))
  } catch {
    // Not remembered.
  }
}

export function loadBandResult(chapter: 'snake' | 'ems'): BandResult | null {
  try {
    const raw = globalThis.localStorage?.getItem(BAND_KEY)
    if (raw === null || raw === undefined) return null
    const parsed = JSON.parse(raw) as Partial<BandResult>
    if (parsed.chapter !== chapter || typeof parsed.ending !== 'string' || typeof parsed.cost !== 'number' || typeof parsed.adviser !== 'number' || typeof parsed.adviserText !== 'string') return null
    return parsed as BandResult
  } catch {
    return null
  }
}
