/**
 * Build Europe's agency, measured (QUESTIONS #61):
 * `npx tsx src/simulation/dev/agencyEurope.ts [seeds] [1950|1991] [adviser|history]`.
 *
 * 1. Stops where the choice matters. On easy's adviser's road (or history's), at every stop,
 *    each card on the table is signed alone (and "Propose nothing"), the rest
 *    of the road kept as it was played; the stop counts when the best
 *    and worst of these differ by more than THRESHOLD points of the 2024
 *    score (lower is better; easy's adviser beats history by about 50 over a
 *    run from 1950). The same, crisis stops only.
 * 2. Tied-back lines. The lines the effect screen, the years' screens and the
 *    moments would show on that road and on history's (`consequences.ts`).
 */
import { adviserDecision, cardAvailable, cardsOn, historyDecision, playBy, scoreOfRun, type EuropeDecision, type EuropeRun, type StopView } from '../euro/europe.ts'
import { crisisFork, immediateLines, ledgerOf, played, segmentsOf, strongestGap, tiedBackLines, momentTieBack } from '../euro/consequences.ts'
import { createPrng } from '../rng/prng.ts'
import { toggleCard } from '../euro/europe.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process
const N = Number(process.argv[2] ?? 40)
const START = Number(process.argv[3] ?? 1950) === 1991 ? 1991 : 1950
const ROAD = process.argv[4] === 'history' ? 'history' : process.argv[4] === 'random' ? 'random' : 'adviser'
const THRESHOLD = 5
const seeds = Array.from({ length: N }, (_, i) => `ag${i}`)

let stops = 0
let mattering = 0
let crisisStops = 0
let crisisMattering = 0
const byStop = new Map<string, { n: number; matter: number; range: number }>()
let immediate = 0
let immediateDecisions = 0
let tied = 0
let tiedRuns = 0
let moments = 0
let forks = 0
let forkSpread = 0
const forkByStop = new Map<string, { n: number; spread: number }>()
// Each choice in the ledger at the stop just decided: does the economy show it (a gap past its bar, to 2024)?
let choices = 0
let economic = 0
let saidNothing = 0
const byCard = new Map<string, { n: number; econ: number }>()

