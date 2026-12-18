/**
 * What the founding decades hand to 1999 (QUESTIONS #71):
 * `npx tsx src/simulation/dev/handover.ts [seeds]`. For history's road, easy's
 * adviser and a customs union from 1950, the mean departure each member
 * carries into 1999 (structural unemployment, inflation, lost competitiveness,
 * credibility, output gap) and its jobless rate in 1999 and 2003 against the
 * record's model.
 */
import { adviserDecision, historyRecord, historyRun, playBy, playEurope, type EuropeDecision, type StopView } from '../euro/europe.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process
const N = Number(process.argv[2] ?? 20)
const seeds = Array.from({ length: N }, (_, i) => `p${i}`)
const customs = (v: StopView): EuropeDecision => ({ stop: v.stop.id, cards: v.stop.id === 'schuman' ? ['coal'] : v.stop.id === 'rome' ? ['common-market'] : ['nothing'] })
const roads: Array<[string, (s: string) => ReturnType<typeof historyRun>]> = [
  ['history', (s) => historyRun(s, 1950)],
  ['adviser', (s) => playBy(s, adviserDecision, 1950)],
  ['customs union', (s) => playBy(s, customs, 1950)],
]
const record = historyRecord(1950).outcome
const ids = ['de', 'fr', 'it', 'es', 'nl', 'gr', 'rest'] as const
const at = (o: typeof record, year: number, id: string): number => o.years.find((y) => y.year === year)!.members.find((m) => m.id === id)!.unemployment
for (const [name, road] of roads) {
  const sum: Record<string, number[]> = {}
  for (const seed of seeds) {
    const played = playEurope(road(seed))
    const inh = played.choices.inherited ?? {}
    for (const id of ids) {
      const d = inh[id]
      const row = (sum[id] ??= [0, 0, 0, 0, 0, 0, 0])
      if (d !== undefined) {
        row[0]! += d.natural
        row[1]! += d.inflation
        row[2]! += d.competitiveness
        row[3]! += d.credibility
        row[4]! += d.gap
      }
      row[5]! += at(played.outcome, 1999, id)
      row[6]! += at(played.outcome, 2003, id)
    }
  }
  console.log(`\n${name}: mean departure into 1999 (natural, inflation, price gap, credibility, gap) | jobless 1999, 2003 (record's model)`)
  for (const id of ids) {
    const r = sum[id]!.map((v) => v / N)
    console.log(`${id.padEnd(5)} ${r.slice(0, 5).map((v) => v.toFixed(2).padStart(7)).join('')} | ${r[5]!.toFixed(1)} ${r[6]!.toFixed(1)} (${at(record, 1999, id).toFixed(1)} ${at(record, 2003, id).toFixed(1)})`)
  }
}
