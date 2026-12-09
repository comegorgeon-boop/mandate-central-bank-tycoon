/**
 * Tester round 6's complaints, measured (QUESTIONS #64):
 * `npx tsx src/simulation/dev/agencyEurope6.ts [seeds] [history|random|adviser]`.
 * Each measure is taken twice on the same runs: "old" is the rule the screens
 * used before #64, "new" the rule they use now.
 *
 * 1. Founding years apart from history's marker: years 1952–1990 where some
 *    member's bars read differently from the marker (old: whole-percent
 *    jobless or inflation; new: also output per head, 1 % or more).
 * 2. Preview against result, one sign: each choice made, the sign its key
 *    gave before the vote (old: the card alone against nothing, the vote
 *    played; new: `outlookAgainstNothing`) against the sign of its line after (old: the
 *    gap quoted; new: the score), where both speak.
 * 3. The final screen: runs where one listed choice outweighs the total
 *    (old: `countedChoices`), and runs whose worst choice is named.
 * 4. Keys from 2003 that say "no change" (old: the card alone against
 *    nothing; new: `outlookAgainstNothing`).
 * 5. Choices whose line after the vote quotes a gap against them past twice
 *    its bar: share whose key had warned (old: none did).
 */
import { historyRecord, adviserDecision, cardAvailable, cardsOn, historyDecision, historyRun, playBy, scoreOfRun, toggleCard, type EuropeDecision, type EuropeRun, type StopView } from '../euro/europe.ts'
import { countedChoices, crisisFork, departuresFromHistory, ledgerOf, outlookAgainstNothing, played, strongestGap, RISK_STRENGTH } from '../euro/consequences.ts'
import { createPrng } from '../rng/prng.ts'
import { FUTURE_LAST } from '../euro/future.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process
const N = Number(process.argv[2] ?? 20)
const ROAD = process.argv[3] ?? 'random'
const seeds = Array.from({ length: N }, (_, i) => `ag${i}`)

const c = { years: 0, apartOld: 0, apartNew: 0, pairs: 0, agreeOld: 0, pairsNew: 0, agreeNew: 0, runs: 0, outweighOld: 0, worstOld: 0, worstNew: 0, sumGap: 0, late: 0, lateOld: 0, lateNew: 0, adverse: 0, warned: 0 }

