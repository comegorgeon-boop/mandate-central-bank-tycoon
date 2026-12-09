/**
 * One road, every screen's numbers (tester round 6, QUESTIONS #64):
 * `npx tsx src/simulation/dev/roadProbe.ts [student|odd|history] [seed]`.
 * Prints the founding rows against the record, each stop's immediate lines,
 * the final screen's counted choices and the total against history.
 */
import { cardAvailable, cardsOn, nextStop, historyDecision, scoreOfRun, historyRun, historyRecord, playEurope, type EuropeRun, type EuropeDecision } from '../euro/europe.ts'
import { immediateLines, countedChoices, crisisFork, priceOf, departuresFromHistory, outlookAgainstNothing, riskLine } from '../euro/consequences.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process
const which = process.argv[2] ?? 'student'
const seed = process.argv[3] ?? 'r6-probe'
const ROADS: Record<string, Record<string, EuropeDecision>> = {
  student: {
    edc: { stop: 'edc', cards: ['army'], onRefusal: 'revote' },
    cap: { stop: 'cap', cards: ['aids'] },
    werner: { stop: 'werner', cards: ['currency-now'] },
  },
  odd: {
    rome: { stop: 'rome', cards: ['common-market', 'with-britain'] },
    werner: { stop: 'werner', cards: ['currency-now'] },
    'single-act': { stop: 'single-act', cards: ['capital'] },
    entry: { stop: 'entry', cards: ['core'] },
    crash: { stop: 'crash', cards: ['banking'] },
    whatever: { stop: 'whatever', cards: ['fiscal'] },
  },
  history: {},
}
const road = ROADS[which] ?? {}
let run: EuropeRun = { seed, decisions: [], start: 1950 }
for (let guard = 0; guard < 40; guard += 1) {
  const view = nextStop(run)
  if (view === null) break
  const d = road[view.stop.id] ?? historyDecision(view.stop, view.facts)
  const fork = crisisFork(view, run)
  const keys = cardsOn(view).filter((c) => cardAvailable(c, view.standing, view.founding, view.state))
  console.log(`\n== ${view.stop.year} ${view.stop.id}: ${d.cards.join('+')}`)
  console.log(`   keys: ${keys.map((c) => `${c.id} [${priceOf(view, c.id) ?? '-'}]`).join(' / ')}`)
  if (fork !== null) console.log(`   fork ${fork.who}: ${fork.options.map((o) => `${o.id} ${o.outcome.toFixed(1)} score${o.score.toFixed(1)}`).join(' / ')}`)
  for (const id of d.cards) {
    const o = outlookAgainstNothing(view, run, d.cards, id)
    if (o !== null) console.log(`   outlook ${id}: score ${o.score.toFixed(1)} slump ${o.slump?.toFixed(1) ?? '-'} against ${typeof o.against === 'string' ? o.against : o.against.id}${o.risk ? ' ' + riskLine(o.risk) : ''}`)
  }
  for (const c of keys) {
    if (d.cards.includes(c.id)) continue
    const o = outlookAgainstNothing(view, run, d.cards, c.id)
    if (o !== null && o.risk !== null) console.log(`   key ${c.id}: ${riskLine(o.risk)}`)
  }
  run = { ...run, decisions: [...run.decisions, d] }
  for (const line of immediateLines(run, view.stop.id)) console.log(`   ${line.good ? 'BETTER' : 'WORSE '} ${line.lead}: ${line.text} (score ${line.score.toFixed(1)})`)
}
const res = playEurope(run)
const rec = historyRecord(1950)
for (const y of res.founding?.outcome.years ?? []) {
  if (y.year % 4 !== 0 || y.year > 1990) continue
  const r = rec.founding!.years.find((x) => x.year === y.year)!
  console.log(
    y.year,
    y.members
      .filter((m) => m.member)
      .map((m) => {
        const h = r.members.find((x) => x.id === m.id)!
        return `${m.id} u${m.unemployment.toFixed(1)}/${h.unemployment.toFixed(1)} p${m.inflation.toFixed(1)}/${h.inflation.toFixed(1)} y${((m.income / h.income - 1) * 100).toFixed(0)}%`
      })
      .join(' '),
  )
}
const mine = scoreOfRun(run)
const hist = scoreOfRun(historyRun(seed, 1950))
console.log(`\nscore ${mine.toFixed(1)} history ${hist.toFixed(1)} total against history ${(hist - mine).toFixed(1)}`)
for (const w of countedChoices(run, 8)) console.log(`  ${w.stop.year} ${w.label} ${w.points.toFixed(1)}`)
const dep = departuresFromHistory(run)
console.log(`departures total ${dep.total.toFixed(1)} sum ${dep.items.reduce((a, b) => a + b.points, 0).toFixed(1)}`)
for (const it of dep.items) console.log(`  ${it.stop.year} ${it.label} ${it.points.toFixed(1)}`)
