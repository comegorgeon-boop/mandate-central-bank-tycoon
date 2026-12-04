import { EVENT_CATALOG } from '../simulation/events/catalog.ts'
import { DOCTRINES } from '../simulation/doctrines/doctrines.ts'
import { ACHIEVEMENTS } from '../features/records/achievements.ts'
import type { SoakTally } from './soak.ts'

export const CATALOG_IDS = {
  events: EVENT_CATALOG.map((e) => e.id),
  speakers: DOCTRINES.map((d) => d.id as string),
  achievements: ACHIEVEMENTS.map((a) => a.id as string),
}

function never(seen: Map<string, number>, ids: readonly string[]): string[] {
  return ids.filter((id) => !seen.has(id))
}

function counts(map: Map<string, number>): string {
  return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')
}

export function report(tally: SoakTally, ids: typeof CATALOG_IDS): string {
  const lines: string[] = []
  lines.push(`events never fired: ${never(tally.events, ids.events).join(', ') || 'none'}`)
  lines.push(`advisers never called: ${never(tally.speakers, ids.speakers).join(', ') || 'none'}`)
  lines.push(`achievements never earned: ${never(tally.achievements, ids.achievements).join(', ') || 'none'}`)
  lines.push(`endings: ${counts(tally.endings)}`)
  lines.push(`endings by bucket:\n  ${[...tally.endingsByBucket.entries()].sort().map(([k, v]) => `${k} ${v}`).join('\n  ')}`)
  lines.push(`bulletins: ${counts(tally.bulletins)}`)
  lines.push(`cheers: ${counts(tally.cheers)}`)
  lines.push(`advisers: ${counts(tally.speakers)}`)
  lines.push(`events: ${counts(tally.events)}`)
  lines.push(`crashes: ${tally.crashes.length}`)
  for (const c of tally.crashes.slice(0, 10)) lines.push(`  ${c.where}: ${c.message}`)
  const kinds = new Map<string, { n: number; sample: string }>()
  for (const d of tally.defects) {
    const key = `${d.where.split(' ').slice(-1)[0]} ${d.path.replace(/\[\d+\]/g, '[]')} = ${d.value.slice(0, 50)}`
    const entry = kinds.get(key)
    if (entry) entry.n += 1
    else kinds.set(key, { n: 1, sample: `${d.where} :: ${d.value}` })
  }
  lines.push(`defects: ${tally.defects.length} (${kinds.size} distinct)`)
  for (const [key, v] of [...kinds.entries()].slice(0, 40)) lines.push(`  ${v.n}× ${key}\n      e.g. ${v.sample}`)
  return lines.join('\n')
}
