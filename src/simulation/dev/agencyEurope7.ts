/**
 * Tester round 7's complaints, measured (QUESTIONS #67):
 * `npx tsx src/simulation/dev/agencyEurope7.ts [seeds] [random|history|adviser|noeuro|core|britain]`.
 *
 * 1. Crisis forks whose answers all print the same figure (the bars' label,
 *    rounded as shown), and forks drawn at all.
 * 2. Keys whose medium line names a verdict ("better", "worse"); and the
 *    key's sign against the final screen's row for the package decided, where
 *    both speak (the #64 key: the card alone against nothing, nothing after;
 *    #67: the package against history's choice, history after).
 * 3. Lines after the vote, and on the years' screens, whose word disagrees
 *    with the final screen's sign for the same stop.
 * 4. Lines that contradict the road built: words of a euro on a road without
 *    one, a breakup or "the euro holds" said where there is none, a country
 *    "joining this year" on the table that offers to keep it waiting, a title
 *    that asks about a currency the road never made.
 * 5. Easy's adviser: stops where its package reads worse than history's choice.
 *
 * The "before" of QUESTIONS #67 was taken with the code before #67 (consequences.ts and
 * europe.ts at 7c21bda/b1afcc2) on the same runs; this harness keeps the new rule only.
 */
import {
  adviserDecision,
  cardAvailable,
  cardsOf,
  cardsOn,
  historyDecision,
  momentOf,
  playBy,
  titleOf,
  toggleCard,
  type EuropeDecision,
  type EuropeRun,
  type StopView,
} from '../euro/europe.ts'
import {
  choiceLine,
  crisisFork,
  departuresFromHistory,
  forkFigure,
  historyTieBacks,
  historyWord,
  keyLine,
  namesVerdict,
  outlookOf,
  packageOutlook,
  segmentsOf,
  wordsOn,
} from '../euro/consequences.ts'
import { createPrng } from '../rng/prng.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process
const N = Number(process.argv[2] ?? 12)
const ROAD = process.argv[3] ?? 'random'
const seeds = Array.from({ length: N }, (_, i) => `ag${i}`)

/** Odd roads the testers built: no euro (refused three times), a smaller core, Britain in from 1957. */
const FIXED: Record<string, Record<string, readonly string[]>> = {
  noeuro: { maastricht: ['cohesion'], ems: ['bands'], pact: ['mobility'] },
  core: { entry: ['core'] },
  britain: { rome: ['common-market', 'with-britain'] },
}

const c = {
  forks: 0, forkSame: 0,
  keys: 0, verdictNew: 0,
  keyPairsNew: 0, keyAgreeNew: 0,
  linePairsNew: 0, lineAgreeNew: 0,
  tiePairsNew: 0, tieAgreeNew: 0,
  textsNew: 0, badNew: 0,
  adviser: 0, adviserWorse: 0,
}
const examples: string[] = []

/** Cards that propose a single currency: their words may name one. */
const OFFERS_EURO = new Set(['euro', 'euro-now', 'euro-late', 'currency-now', 'currency-bank', 'give-up'])
const EURO_WORDS = /\b(euro|eurobonds?|ECB)\b|single currency|stability pact|whatever it takes|central bank stands behind/i

function contradicts(view: StopView, text: string, cardId: string | null = null): boolean {
  const euro = view.facts.euro || view.facts.money === 'single'
  // A card named in quotes is a card turned down or chosen, not a claim about the road.
  const claim = text.replace(/“[^”]*”/g, '')
  if (!euro && !(cardId !== null && OFFERS_EURO.has(cardId)) && EURO_WORDS.test(claim)) return true
  return false
}

