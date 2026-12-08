/**
 * An absurd measure, asked again and again (QUESTIONS #59): political union
 * proposed alone at every stop from 1950 (the European army at 1954), a
 * second vote asked after every no, history's cards nowhere. Before #59 it
 * passed almost surely by asking again; it must now stay refused while
 * support has not really moved.
 *
 * `npx tsx src/simulation/dev/absurd.ts [seeds]`: the share of seeds where a
 * government above the nations stands by each year, and the votes it took.
 */
import { cardsOn, nextStop, playEurope, type EuropeDecision, type EuropeRun, type StopView } from '../euro/europe.ts'

const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv
const N = Number(argv[2] ?? 100)

const ask = (view: StopView): EuropeDecision => {
  const union = cardsOn(view).find((c) => c.id === 'army' || c.id === 'union')
  return { stop: view.stop.id, cards: union === undefined ? ['nothing'] : [union.id], onRefusal: 'revote' }
}

function play(seed: string, last: number): EuropeRun {
  let run: EuropeRun = { seed, decisions: [], start: 1950 }
  for (let guard = 0; guard < 40; guard += 1) {
    const view = nextStop(run)
    if (view === null || view.stop.year > last) break
    run = { ...run, decisions: [...run.decisions, ask(view)] }
  }
  return run
}

const marks = [1955, 1960, 1965, 1970, 1980, 1990]
const by = new Map<number, number>(marks.map((y) => [y, 0]))
let votes = 0
let first = 0
for (let i = 0; i < N; i += 1) {
  const seed = `absurd-${i}`
  const run = play(seed, 1990)
  const road = playEurope(run, 1990)
  const steps = road.founding?.steps ?? []
  votes += steps.filter((s) => s.result.votes.length > 0).length
  const passed = steps.find((s) => s.passed && s.to.political && !s.from.political)
  if (passed !== undefined && passed.year === steps[0]?.year && passed.attempt === 0) first += 1
  for (const y of marks) if (passed !== undefined && passed.year < y) by.set(y, by.get(y)! + 1)
}
console.log(`political union asked at every stop from 1950, ${N} seeds; votes held per run ${(votes / N).toFixed(1)}`)
console.log(`passed at the first ask (1950): ${first}/${N}`)
console.log(marks.map((y) => `by ${y}: ${by.get(y)}/${N}`).join('  '))

// The tester's seed (QUESTIONS #58), the same rule.
const tester = playEurope(play('2R98-Q6T5', 1990), 1990)
for (const s of tester.founding?.steps ?? []) {
  console.log(`  ${s.year}${s.attempt === 1 ? ' (second vote)' : ''}: ${s.result.votes.length === 0 ? 'not put: refused less than five years ago' : s.passed ? 'passed' : `refused by ${s.result.blockers.join(', ')}`}`)
}
