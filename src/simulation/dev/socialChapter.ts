/**
 * The social chapter and the champions card (QUESTIONS #56), on 40 seeds:
 * `npx tsx src/simulation/dev/socialChapter.ts`. What each country pays or
 * gains for the chapter in 1997 on history's road, how often the 1997 package
 * passes with it, with the London variant and without it, and what each
 * choice is worth against history's (lower is better).
 */
import { adviserDecision, historyRun, playBy, playEurope, scoreOfRun, type EuropeDecision, type StopView } from '../euro/europe.ts'

const N = 40
const seeds = Array.from({ length: N }, (_, i) => `p${i}`)

const swap = (stop: string, cards: readonly string[]) => (v: StopView): EuropeDecision => {
  const d = adviserDecision(v)
  return v.stop.id === stop ? { ...d, cards } : d
}
const onHistory = (stop: string, cards: readonly string[], start: 1950 | 1991) => (seed: string) => {
  const h = historyRun(seed, start)
  return { ...h, decisions: h.decisions.map((d) => (d.stop === stop ? { ...d, cards } : d)) }
}

for (const start of [1991, 1950] as const) {
  const costs = new Map<string, number>()
  let passedWith = 0
  let seen = 0
  for (const seed of seeds) {
    const run = historyRun(seed, start)
    const road = playEurope(run)
    const step = road.steps.find((s) => s.year === 1997 && s.attempt === 0)
    if (step === undefined) continue
    seen += 1
    if (step.passed) passedWith += 1
    for (const v of step.result.votes) costs.set(v.polity, (costs.get(v.polity) ?? 0) + v.cost / N)
  }
  console.log(`from ${start}: history's 1997 package (Pact + social chapter) passed first time on ${passedWith}/${seen}; mean cost by country: ${[...costs].map(([id, c]) => `${id} ${c.toFixed(1)}`).join(' ')}`)
  const variants: Array<[string, (seed: string) => ReturnType<typeof historyRun>]> = [
    ['history', (s) => historyRun(s, start)],
    ['history, the chapter without London', onHistory('pact', ['pact', 'social-protocol'], start)],
    ['history, no social chapter', onHistory('pact', ['pact'], start)],
    ['adviser', (s) => playBy(s, adviserDecision, start)],
    ['adviser + social chapter', (s) => playBy(s, swap('pact', ['pact', 'social']), start)],
    ['adviser + chapter without London', (s) => playBy(s, swap('pact', ['pact', 'social-protocol']), start)],
  ]
  if (start === 1950) {
    variants.push(['history, champions for competition', onHistory('single-act', ['market', 'capital', 'champions', 'delors-funds'], start)])
    variants.push(['adviser, champions for competition', (s) => playBy(s, swap('single-act', ['market', 'champions', 'delors-funds']), start)])
  }
  for (const [name, road] of variants) {
    const scores = seeds.map((seed) => scoreOfRun(road(seed)))
    console.log(`  ${name.padEnd(38)} ${(scores.reduce((a, b) => a + b, 0) / N).toFixed(2)}`)
  }
}
