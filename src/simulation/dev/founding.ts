/** Prints the founding model on the union that was built: `npx tsx src/simulation/dev/founding.ts`. */
import { FOUNDING_MEMBERS, averageGrowth, foundingVerdict, memberAt, runFounding } from '../euro/founding.ts'

const o = runFounding()
console.log('growth per head   1950-73  1974-92   (record: DE 5.0/2.1 FR 4.0/1.9 IT 5.0/2.4 UK 2.4/1.8 ES 5.8/1.9 GR 6.2/1.3)')
for (const m of FOUNDING_MEMBERS) console.log(m.id.padEnd(5), averageGrowth(o, m.id, 1950, 1973).toFixed(1).padStart(8), averageGrowth(o, m.id, 1974, 1992).toFixed(1).padStart(8))
for (const year of [1960, 1974, 1975, 1980, 1985, 1990, 1993, 1998]) {
  console.log(year, FOUNDING_MEMBERS.map((m) => { const r = memberAt(o, m.id, year)!; return `${m.id} π${r.inflation.toFixed(0)} u${r.unemployment.toFixed(0)}${r.attacked ? '!' : ''}` }).join('  '))
}
console.log('inflation record: 1974 DE7 FR14 IT19 UK16 ES16 GR27; 1980 DE5 FR14 IT21 UK18 ES16 GR25; 1990 DE3 FR3 IT6 UK8 ES7 GR20')
console.log('unemployment record: 1960 DE1 FR2 IT5 UK2; 1985 DE7 FR10 IT10 UK11 ES21; 1993 DE8 FR11 IT10 UK10 ES22')
console.log(`lost ${o.outputLost.toFixed(1)} jobless ${o.excessUnemployment.toFixed(1)} inflation ${o.inflationCost.toFixed(1)} trade ${o.tradeGain.toFixed(1)} attacks ${o.attacks} verdict ${foundingVerdict(o).toFixed(1)}`)
console.log('income 1990:', FOUNDING_MEMBERS.map((m) => `${m.id} ${memberAt(o, m.id, 1990)!.income.toFixed(2)}`).join(' '), '(record DE .78 FR .78 IT .72 UK .72 ES .52 GR .42)')

import { HISTORICAL_FOUNDING, NO_UNION, type FoundingChoices } from '../euro/founding.ts'
const H = HISTORICAL_FOUNDING
const roads: Record<string, FoundingChoices> = {
  history: H,
  nothing: { timeline: [], joins: {} },
  ftaOnly: { timeline: [{ year: 1960, policy: { ...NO_UNION, trade: 2 } }], joins: H.joins },
  customsFloat: { timeline: [{ year: 1952, policy: { ...NO_UNION, trade: 1 } }, { year: 1958, policy: { ...NO_UNION, trade: 3, cap: 2 } }], joins: H.joins },
  capAids: { timeline: H.timeline.map((s) => ({ ...s, policy: { ...s.policy, cap: s.policy.cap === 2 ? 1 : s.policy.cap } as typeof s.policy })), joins: H.joins, outOfBand: H.outOfBand },
  werner1972: { timeline: [...H.timeline.filter((s) => s.year < 1972), { year: 1972, policy: { trade: 3, cap: 2, money: 'single', capitalFree: false, cohesion: 0 } }, { year: 1990, policy: { trade: 3, cap: 2, money: 'single', capitalFree: true, cohesion: 2 } }, { year: 1993, policy: { trade: 4, cap: 2, money: 'single', capitalFree: true, cohesion: 2 } }], joins: H.joins },
  werner1972independent: { timeline: [...H.timeline.filter((s) => s.year < 1972), { year: 1972, policy: { trade: 3, cap: 2, money: 'single', capitalFree: false, cohesion: 0, independent: true } }, { year: 1990, policy: { trade: 3, cap: 2, money: 'single', capitalFree: true, cohesion: 2, independent: true } }, { year: 1993, policy: { trade: 4, cap: 2, money: 'single', capitalFree: true, cohesion: 2, independent: true } }], joins: H.joins },
  emsAll: { ...H, outOfBand: {} },
  everyone1958: { ...H, joins: { ...H.joins, uk: 1958, es: 1958, gr: 1958 } },
  ukIn1958: { ...H, joins: { ...H.joins, uk: 1958 } },
  singleMarketEarly: { ...H, timeline: [...H.timeline.filter((s) => s.year < 1979), { year: 1979, policy: { trade: 4, cap: 2, money: 'anchored', capitalFree: true, cohesion: 1 } }] },
}
for (const [name, c] of Object.entries(roads)) {
  const r = runFounding(c)
  console.log(name.padEnd(18), foundingVerdict(r).toFixed(1).padStart(7), `lost ${r.outputLost.toFixed(0)} jobless ${r.excessUnemployment.toFixed(0)} infl ${r.inflationCost.toFixed(0)} trade ${r.tradeGain.toFixed(0)} attacks ${r.attacks}`)
}
