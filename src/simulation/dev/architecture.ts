/**
 * Developer probe: each lever, alone and at full strength, against each shock
 * set, measured as the change in total (cohesion loss + sovereignty price)
 * against no architecture. Negative is a gain.
 *
 * Run with: npx tsx src/simulation/dev/architecture.ts
 */
import { LEVERS, LEVER_MAX, NO_ARCHITECTURE, withLever } from '../euro/architecture.ts'
import { SHOCK_SETS, measure } from '../euro/measure.ts'

const SEEDS = ['a', 'b', 'c', 'd', 'e', 'f']

for (const shocks of SHOCK_SETS) {
  const base = SEEDS.map((seed) => measure(NO_ARCHITECTURE, shocks, seed))
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
  const b = mean(base.map((m) => m.total))
  console.log(`\n${shocks}: base total ${b.toFixed(3)} worst spread ${mean(base.map((m) => m.worstSpread)).toFixed(0)}`)
  for (const lever of LEVERS) {
    for (let level = 1; level <= LEVER_MAX[lever]; level += 1) {
      const arch = withLever(NO_ARCHITECTURE, lever, level)
      const runs = SEEDS.map((seed) => measure(arch, shocks, seed))
      const t = mean(runs.map((m) => m.total))
      const c = mean(runs.map((m) => m.cohesionLoss))
      console.log(
        `  ${lever}=${level}  Δtotal ${(t - b).toFixed(3)}  Δcohesion ${(c - mean(base.map((m) => m.cohesionLoss))).toFixed(3)}  worst ${mean(runs.map((m) => m.worstSpread)).toFixed(0)}`,
      )
    }
  }
}
