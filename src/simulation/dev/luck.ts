/**
 * Build Europe: how much of the final score's spread comes from the vote
 * draws (the seed) and how much from the choices (QUESTIONS #55).
 *
 *   npx tsx src/simulation/dev/luck.ts [strategies=10] [seeds=10] [start=1950]
 *
 * A strategy is a rule that, at every stop, signs a subset of the cards on
 * the table, drawn from a hash of the strategy and the stop (never of the
 * seed): the same player on every seed. Strategy 0 is history's choices,
 * strategy 1 the easy adviser's. The seed draws every ratification and every
 * exit referendum; the shocks are history's and do not depend on it.
 *
 * The spread is split two ways (a two-way analysis of variance without
 * replication): between strategies (the choices), between seeds (the luck),
 * and the interaction (luck that depends on what was chosen — a vote that
 * only exists because of a choice).
 */
import { adviserDecision, cardAvailable, cardsOn, historyDecision, playBy, scoreOfRun, type EuropeDecision, type StopView } from '../euro/europe.ts'
import { hashUnit } from '../rng/prng.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process

const K = Number(process.argv[2] ?? 10)
const S = Number(process.argv[3] ?? 10)
const start = (Number(process.argv[4] ?? 1950) === 1991 ? 1991 : 1950) as 1950 | 1991

function strategy(k: number): (view: StopView) => EuropeDecision {
  if (k === 0) return (view) => historyDecision(view.stop, view.facts)
  if (k === 1) return adviserDecision
  return (view) => {
    const cards = cardsOn(view).filter((c) => cardAvailable(c, view.standing, view.founding, view.state) && c.kind !== 'nothing')
    const chosen: string[] = []
    const groups = new Set<string>()
    for (const card of cards) {
      if (card.group !== undefined && groups.has(card.group)) continue
      // About one card in two; a federalist strategy now and then.
      if (hashUnit('luck', k, view.stop.id, card.id) < (card.kind === 'union' ? 0.25 : 0.5)) {
        chosen.push(card.id)
        if (card.group !== undefined) groups.add(card.group)
      }
    }
    return { stop: view.stop.id, cards: chosen.length === 0 ? ['nothing'] : chosen, onRefusal: hashUnit('luck', k, view.stop.id, 'refusal') < 0.5 ? 'revote' : 'abandon' }
  }
}

const seeds = Array.from({ length: S }, (_, i) => `luck-${i}`)
const score: number[][] = []
for (let k = 0; k < K; k += 1) {
  const decide = strategy(k)
  score.push(seeds.map((seed) => scoreOfRun(playBy(seed, decide, start))))
}

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const grand = mean(score.flat())
const byStrategy = score.map(mean)
const bySeed = seeds.map((_, s) => mean(score.map((row) => row[s]!)))
const ssTotal = score.flat().reduce((a, x) => a + (x - grand) ** 2, 0)
const ssChoice = S * byStrategy.reduce((a, m) => a + (m - grand) ** 2, 0)
const ssLuck = K * bySeed.reduce((a, m) => a + (m - grand) ** 2, 0)
const ssBoth = ssTotal - ssChoice - ssLuck
const pc = (x: number) => `${((100 * x) / ssTotal).toFixed(0)} %`
const sd = (xs: readonly number[]) => Math.sqrt(mean(xs.map((x) => (x - mean(xs)) ** 2)))

console.log(`Build Europe from ${start}: ${K} strategies × ${S} seeds (score, lower is better)`)
console.log(`  strategy means: ${byStrategy.map((m) => m.toFixed(0)).join(' ')}  (0 = history, 1 = adviser)`)
console.log(`  spread of one strategy across seeds (sd): ${score.map((row) => sd(row).toFixed(0)).join(' ')}`)
console.log(`  share of the variance — choices: ${pc(ssChoice)}, vote draws: ${pc(ssLuck)}, draws that depend on the choices: ${pc(ssBoth)}`)
console.log(`  sd of strategy means ${sd(byStrategy).toFixed(1)}, sd of seed means ${sd(bySeed).toFixed(1)}, mean within-strategy sd ${mean(score.map(sd)).toFixed(1)}`)
