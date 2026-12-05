import type { Difficulty } from '../types/core.ts'
import { guidanceHorizonFor } from './difficulty.ts'
import { GUIDANCE_HORIZON_MEETINGS } from './thresholds.ts'

/**
 * Meetings a binding path runs before it is judged, at this difficulty: the
 * base year in the economy's own time (`guidanceHorizonFor`). Every screen
 * that names a due date reads this, so it says what the engine will do.
 */
export function promiseHorizon(difficulty: Difficulty): number {
  return guidanceHorizonFor(difficulty, GUIDANCE_HORIZON_MEETINGS)
}
