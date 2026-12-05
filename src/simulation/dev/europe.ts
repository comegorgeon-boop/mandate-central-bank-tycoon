/**
 * Prints the score of each typical road (CAMPAGNE-EUROPE part 6) for
 * QUESTIONS.md: `npx tsx src/simulation/dev/europe.ts`. Lower is better.
 */
import { runHistory } from '../euro/history.ts'
import { ROADS } from '../euro/roads.ts'
import { verdict } from '../euro/strategies.ts'

for (const [name, road] of Object.entries(ROADS)) {
  const o = runHistory(road.choices)
  console.log(
    `${name.padEnd(11)} ${verdict(o, road.choices).toFixed(1).padStart(6)}  lost ${o.outputLost.toFixed(1)}  excess jobless ${o.excessUnemployment.toFixed(1)}  trade +${o.tradeGain.toFixed(1)}  inflation ${o.inflationCost.toFixed(1)}  exits ${o.exits.join(',') || 'none'}  worst ${o.peakUnemployment.member} ${o.peakUnemployment.value.toFixed(0)} %`,
  )
}

// The same roads put to the peoples (step 1c): mean over 40 seeds, with how
// often each treaty failed and who voted to leave.
import { PROPOSAL_ROADS } from '../euro/roads.ts'
import { playRoad, roadVerdict, type PolityId } from '../euro/support.ts'

console.log('\nWith ratification and support (mean of 40 seeds):')
for (const [name, road] of Object.entries(PROPOSAL_ROADS)) {
  const seeds = Array.from({ length: 40 }, (_, i) => `road-${i}`)
  let total = 0
  const failed = new Map<number, number>()
  const left = new Map<PolityId, number>()
  const final = new Map<PolityId, number>()
  for (const seed of seeds) {
    const r = playRoad(road.proposals, seed)
    total += roadVerdict(r)
    for (const rat of r.ratifications) if (!rat.passed) failed.set(rat.year, (failed.get(rat.year) ?? 0) + 1)
    for (const id of r.final.left) left.set(id, (left.get(id) ?? 0) + 1)
    for (const [id, v] of Object.entries(r.final.support)) final.set(id as PolityId, (final.get(id as PolityId) ?? 0) + (v ?? 0) / seeds.length)
  }
  const lowest = [...final.entries()].sort((a, b) => a[1] - b[1]).slice(0, 3).map(([id, v]) => `${id} ${v.toFixed(0)}`)
  console.log(
    `${name.padEnd(11)} ${(total / seeds.length).toFixed(1).padStart(6)}  refused ${[...failed].map(([y, n]) => `${y}×${n}`).join(' ') || 'never'}  left ${[...left].map(([id, n]) => `${id}×${n}`).join(' ') || 'nobody'}  lowest support 2024: ${lowest.join(', ')}`,
  )
}
