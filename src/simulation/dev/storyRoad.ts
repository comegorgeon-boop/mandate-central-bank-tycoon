import { cardAvailable, cardsOn, historyDecision, momentOf, playBy, playEurope, voteAt, weightiestChoices, type EuropeRun } from '../euro/europe.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process

// What each stop says and offers on a road (QUESTIONS #55).
// npx tsx src/simulation/dev/storyRoad.ts s3 'schuman=coal+union;werner=currency-now;rome=common-market+with-britain'
const seed = process.argv[2] ?? 's3'
const overrides: Record<string, string[]> = Object.fromEntries(
  (process.argv[3] ?? 'schuman=coal+union;werner=currency-now').split(';').map((kv: string) => {
    const [k, v] = kv.split('=')
    return [k!, v!.split('+')]
  }),
)
let run: EuropeRun = { seed, decisions: [], start: 1950 }
run = playBy(
  seed,
  (view) => {
    const cards = cardsOn(view).filter((c) => cardAvailable(c, view.standing, view.founding, view.state))
    console.log(`${view.stop.year} ${view.stop.id} | ${momentOf(view)}`)
    console.log(`   members ${view.facts.members.join(',')} money ${view.facts.money} pol ${view.facts.political} euro ${view.facts.euro}`)
    console.log(`   cards: ${cards.map((c) => c.label).join(' / ')}`)
    const own = overrides[view.stop.id]
    const d = own === undefined ? historyDecision(view.stop, view.facts) : { stop: view.stop.id, cards: own, onRefusal: 'revote' as const }
    const r = { ...run, decisions: [...run.decisions, d] }
    run = r
    const v = voteAt(r, view.stop.id)
    console.log(`   signs ${d.cards.join('+')} -> ${v === null ? 'no vote' : v.step.passed ? 'passed' : `failed (${v.step.result.blockers.join(',')})`}`)
    return d
  },
  1950,
)
const res = playEurope(run)
console.log('left', res.final.left, 'exitVoted', res.final.exitVoted)
console.log(weightiestChoices(run).map((w) => `${w.stop.year} ${w.cards.map((c) => c.id).join('+')} ${w.points.toFixed(0)}`))
