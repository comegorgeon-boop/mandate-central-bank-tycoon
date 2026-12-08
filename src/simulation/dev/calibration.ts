/**
 * Do the odds the screen shows match what happens? (BRIEF, priority 1,
 * point 2; QUESTIONS #59.)
 *
 *   npx tsx src/simulation/dev/calibration.ts [strategies=24] [seeds=25]
 *
 * Players: history, easy's adviser, and rule-players that sign a hashed half
 * of the cards on the table (as `luck.ts`), from 1950 and from 1991. At every
 * stop the odds the cards screen shows for the chosen package (`previewOf`)
 * are kept; the vote at that stop (its first attempt, before any opt-out) is
 * what happened. The table buckets the shown odds and compares them with the
 * share that passed. Then the same for each country's yes, and the second
 * votes (odds the engine computed, never shown before the no).
 *
 * Then history's road: how often each historical package passes, at which
 * stage it fails, and who refuses it.
 */
import {
  adviserDecision,
  cardAvailable,
  chanceOfPassing,
  cardsOn,
  historyDecision,
  nextStop,
  playEurope,
  previewOf,
  proposalsOf,
  type EuropeDecision,
  type EuropeRun,
  type StopView,
} from '../euro/europe.ts'
import { hashUnit } from '../rng/prng.ts'

const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv
const K = Number(argv[2] ?? 24)
const S = Number(argv[3] ?? 25)

function strategy(k: number): (view: StopView) => EuropeDecision {
  if (k === 0) return (view) => historyDecision(view.stop, view.facts)
  if (k === 1) return adviserDecision
  return (view) => {
    const cards = cardsOn(view).filter((c) => cardAvailable(c, view.standing, view.founding, view.state) && c.kind !== 'nothing')
    const chosen: string[] = []
    const groups = new Set<string>()
    for (const card of cards) {
      if (card.group !== undefined && groups.has(card.group)) continue
      if (hashUnit('calibration', k, view.stop.id, card.id) < (card.kind === 'union' ? 0.25 : 0.5)) {
        chosen.push(card.id)
        if (card.group !== undefined) groups.add(card.group)
      }
    }
    const held = previewOf(view, chosen).held
    const open = chosen.filter((id) => !held.includes(id))
    return { stop: view.stop.id, cards: open.length === 0 ? ['nothing'] : open, onRefusal: hashUnit('calibration', k, view.stop.id, 'refusal') < 0.5 ? 'revote' : 'optOut' }
  }
}

interface Shown {
  readonly odds: number
  readonly countries: ReadonlyArray<{ readonly polity: string; readonly odds: number; readonly revealed: boolean }>
}

/** Plays a rule, keeping what the screen showed at each stop. */
function playShown(seed: string, decide: (view: StopView) => EuropeDecision, start: 1950 | 1991): { run: EuropeRun; shown: Array<Shown | null> } {
  let run: EuropeRun = start === 1991 ? { seed, decisions: [] } : { seed, decisions: [], start }
  const shown: Array<Shown | null> = []
  for (let guard = 0; guard < 40; guard += 1) {
    const view = nextStop(run)
    if (view === null) break
    const decision = decide(view)
    const preview = previewOf(view, decision.cards)
    shown.push(preview.odds.length === 0 ? null : { odds: preview.passes, countries: preview.odds.map((o) => ({ polity: o.polity, odds: o.odds, revealed: o.revealed })) })
    run = { ...run, decisions: [...run.decisions, decision] }
  }
  return { run, shown }
}

const EDGES = [0, 0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95, 1.0001]
type Bucket = { n: number; shown: number; passed: number }
const fresh = (): Bucket[] => EDGES.slice(1).map(() => ({ n: 0, shown: 0, passed: 0 }))
const put = (buckets: Bucket[], odds: number, passed: boolean) => {
  const i = EDGES.findIndex((e, j) => odds >= e && odds < EDGES[j + 1]!)
  const b = buckets[i]!
  b.n += 1
  b.shown += odds
  b.passed += passed ? 1 : 0
}
const table = (title: string, buckets: Bucket[]) => {
  console.log(`\n${title}`)
  console.log('shown odds   votes   mean shown   passed')
  buckets.forEach((b, i) => {
    if (b.n === 0) return
    const range = `${Math.round(EDGES[i]! * 100)}–${Math.min(100, Math.round(EDGES[i + 1]! * 100))} %`
    console.log(`${range.padEnd(12)} ${String(b.n).padStart(5)}   ${((100 * b.shown) / b.n).toFixed(1).padStart(8)} %   ${((100 * b.passed) / b.n).toFixed(1).padStart(5)} %`)
  })
  const n = buckets.reduce((s, b) => s + b.n, 0)
  const brier = buckets.reduce((s, b) => s + b.n * ((b.shown - b.passed) / Math.max(1, b.n)) ** 2, 0) / Math.max(1, n)
  console.log(`(${n} votes; mean squared gap between shown and passed, by bucket: ${(brier * 10000).toFixed(1)} per 10,000)`)
}