for (const seed of seeds) {
  const views: StopView[] = []
  const run: EuropeRun = playBy(
    seed,
    (view) => {
      views.push(view)
      if (ROAD === 'history') return historyDecision(view.stop, view.facts)
      if (ROAD === 'adviser') return adviserDecision(view)
      // A player who picks: one to three cards at random among those on the table, toggled as the screen does.
      const rng = createPrng(`pick:${seed}:${view.stop.id}`)
      const options = cardsOn(view).filter((c) => cardAvailable(c, view.standing, view.founding, view.state) && c.kind !== 'union' && c.kind !== 'nothing')
      let cards: string[] = []
      const n = rng.nextInt(3) + (rng.next() < 0.15 ? 0 : 1)
      for (let i = 0; i < n && options.length > 0; i += 1) cards = toggleCard(view.stop, cards, options[rng.nextInt(options.length)]!.id)
      return { stop: view.stop.id, cards: cards.length === 0 ? ['nothing'] : cards, onRefusal: rng.next() < 0.5 ? 'optOut' : 'revote' }
    },
    START,
  )
  views.forEach((view, index) => {
    const options = cardsOn(view)
      .filter((card) => cardAvailable(card, view.standing, view.founding, view.state))
      .map((card) => card.id)
    const scores = options.map((id) => {
      const decision: EuropeDecision = { stop: view.stop.id, cards: [id], onRefusal: 'optOut' }
      return scoreOfRun({ ...run, decisions: run.decisions.map((d, j) => (j === index ? decision : d)) })
    })
    const range = Math.max(...scores) - Math.min(...scores)
    stops += 1
    const matters = range > THRESHOLD
    if (matters) mattering += 1
    if (view.stop.crisis) {
      crisisStops += 1
      if (matters) crisisMattering += 1
    }
    const entry = byStop.get(view.stop.id) ?? { n: 0, matter: 0, range: 0 }
    byStop.set(view.stop.id, { n: entry.n + 1, matter: entry.matter + (matters ? 1 : 0), range: entry.range + range })
    const fork = crisisFork(view, run)
    if (fork !== null) {
      forks += 1
      const values = fork.options.map((o) => o.outcome)
      const spread = Math.max(...values) - Math.min(...values)
      forkSpread += spread
      const f = forkByStop.get(view.stop.id) ?? { n: 0, spread: 0 }
      forkByStop.set(view.stop.id, { n: f.n + 1, spread: f.spread + spread })
    }
    const sofar: EuropeRun = { ...run, decisions: run.decisions.slice(0, index + 1) }
    const lines = immediateLines(sofar, view.stop.id)
    const yours = played(sofar)
    for (const entry of ledgerOf(sofar, view.stop.id)) {
      const gap = strongestGap(yours, played(entry.arm), entry.card.effective ?? view.stop.effective ?? view.stop.year, 2024)
      choices += 1
      if (gap !== null) economic += 1
      const key = `${view.stop.id}:${entry.kind === 'declined' ? 'not-' : ''}${entry.card.id}`
      const c = byCard.get(key) ?? { n: 0, econ: 0 }
      byCard.set(key, { n: c.n + 1, econ: c.econ + (gap !== null ? 1 : 0) })
    }
    if (lines.length === 0) saidNothing += 1
    immediateDecisions += 1
    if (lines.length > 0) immediate += 1
    const before: EuropeRun = { ...run, decisions: run.decisions.slice(0, index) }
    if (momentTieBack(before, view) !== null) moments += 1
  })
  let count = 0
  for (const segment of segmentsOf(run)) count += tiedBackLines(run, segment.from, segment.to).length
  tied += count
  if (count > 0) tiedRuns += 1
}

const pct = (a: number, b: number): string => `${a}/${b} (${b === 0 ? 0 : Math.round((100 * a) / b)} %)`
console.log(`Build Europe agency, ${N} seeds from ${START}, ${ROAD}'s road; threshold ${THRESHOLD} points of the 2024 score`)
console.log(`stops where the choice moves the score by more than ${THRESHOLD}: ${pct(mattering, stops)}; crisis stops: ${pct(crisisMattering, crisisStops)}`)
for (const [id, e] of byStop) console.log(`  ${id.padEnd(16)} ${pct(e.matter, e.n).padEnd(14)} mean range ${(e.range / e.n).toFixed(1)}`)
console.log(`crisis forks drawn: ${forks} of ${crisisStops} crisis stops (from 1991: ${[...forkByStop.values()].reduce((a, f) => a + f.n, 0)}), mean spread ${(forkSpread / Math.max(1, forks)).toFixed(1)} pt of the reading`)
for (const [id, f] of forkByStop) console.log(`  fork ${id.padEnd(14)} ${f.n} · mean spread ${(f.spread / f.n).toFixed(1)} pt`)
console.log(`decisions with an immediate tied line: ${pct(immediate, immediateDecisions)}`)
console.log(`tied-back lines on the years' screens: ${tied} in ${N} runs (${(tied / N).toFixed(1)} a run; runs with at least one: ${tiedRuns})`)
console.log(`moments with a tie-back line: ${moments}`)
console.log(`choices (ledger entries at the stop decided) with a visible economic effect: ${pct(economic, choices)}`)
console.log(`decisions whose effect screen says nothing changed: ${pct(saidNothing, immediateDecisions)}`)
for (const [key, c] of [...byCard].sort((a, b) => a[1].econ / a[1].n - b[1].econ / b[1].n).slice(0, 30)) console.log(`  ${key.padEnd(34)} economic ${pct(c.econ, c.n)}`)
