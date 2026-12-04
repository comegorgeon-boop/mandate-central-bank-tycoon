/**
 * Does every event fire everywhere it claims it can?
 *
 *     npx tsx src/simulation/dev/eventCells.ts
 *
 * An event declares its institutions and its difficulty range. Firing
 * somewhere is not enough: an event that claims the ECB and only ever fires at
 * the Fed is a closed gate in half its catalogue entry. This plays every
 * fictional bucket under every soak chair and lists each (event, institution,
 * difficulty) cell the catalogue promises and the sample never produced.
 */
import { EVENT_CATALOG } from '../events/catalog.ts'
import { meetsDifficulty } from '../config/difficulty.ts'
import { soak } from '../../soak/soak.ts'

const fired = new Set<string>()
for (const institution of ['fed', 'ecb'] as const) {
  for (const difficulty of ['easy', 'medium', 'hard'] as const) {
    const tally = soak({ buckets: [{ institution, difficulty, scenario: null }], seeds: 25, auditEveryMeeting: false, seedPrefix: 'cells' })
    for (const id of tally.events.keys()) fired.add(`${id}|${institution}|${difficulty}`)
  }
}
const missing: string[] = []
for (const event of EVENT_CATALOG) {
  for (const institution of event.institutions) {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      if (!meetsDifficulty(difficulty, event.minDifficulty)) continue
      if (event.maxDifficulty !== undefined && !meetsDifficulty(event.maxDifficulty, difficulty)) continue
      if (!fired.has(`${event.id}|${institution}|${difficulty}`)) missing.push(`${event.id} @ ${institution}/${difficulty}`)
    }
  }
}
console.log(missing.length === 0 ? 'every promised cell fired' : `never fired in a promised cell (${missing.length}):\n  ${missing.join('\n  ')}`)
