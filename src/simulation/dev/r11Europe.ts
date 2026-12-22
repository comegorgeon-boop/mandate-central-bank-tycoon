/**
 * Tester round 11 (QUESTIONS #76): the texts that disagreed with their badges. `npx tsx src/simulation/dev/r11Europe.ts [seeds]`.
 * On seeds where history's own army passes on the run's votes, the army and NATO: their lead and text.
 */
import { historyDecision, nextStop, type EuropeDecision, type EuropeRun } from '../euro/europe.ts'
import { choiceLine, refusalLine } from '../euro/consequences.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process
const seeds = Number(process.argv[2] ?? 30)
const upTo = (seed: string, choose: (stop: string) => EuropeDecision | null, last: string): EuropeRun => {
  let run: EuropeRun = { seed, decisions: [], start: 1950 }
  for (;;) {
    const view = nextStop(run)
    if (view === null) break
    run = { ...run, decisions: [...run.decisions, choose(view.stop.id) ?? historyDecision(view.stop, view.facts)] }
    if (view.stop.id === last) break
  }
  return run
}
for (let s = 0; s < seeds; s += 1) {
  const seed = `r11-${s}`
  for (const pick of ['army', 'nato']) {
    const run = upTo(seed, (id) => (id === 'edc' ? { stop: 'edc', cards: [pick], onRefusal: 'abandon' } : null), 'edc')
    const line = choiceLine(run, run.decisions.length - 1)
    if (line === null) continue
    if (line.reading.fates.passHere.length === 0 && line.reading.fates.failHere.length === 0) continue
    console.log(seed, pick, '|', line.lead, '|', line.word, Math.round(line.reading.points), '|', line.text)
  }
  // 1992: the euro alone, history's opt-outs.
  const run = upTo(seed, (id) => (id === 'maastricht' ? { stop: 'maastricht', cards: ['euro', 'opt-outs', 'cohesion'], onRefusal: 'abandon' } : null), 'maastricht')
  const line = choiceLine(run, run.decisions.length - 1)
  const refusal = refusalLine(run, run.decisions.length - 1)
  if (line !== null && refusal !== null) console.log(seed, '1992 |', line.lead, '|', line.text, '|', refusal.text, Math.round(refusal.points))
}
