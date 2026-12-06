/**
 * The one word under a mandate gauge: where its cursor is.
 *
 * A guard (growth, "do not break") is breached only past its floor, so a
 * reading between the floor and zero is neither breached nor growing: it said
 * "growing" beside −0.1 %, found playing ECB medium (JOURNAL 60).
 */
export function cursorWord(reading: {
  readonly kind: string
  readonly value: number
  readonly distance: number
  readonly met: boolean
  readonly breached: boolean
}): string {
  if (reading.kind === 'guard') {
    if (reading.breached) return 'shrinking'
    return reading.value < 0 ? 'stalling' : 'growing'
  }
  if (reading.met) return 'in the zone'
  return reading.distance > 0 ? 'above the zone' : 'below the zone'
}
