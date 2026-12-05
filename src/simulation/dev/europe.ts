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