for (const seed of seeds) {
  const views: StopView[] = []
  const run: EuropeRun = playBy(
    seed,
    (view) => {
      views.push(view)
      const fixed = FIXED[ROAD]?.[view.stop.id]
      if (fixed !== undefined) return { stop: view.stop.id, cards: fixed, onRefusal: 'abandon' }
      if (ROAD === 'history' || FIXED[ROAD] !== undefined) return historyDecision(view.stop, view.facts)
      if (ROAD === 'adviser') return adviserDecision(view)
      const rng = createPrng(`pick:${seed}:${view.stop.id}`)
      const options = cardsOn(view).filter((card) => cardAvailable(card, view.standing, view.founding, view.state) && card.kind !== 'union' && card.kind !== 'nothing')
      let cards: string[] = []
      const n = rng.nextInt(3) + (rng.next() < 0.15 ? 0 : 1)
      for (let i = 0; i < n && options.length > 0; i += 1) cards = toggleCard(view.stop, cards, options[rng.nextInt(options.length)]!.id)
      return { stop: view.stop.id, cards: cards.length === 0 ? ['nothing'] : cards, onRefusal: rng.next() < 0.5 ? 'optOut' : 'revote' } satisfies EuropeDecision
    },
    1950,
  )
  const final = departuresFromHistory(run)
  const rowSign = (index: number): number => {
    const row = final.items.find((it) => it.key === `${run.decisions[index]!.stop}|${index}`)
    return row === undefined || Math.abs(row.points) < 1 ? 0 : Math.sign(row.points)
  }
  views.forEach((view, index) => {
    const before: EuropeRun = { ...run, decisions: run.decisions.slice(0, index) }
    const decision = run.decisions[index]!
    const sofar: EuropeRun = { ...run, decisions: run.decisions.slice(0, index + 1) }
    // 1. Forks.
    const fn = crisisFork(view, before)
    if (fn !== null) {
      c.forks += 1
      if (new Set(fn.options.map((o) => forkFigure(fn.series, o.outcome))).size === 1) c.forkSame += 1
    }
    // 2. Keys on the table.
    const table = cardsOn(view).filter((k) => cardAvailable(k, view.standing, view.founding, view.state) && k.kind !== 'nothing')
    for (const card of table) {
      c.keys += 1
      if (namesVerdict(keyLine(outlookOf(view, before, [], card.id), 'medium'))) c.verdictNew += 1
    }
    // The key for the package decided, against the final's row for this stop.
    const sign = rowSign(index)
    const chosen = decision.cards.filter((id) => id !== 'nothing')
    if (sign !== 0) {
      const p = packageOutlook(view, before, chosen)
      if (Math.abs(p.score) >= 1) {
        c.keyPairsNew += 1
        if (Math.sign(p.score) === sign) c.keyAgreeNew += 1
      }
    }
    // 3. The line after the vote.
    if (sign !== 0) {
      const ln = choiceLine(sofar, index)
      if (ln !== null && ln.word !== 'same') {
        c.linePairsNew += 1
        if ((ln.word === 'better' ? 1 : -1) === sign) c.lineAgreeNew += 1
      }
    }
    // 4. Texts the stop shows: title, moment, keys; the effect screen's gains; its line.
    const texts: Array<{ text: string; card: string | null; old: boolean; now: boolean }> = []
    texts.push({ text: titleOf(view), card: null, old: false, now: true }, { text: momentOf(view), card: null, old: false, now: true })
    for (const card of table) texts.push({ text: `${card.label} ${card.brings} ${card.costs}`, card: card.id, old: false, now: true })
    const words = wordsOn(view, view.stop)
    for (const card of cardsOf(view.stop).filter((k) => decision.cards.includes(k.id) && k.kind !== 'nothing')) {
      texts.push({ text: words(card).brings, card: card.id, old: false, now: true })
    }
    const ln = choiceLine(sofar, index)
    if (ln !== null) texts.push({ text: `${ln.lead} ${ln.text}`, card: null, old: false, now: true })
    // A country said to join this year beside a key that keeps it waiting.
    const joins = /(?<!due to )join this year/.test(momentOf(view)) && table.some((k) => k.id === 'south-later')
    for (const t of texts) {
      const bad = contradicts(view, t.text, t.card)
      if (t.now) c.textsNew += 1
      if (t.now && (bad || (joins && t.card === 'south-later'))) {
        c.badNew += 1
        if (examples.length < 12) examples.push(`${seed} ${view.stop.year}: ${t.text.slice(0, 120)}`)
      }
    }
    // 5. Easy's adviser.
    const advice = adviserDecision(view).cards.filter((id) => id !== 'nothing')
    const ap = packageOutlook(view, before, advice)
    if (!ap.same) {
      c.adviser += 1
      if (historyWord(ap.score) === 'worse') {
        c.adviserWorse += 1
      }
    }
  })
  // 3b. The years' screens.
  for (const [i, segment] of segmentsOf(run).entries()) {
    const upto: EuropeRun = { ...run, decisions: run.decisions.slice(0, i + 1) }
    for (const l of historyTieBacks(upto, segment.from, segment.to)) {
      const s = rowSign(l.reading.index)
      if (s === 0 || l.word === 'same') continue
      c.tiePairsNew += 1
      if ((l.word === 'better' ? 1 : -1) === s) c.tieAgreeNew += 1
    }
  }
}
const pct = (a: number, b: number): string => `${a}/${b} (${b === 0 ? 0 : Math.round((100 * a) / b)} %)`
console.log(`Build Europe, tester round 7, ${N} seeds from 1950, ${ROAD}'s road`)
console.log(`1. forks whose answers all print one figure: ${pct(c.forkSame, c.forks)}`)
console.log(`2. keys whose medium line names the verdict: ${pct(c.verdictNew, c.keys)}`)
console.log(`   key for the package decided agrees with the final's row: ${pct(c.keyAgreeNew, c.keyPairsNew)}`)
console.log(`3. line after the vote agrees with the final's row: ${pct(c.lineAgreeNew, c.linePairsNew)}`)
console.log(`   years' lines agree with the final's row: ${pct(c.tieAgreeNew, c.tiePairsNew)}`)
console.log(`4. texts that contradict the road built: ${pct(c.badNew, c.textsNew)}`)
for (const e of examples) console.log(`   ${e}`)
console.log(`5. easy's adviser's package worse than history's choice: ${pct(c.adviserWorse, c.adviser)}`)
