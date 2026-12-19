/**
 * Tester round 10 (QUESTIONS #74): odds shown against what happens.
 * `npx tsx src/simulation/dev/europeOdds.ts [seeds]`.
 *
 * On random roads from 1950, at every stop, every package of two cards: what
 * each card's key reads (the package's odds, or ">95 %" for a law that stands
 * if only the treaty falls), and whether the card then stood. Also: packages
 * whose governments the preview read as signing and the vote did not.
 */
import { cardAvailable, cardsOn, nextStop, previewOf, playBy, voteAt, type EuropeRun, type StopView } from '../euro/europe.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process
const seeds = Number(process.argv[2] ?? 8)
let rng = 1
const rand = (): number => {
  rng = (rng * 1103515245 + 12345) % 2147483648
  return rng / 2147483648
}

function lawShown(view: StopView, ids: readonly string[], id: string): boolean {
  const together = previewOf(view, ids)
  const card = cardsOn(view).find((c) => c.id === id)!
  return together.treaty && ids.length > 1 && together.odds.every((o) => o.government) && !previewOf(view, [id]).treaty && card.social === undefined && card.optOuts === undefined && (card.raise !== undefined || card.found !== undefined)
}

let keys = 0
let sureFailed = 0
let govMismatch = 0
let sureBoth = 0
let packFail = 0
const examples: string[] = []
for (let s = 0; s < seeds; s += 1) {
  const seed = `odds-${s}`
  const run: EuropeRun = playBy(
    seed,
    (view) => {
      const cards = cardsOn(view).filter((c) => c.kind !== 'nothing' && cardAvailable(c, view.standing, view.founding, view.state))
      const pick = cards.filter(() => rand() < 0.35).map((c) => c.id)
      return { stop: view.stop.id, cards: pick.length === 0 ? ['nothing'] : pick.slice(0, 1), onRefusal: 'abandon' }
    },
    1950,
  )
  for (let i = 0; i < run.decisions.length; i += 1) {
    const before: EuropeRun = { ...run, decisions: run.decisions.slice(0, i) }
    const view = nextStop(before)
    if (view === null) break
    const cards = cardsOn(view).filter((c) => c.kind !== 'nothing' && c.kind !== 'union' && c.group === undefined && cardAvailable(c, view.standing, view.founding, view.state))
    for (let a = 0; a < cards.length; a += 1)
      for (let b = a + 1; b < cards.length; b += 1) {
        const ids = [cards[a]!.id, cards[b]!.id]
        const pv = previewOf(view, ids)
        if (pv.odds.length === 0 || pv.gate !== null) continue
        const shown = ids.map((id) => (lawShown(view, ids, id) ? 1 : pv.passes))
        const after: EuropeRun = { ...before, decisions: [...before.decisions, { stop: view.stop.id, cards: ids, onRefusal: 'abandon' }] }
        const vote = voteAt(after, view.stop.id)
        if (vote === null) continue
        const { step } = vote
        keys += 2
        const stood = ids.map((id) => step.passed || (step.laws ?? []).includes(id))
        ids.forEach((id, k) => {
          if (shown[k]! >= 0.95 && !stood[k]) {
            sureFailed += 1
            if (examples.length < 12) examples.push(`${seed} ${view.stop.year} ${id} in [${ids.join('+')}] pkg ${(pv.passes * 100).toFixed(0)}% votes ${step.result.votes.filter((v) => !v.government).map((v) => v.polity).join(',')}`)
          }
        })
        if (shown.every((x) => x >= 0.95)) {
          sureBoth += 1
          if (pv.passes < 0.95) packFail += 1
        }
        const pvGov = new Map(pv.odds.map((o) => [o.polity, o.government]))
        if (step.result.votes.some((v) => pvGov.get(v.polity) === true && !v.government)) govMismatch += 1
      }
  }
}
console.log({ keys, sureFailed, sureBoth, sureBothPackageUnder95: packFail, govMismatch })
for (const e of examples) console.log(e)
