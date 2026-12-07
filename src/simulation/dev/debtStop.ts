/**
 * The 2010 stop on the playtester's road (political union 1950, one money 1970),
 * every card on the table, offered or not: each one's gap against history (QUESTIONS #55).
 *   npx tsx src/simulation/dev/debtStop.ts [seeds=12]
 */
import { cardsOn, historyDecision, historyRun, playBy, playEurope, scoreOfRun, nextStop, type EuropeRun } from '../euro/europe.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process

const overrides: Record<string, string[]> = { schuman: ['coal', 'union'], werner: ['currency-now'] }
const seeds = Array.from({ length: Number(process.argv[2] ?? 12) }, (_, i) => `s${i}`)
for (const seed of seeds) {
  const pre = playBy(seed, (v) => (v.stop.year >= 2010 ? { stop: v.stop.id, cards: ['__stop'] } : overrides[v.stop.id] ? { stop: v.stop.id, cards: overrides[v.stop.id]! } : historyDecision(v.stop, v.facts)), 1950)
  const base: EuropeRun = { ...pre, decisions: pre.decisions.filter((d) => !d.cards.includes('__stop')) }
  const view = nextStop(base)
  const hist = scoreOfRun(historyRun(seed, 1950))
  const parts: string[] = []
  if (view?.stop.id === 'debt') {
    for (const card of cardsOn(view)) {
      const decisions = [...base.decisions, { stop: 'debt', cards: [card.id] }]
      const rest = playBy(seed, (v) => decisions.find((x) => x.stop === v.stop.id) ?? historyDecision(v.stop, v.facts), 1950)
      parts.push(`${card.id}:${(hist - scoreOfRun(rest)).toFixed(0)}`)
    }
  }
  const r = playEurope(base)
  console.log(seed, 'pol', view?.facts.political, 'euro', view?.facts.euro, 'inEuro', view?.facts.inEuro.join(','), 'broken', r.outcome.broken, 'left', r.final.left.join(','), 'members', view?.facts.members.join(','), '|', parts.join(' '))
}
