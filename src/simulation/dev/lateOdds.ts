/**
 * Tester round 10 (QUESTIONS #74): the late tables' odds. `npx tsx src/simulation/dev/lateOdds.ts [seeds]`.
 * On history's road from 1950, each card alone at 2020, 2022 and 2024: its odds, and who refuses and why
 * (a government's no in the Council, known in advance, or a people's draw).
 */
import { cardAvailable, cardsOn, historyDecision, nextStop, previewOf, type EuropeRun } from '../euro/europe.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process
const seeds = Number(process.argv[2] ?? 6)
for (let s = 0; s < seeds; s += 1) {
  let run: EuropeRun = { seed: `late-${s}`, decisions: [], start: 1950 }
  for (;;) {
    const view = nextStop(run)
    if (view === null) break
    if (view.stop.year >= 2020) {
      const rows = cardsOn(view)
        .filter((c) => c.kind !== 'nothing' && cardAvailable(c, view.standing, view.founding, view.state))
        .map((c) => {
          const p = previewOf(view, [c.id])
          const govNo = p.odds.filter((o) => !o.government).map((o) => o.polity)
          const low = p.odds.filter((o) => o.government && o.odds < 0.5).map((o) => `${o.polity}:${(o.odds * 100).toFixed(0)}`)
          return `${c.id} ${(p.passes * 100).toFixed(0)}%${govNo.length ? ` gov-no[${govNo.join(',')}]` : ''}${low.length ? ` people[${low.join(',')}]` : ''}`
        })
      console.log(run.seed, view.stop.year, view.window.kinds.join('+') || '-', rows.join(' | '))
    }
    run = { ...run, decisions: [...run.decisions, historyDecision(view.stop, view.facts)] }
  }
}
