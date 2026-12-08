/**
 * The six roads of CAMPAGNE-EUROPE part 6, from 1950, and easy's adviser
 * against history from 1950 and from 1991 (QUESTIONS #50, #56):
 * `npx tsx src/simulation/dev/sixRoads.ts [seeds]`. Lower is better.
 *
 * The rules are those of `europe.test.ts` ("the six roads of part 6"), plus
 * the two the test does not play: the federation of 1954 is the adviser with
 * the army proposed, and "everyone at once" the adviser with Britain brought
 * in at Rome.
 */
import { adviserDecision, historyRun, playBy, playEurope, scoreOfRun, type EuropeDecision, type StopView } from '../euro/europe.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process
const N = Number(process.argv[2] ?? 40)
const seeds = Array.from({ length: N }, (_, i) => `p${i}`)
type Rule = (v: StopView) => EuropeDecision

const customsUnion: Rule = (v) => ({ stop: v.stop.id, cards: v.stop.id === 'schuman' ? ['coal'] : v.stop.id === 'rome' ? ['common-market'] : ['nothing'] })
const bareEuro: Rule = (v) => ({
  stop: v.stop.id,
  // The euro with the opt-outs history negotiated for London and Copenhagen (QUESTIONS #59): since
  // governments sign first, Britain's would refuse a currency it must share, and no opt-out can be
  // granted to a country that big after the vote. Opt-outs are not shock absorbers.
  cards: v.stop.id === 'maastricht' ? ['euro', 'opt-outs', 'opt-out-uk', 'opt-out-dk'] : v.stop.id === 'schuman' ? ['coal'] : v.stop.id === 'rome' ? ['common-market'] : v.stop.id === 'single-act' ? ['market'] : ['nothing'],
  onRefusal: 'optOut',
})
const federation: Rule = (v) => (v.stop.id === 'edc' ? { stop: 'edc', cards: ['army'], onRefusal: 'optOut' } : adviserDecision(v))
const everyone: Rule = (v) => {
  const d = adviserDecision(v)
  return v.stop.id === 'rome' ? { ...d, cards: [...d.cards.filter((c) => c !== 'nothing'), 'with-britain'] } : d
}

const roads: Array<[string, (seed: string) => ReturnType<typeof historyRun>]> = [
  ['1. history', (s) => historyRun(s, 1950)],
  ['2. mastermind (adviser)', (s) => playBy(s, adviserDecision, 1950)],
  ['3. federation 1954', (s) => playBy(s, federation, 1950)],
  ['4. customs union', (s) => playBy(s, customsUnion, 1950)],
  ['5. bare euro', (s) => playBy(s, bareEuro, 1950)],
  ['6. everyone at once', (s) => playBy(s, everyone, 1950)],
]

const historyScores = new Map<string, number>()
for (const [name, road] of roads) {
  let total = 0
  let broke = 0
  let worst = 0
  let euro = 0
  for (const seed of seeds) {
    const run = road(seed)
    const score = scoreOfRun(run)
    if (name.startsWith('1.')) historyScores.set(seed, score)
    total += score
    const played = playEurope(run)
    const o = played.outcome
    if (played.choices.timeline.some((t) => t.architecture.nationalCurrency === 0)) euro += 1
    if (o.broken || o.exits.length > 0) broke += 1
    const ys = o.years.filter((y) => y.year >= 2010 && y.year <= 2012)
    worst += ys.reduce((t, y) => t + Math.max(...y.members.filter((m) => m.joined || y.currency === 'national').map((m) => m.unemployment)), 0) / ys.length
  }
  console.log(`${name.padEnd(26)} ${(total / N).toFixed(1).padStart(7)}  broke ${broke}/${N}  euro ${euro}/${N}  worst unemployment 2010-12 ${(worst / N).toFixed(1)} %`)
}

for (const start of [1950, 1991] as const) {
  let wins = 0
  let mine = 0
  let past = 0
  for (const seed of seeds) {
    const a = scoreOfRun(playBy(seed, adviserDecision, start))
    const h = start === 1950 ? historyScores.get(seed)! : scoreOfRun(historyRun(seed, start))
    mine += a
    past += h
    if (a < h) wins += 1
  }
  console.log(`from ${start}: adviser ${(mine / N).toFixed(1)} against history ${(past / N).toFixed(1)}, beats it on ${wins}/${N}`)
}
