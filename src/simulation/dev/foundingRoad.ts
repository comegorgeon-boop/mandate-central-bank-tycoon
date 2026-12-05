/** History's founding road on 40 seeds: `npx tsx src/simulation/dev/foundingRoad.ts`. */
import { HISTORY_FOUNDING_PROPOSALS, playFounding } from '../euro/foundingRoad.ts'
import { oddsFor } from '../euro/support.ts'
void oddsFor
const N = 40
const passed = new Map<string, number>()
const supports: Record<string, number[]> = {}
let verdict = 0
for (let i = 0; i < N; i++) {
  const r = playFounding(HISTORY_FOUNDING_PROPOSALS, `s${i}`)
  verdict += r.verdict
  for (const s of r.steps) {
    const key = `${s.year}${s.attempt ? "'" : ''} ${Object.keys(HISTORY_FOUNDING_PROPOSALS[s.index]!.move).join('+')}`
    passed.set(key, (passed.get(key) ?? 0) + (s.passed ? 1 : 0))
    if (i === 0) console.log(key, s.result.treaty ? 'treaty' : 'council', s.result.votes.map((v) => `${v.polity}:${v.method[0]}${(v.odds * 100).toFixed(0)}`).join(' '))
  }
  for (const [id, v] of Object.entries(r.final.support)) (supports[id] ??= []).push(v!)
}
console.log('passed of 40:', [...passed].map(([k, v]) => `${k} ${v}`).join(' | '))
console.log('support end 1990:', Object.entries(supports).map(([id, v]) => `${id} ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(0)}`).join(' '))
console.log('founding verdict', (verdict / N).toFixed(1))
