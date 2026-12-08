import { TOLERANCE, inflationTargetFor, sustainableRateFor, type ObservationSet, type RunConfig } from '../../simulation/index.ts'

/**
 * The words beside the effect screen's lamp, naming what moved.
 *
 * The lamp is `meetingVerdict`: headline inflation and unemployment, the two
 * figures the mandate scores. The screen's big figure is inflation *without*
 * energy. A bare "closer to your goal" beside "3.0 % held" puzzled a newcomer
 * (judges, winter 2026): the tag was true, but about numbers the screen did
 * not show. So the tag now says which of the two moved — "jobs closer
 * to target", "inflation with energy further from target" (headline: the pair of the gauge's "inflation without energy", and what easy's ending reads) — and stays exactly
 * as true as the lamp, because it reads the same figures with the same
 * threshold.
 *
 * A move that stays inside the landing zone (the objective ± `TOLERANCE`,
 * where the gauge says "on target") is neither closer nor further: 4.2 to
 * 4.1 % against a 4.2 % sustainable rate read "jobs further" beside a jobs
 * gauge saying "on target" (naive tester, round 4). Same rule in the lamp.
 */

/** Points of movement below which nothing happened: `meetingVerdict`'s own. */
const NOISE = 0.05

const NAMES = {
  headline_inflation: 'inflation with energy',
  unemployment: 'jobs',
} as const

export function verdictWords(before: ObservationSet, after: ObservationSet, config: RunConfig): string {
  const objective = { headline_inflation: inflationTargetFor(config), unemployment: sustainableRateFor(config) }
  const closer: string[] = []
  const further: string[] = []
  let read = 0
  let inside = 0
  for (const id of ['unemployment', 'headline_inflation'] as const) {
    const then = before.indicators[id]?.value ?? null
    const now = after.indicators[id]?.value ?? null
    if (then === null || now === null) continue
    read += 1
    const band = id === 'unemployment' ? TOLERANCE.unemployment : TOLERANCE.inflation
    if (Math.abs(then - objective[id]) <= band && Math.abs(now - objective[id]) <= band) {
      inside += 1
      continue
    }
    const gain = Math.abs(then - objective[id]) - Math.abs(now - objective[id])
    if (gain > NOISE) closer.push(NAMES[id])
    else if (gain < -NOISE) further.push(NAMES[id])
  }
  if (closer.length > 0 && further.length > 0) return `${closer.join(' and ')} closer, ${further.join(' and ')} further`
  if (closer.length > 0) return `${closer.join(' and ')} closer to target`
  if (further.length > 0) return `${further.join(' and ')} further from target`
  if (read > 0 && inside === read) return read === 1 ? 'on target' : 'both on target'
  return 'no clear change yet'
}
