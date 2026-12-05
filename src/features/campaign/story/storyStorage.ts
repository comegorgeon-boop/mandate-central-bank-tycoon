import { FOUNDING, STOPS, type StoryPicks } from './script.ts'

/** Where the player is in the storyboard (docs/STORYBOARD-EURO.md). */
export type StoryPhase = 'difficulty' | 'arrival' | 'choice' | 'treaty' | 'run' | 'recap' | 'shock' | 'final'

export interface StoryState {
  readonly phase: StoryPhase
  readonly picks: StoryPicks
}

const KEY = 'mandate.campaign.story.v1'
const PHASES: readonly StoryPhase[] = ['difficulty', 'arrival', 'choice', 'treaty', 'run', 'recap', 'shock', 'final']

function validPicks(raw: unknown): StoryPicks | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { founding, stops } = raw as { founding?: unknown; stops?: unknown }
  if (!Array.isArray(founding) || !Array.isArray(stops)) return null
  const okFounding = founding.every(
    (id, index) => typeof id === 'string' && FOUNDING[index]?.options.some((option) => option.id === id) === true,
  )
  const okStops = stops.every(
    (id, index) => typeof id === 'string' && STOPS[index]?.choice.options.some((option) => option.id === id) === true,
  )
  if (!okFounding || !okStops) return null
  if (stops.length > 0 && founding.length < FOUNDING.length) return null
  return { founding: founding as string[], stops: stops as string[] }
}

/**
 * The story so far. A newcomer who has not chosen a difficulty starts on the
 * difficulty screen; one who has, at the arrival. A story under way resumes
 * at its screen, except the years running, which resume at their start.
 */
export function loadStory(difficultyChosen: boolean): StoryState {
  const fresh: StoryState = { phase: difficultyChosen ? 'arrival' : 'difficulty', picks: { founding: [], stops: [] } }
  try {
    const raw = globalThis.localStorage?.getItem(KEY)
    if (raw === null || raw === undefined) return fresh
    const parsed = JSON.parse(raw) as { phase?: unknown; picks?: unknown }
    const picks = validPicks(parsed.picks)
    const phase = PHASES.find((candidate) => candidate === parsed.phase)
    if (picks === null || phase === undefined) return fresh
    if (phase === 'difficulty') return { ...fresh, picks }
    return { phase, picks }
  } catch {
    return fresh
  }
}

export function saveStory(state: StoryState): void {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(state))
  } catch {
    // Not remembered; the story continues in this tab.
  }
}

/** Whether the story has been played to its end at least once. */
export function storyPlayed(): boolean {
  try {
    const raw = globalThis.localStorage?.getItem(KEY)
    return raw !== null && raw !== undefined && (JSON.parse(raw) as { phase?: unknown }).phase === 'final'
  } catch {
    return false
  }
}