const packages = fresh()
const countries = fresh()
const conditioned = fresh()
const seconds = fresh()
/** Per stop, the uncertain packages (shown between 5 and 95 %): where shown and passed part ways. */
const byStop = new Map<string, { n: number; shown: number; passed: number }>()
/** History's road: per stop, how often the package passed first time, and finally. */
const historyStops = new Map<string, { n: number; first: number; final: number; government: Map<string, number>; people: Map<string, number> }>()

for (const start of [1950, 1991] as const) {
  for (let k = 0; k < K; k += 1) {
    const decide = strategy(k)
    for (let s = 0; s < S; s += 1) {
      const seed = `cal-${start}-${s}`
      const { run, shown } = playShown(seed, decide, start)
      const road = playEurope(run)
      const { proposalOf, foundingOf } = proposalsOf(run.decisions)
      run.decisions.forEach((decision, i) => {
        const before = (road.founding?.steps ?? []).find((st) => st.index === foundingOf[i] && st.attempt === 0)
        const after = road.steps.find((st) => st.index === proposalOf[i] && st.attempt === 0)
        const step = before ?? after
        const second = before !== undefined
          ? (road.founding?.steps ?? []).find((st) => st.index === foundingOf[i] && st.attempt === 1)
          : road.steps.find((st) => st.index === proposalOf[i] && st.attempt === 1)
        const show = shown[i]
        if (step !== undefined && step.result.votes.length > 0 && show !== null && show !== undefined) {
          put(packages, show.odds, step.result.passed)
          if (show.odds > 0.05 && show.odds < 0.95) {
            const row = byStop.get(decision.stop) ?? { n: 0, shown: 0, passed: 0 }
            row.n += 1
            row.shown += show.odds
            row.passed += step.result.passed ? 1 : 0
            byStop.set(decision.stop, row)
          }
          for (const c of show.countries) {
            const vote = step.result.votes.find((v) => v.polity === c.polity)
            if (vote === undefined) continue
            put(countries, c.odds, vote.yes)
            if (c.revealed) put(conditioned, c.odds, vote.yes)
          }
        }
        if (second !== undefined && second.result.votes.length > 0) {
          put(seconds, chanceOfPassing(second.before, second.result.votes, second.result.treaty), second.result.passed)
        }
        if (k === 0 && step !== undefined && step.result.votes.length > 0) {
          const key = `${start} ${decision.stop}`
          const row = historyStops.get(key) ?? { n: 0, first: 0, final: 0, government: new Map(), people: new Map() }
          row.n += 1
          row.first += step.result.passed ? 1 : 0
          row.final += step.passed || second?.passed === true ? 1 : 0
          for (const v of step.result.votes.filter((x) => !x.yes)) {
            const into = v.government ? row.people : row.government
            into.set(v.polity, (into.get(v.polity) ?? 0) + 1)
          }
          historyStops.set(key, row)
        }
      })
    }
  }
}

table('Packages: the odds the cards screen showed, against the first vote', packages)
table('Countries: each country’s shown chance of a yes, against its vote', countries)
table('…of which odds conditioned on an earlier vote on the same question', conditioned)
table('Second votes: the engine’s odds at the vote (not shown before the no)', seconds)

console.log('\nUncertain packages (shown 5–95 %), stop by stop: mean shown against passed')
for (const [stop, row] of [...byStop].sort((a, b) => b[1].n - a[1].n)) {
  console.log(`${stop.padEnd(18)} ${String(row.n).padStart(5)}   ${((100 * row.shown) / row.n).toFixed(1).padStart(5)} %   ${((100 * row.passed) / row.n).toFixed(1).padStart(5)} %`)
}

console.log(`\nHistory’s road (${S} seeds each): the historical package at each stop`)
console.log('start stop               passed first   passed in the end   refused by a government | by its parliament or people')
for (const [key, row] of historyStops) {
  const fmt = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).map(([id, n]) => `${id}×${n}`).join(' ') || '—'
  console.log(`${key.padEnd(24)} ${String(row.first).padStart(3)}/${row.n}   ${String(row.final).padStart(3)}/${row.n}   ${fmt(row.government)} | ${fmt(row.people)}`)
}
