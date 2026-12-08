import { cardAvailable, cardsOn, momentOf, nextStop, playEurope, previewOf, scoreOfRun, historyRun, weightiestChoices, type EuropeRun, type EuropeDecision } from '../euro/europe.ts'

// The road of the fourth naive tester (QUESTIONS #58): medium from 1950, the army on a revote,
// Britain at Rome, one money with an independent bank in 1970. Prints what each stop says, offers
// and previews, and the founding economy's inflation under one money.
// npx tsx src/simulation/dev/testerRoad.ts
const seed = '2R98-Q6T5'
const D: EuropeDecision[] = [
  { stop: 'schuman', cards: ['coal'] },
  { stop: 'edc', cards: ['army'], onRefusal: 'revote' },
  { stop: 'rome', cards: ['common-market', 'with-britain'] },
  { stop: 'cap', cards: ['aids'] },
  { stop: 'werner', cards: ['currency-bank'] },
  { stop: 'snake', cards: ['nothing'] },
  { stop: 'monetary-system', cards: ['nothing'] },
  { stop: 'single-act', cards: ['capital', 'champions'] },
  { stop: 'maastricht', cards: ['cohesion'] },
  { stop: 'pact', cards: ['mobility', 'social'] },
  { stop: 'east', cards: ['widen', 'funds'] },
  { stop: 'crash', cards: ['banking'] },
  { stop: 'debt', cards: ['reinsurance'] },
  { stop: 'whatever', cards: ['deposits'] },
  { stop: 'greece-again', cards: ['programme'] },
  { stop: 'brexit', cards: ['wait'] },
  { stop: 'pandemic', cards: ['nothing'] },
  { stop: 'energy', cards: ['wage', 'reinsurance'] },
  { stop: 'draghi', cards: ['nothing'] },
]
let run: EuropeRun = { seed, decisions: [], start: 1950 }
for (const d of D) {
  const view = nextStop(run)
  if (view === null) break
  if (view.stop.id !== d.stop) console.log(`!! expected ${d.stop}, got ${view.stop.id}`)
  const cards = cardsOn(view).filter((c) => cardAvailable(c, view.standing, view.founding, view.state))
  console.log(`${view.stop.year} ${view.stop.id} | ${momentOf(view)}`)
  console.log(`   cards: ${cards.map((c) => `${c.label}${c.history === true ? '*' : ''} ${(previewOf(view, [c.id]).passes * 100).toFixed(0)}%`).join(' / ')}`)
  const own = view.stop.id === d.stop ? d : { stop: view.stop.id, cards: ['nothing'] }
  run = { ...run, decisions: [...run.decisions, own] }
}
const res = playEurope(run)
for (const y of res.founding?.outcome.years ?? []) {
  if (y.year % 3 !== 0 && y.year !== 1973 && y.year !== 1993) continue
  console.log(y.year, y.members.filter((m) => m.member).map((m) => `${m.id} u${m.unemployment.toFixed(0)} p${m.inflation.toFixed(0)}`).join(' '))
}
for (const y of res.outcome.years) {
  if (y.year > 2008) continue
  console.log(y.year, y.members.filter((m) => m.inArea).map((m) => `${m.id} u${m.unemployment.toFixed(0)}`).join(' '))
}
console.log('left', res.final.left, 'score', scoreOfRun(run).toFixed(1), 'history', scoreOfRun(historyRun(seed, 1950)).toFixed(1))
console.log(weightiestChoices(run, 6).map((w) => `${w.stop.year} ${w.cards.map((c) => c.id).join('+')} ${w.points.toFixed(0)}`))
for (const w of weightiestChoices(run, 3)) console.log(w.stop.id, Object.entries(w.parts).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(' '))