for (const seed of seeds) {
  const views: StopView[] = []
  const run: EuropeRun = playBy(
    seed,
    (view) => {
      views.push(view)
      if (ROAD === 'history') return historyDecision(view.stop, view.facts)
      if (ROAD === 'adviser') return adviserDecision(view)
      const rng = createPrng(`pick:${seed}:${view.stop.id}`)
      const options = cardsOn(view).filter((card) => cardAvailable(card, view.standing, view.founding, view.state) && card.kind !== 'union' && card.kind !== 'nothing')
      let cards: string[] = []
      const n = rng.nextInt(3) + (rng.next() < 0.15 ? 0 : 1)
      for (let i = 0; i < n && options.length > 0; i += 1) cards = toggleCard(view.stop, cards, options[rng.nextInt(options.length)]!.id)
      return { stop: view.stop.id, cards: cards.length === 0 ? ['nothing'] : cards, onRefusal: rng.next() < 0.5 ? 'optOut' : 'revote' }
    },
    1950,
  )
  const yours = played(run)
  // 1. Founding years, as the years' screen draws them, against the marker (`historyRecord`).
  const rec = historyRecord(1950).founding!
  for (const y of yours.founding?.outcome.years ?? []) {
    if (y.year < 1952 || y.year > 1990) continue
    const r = rec.years.find((x) => x.year === y.year)
    if (r === undefined) continue
    c.years += 1
    let old = false
    let now = false
    for (const m of y.members.filter((x) => x.member)) {
      const h = r.members.find((x) => x.id === m.id)
      if (h === undefined) continue
      const differs = Math.round(m.unemployment) !== Math.round(h.unemployment) || Math.round(m.inflation) !== Math.round(h.inflation)
      if (differs) old = true
      if (differs || Math.abs(Math.round((m.income / h.income - 1) * 100)) >= 1) now = true
    }
    if (old) c.apartOld += 1
    if (now) c.apartNew += 1
  }
  // 2, 4, 5. Each decision, on the run as decided so far.
  views.forEach((view, index) => {
    const before: EuropeRun = { ...run, decisions: run.decisions.slice(0, index) }
    const decision = run.decisions[index]!
    const sofar: EuropeRun = { ...run, decisions: run.decisions.slice(0, index + 1) }
    const nothing = scoreOfRun({ ...before, decisions: [...before.decisions, { stop: view.stop.id, cards: ['nothing'] }] })
    const fork = crisisFork(view, before)
    if (view.stop.year >= 2003) {
      for (const card of cardsOn(view).filter((k) => cardAvailable(k, view.standing, view.founding, view.state) && k.kind !== 'nothing')) {
        c.late += 1
        const alone: EuropeDecision = { stop: view.stop.id, cards: [card.id] }
        const oldScore = scoreOfRun({ ...before, decisions: [...before.decisions, alone] }) - nothing
        if (Math.abs(oldScore) < 1) c.lateOld += 1
        const o = outlookAgainstNothing(view, before, [], card.id)
        if (o === null || (Math.abs(o.score) < 1 && Math.round(o.slump ?? 0) === 0)) c.lateNew += 1
      }
    }
    const now = played(sofar)
    for (const entry of ledgerOf(sofar, view.stop.id)) {
      if (entry.kind === 'declined') continue
      const arm = played(entry.arm)
      const score = scoreOfRun(entry.arm) - scoreOfRun(sofar)
      const gap = strongestGap(now, arm, entry.card.effective ?? view.stop.effective ?? view.stop.year, FUTURE_LAST, seed)
      // Old preview: the fork's "alone against nothing" at a crisis, else the key's (card alone, vote played).
      const forkRow = fork?.options.find((o) => o.id === entry.card.id)
      const oldPreview = forkRow !== undefined ? -forkRow.score : nothing - scoreOfRun({ ...before, decisions: [...before.decisions, { stop: view.stop.id, cards: [entry.card.id] }] })
      const o = outlookAgainstNothing(view, before, decision.cards, entry.card.id)
      if (gap !== null && Math.abs(oldPreview) >= 1) {
        c.pairs += 1
        if (Math.sign(oldPreview) === (gap.good ? 1 : -1)) c.agreeOld += 1
      }
      if (o !== null && Math.abs(o.score) >= 1 && Math.abs(score) >= 1) {
        c.pairsNew += 1
        if (Math.sign(o.score) === Math.sign(score)) c.agreeNew += 1
      }
      const adverse = strongestGap(now, arm, entry.card.effective ?? view.stop.effective ?? view.stop.year, 2024, null, false)
      if (adverse !== null && adverse.strength >= RISK_STRENGTH) {
        c.adverse += 1
        if (o?.risk != null) c.warned += 1
      }
    }
  })
  // 3. The final screen.
  c.runs += 1
  const total = scoreOfRun(historyRun(seed, 1950)) - scoreOfRun(run)
  const listed = countedChoices(run)
  if (listed.some((w) => Math.abs(w.points) > Math.abs(total) + 1)) c.outweighOld += 1
  const all = countedChoices(run, 99)
  const worst = [...all].sort((a, b) => a.points - b.points)[0]
  if (worst === undefined || worst.points >= 0 || listed.some((w) => w.key === worst.key)) c.worstOld += 1
  const dep = departuresFromHistory(run)
  c.sumGap = Math.max(c.sumGap, Math.abs(dep.items.reduce((a, b) => a + b.points, 0) - total))
  c.worstNew += 1
}
const pct = (a: number, b: number): string => `${a}/${b} (${b === 0 ? 0 : Math.round((100 * a) / b)} %)`
console.log(`Build Europe, tester round 6, ${N} seeds from 1950, ${ROAD}'s road`)
console.log(`1. founding years apart from the marker: old ${pct(c.apartOld, c.years)}, new ${pct(c.apartNew, c.years)}`)
console.log(`2. preview and result agree in sign: old ${pct(c.agreeOld, c.pairs)} (preview card alone vs the line's gap); new ${pct(c.agreeNew, c.pairsNew)} (outlook vs the line's score)`)
console.log(`3. final screen: a listed choice outweighs the total, old ${pct(c.outweighOld, c.runs)}; worst choice named, old ${pct(c.worstOld, c.runs)}, new ${pct(c.worstNew, c.runs)}; parts minus total, new, at most ${c.sumGap.toFixed(6)}`)
console.log(`4. keys from 2003 saying no change: old ${pct(c.lateOld, c.late)}, new ${pct(c.lateNew, c.late)}`)
console.log(`5. choices with a gap against them past twice its bar, warned on the key: old 0/${c.adverse}, new ${pct(c.warned, c.adverse)}`)
