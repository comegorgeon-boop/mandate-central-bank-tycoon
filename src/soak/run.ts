/**
 * The long soak, by hand:  npx tsx src/soak/run.ts [seedsPerCell] [--light]
 *
 * Every bucket (6 fictional + every scenario) × every policy × N seeds, played
 * to the end. Prints what never fired, every defect and every crash.
 */
import { CATALOG_IDS, report } from './report.ts'
import { soak } from './soak.ts'

// The app's tsconfig has no node types (see dev/gateProbe.ts); reach it untyped.
const proc = (globalThis as unknown as { process: { argv: string[]; exitCode?: number } }).process
const args: string[] = proc.argv.slice(2)
const seeds = Number(args.find((a) => /^\d+$/.test(a)) ?? 4)
const started = Date.now()
const tally = soak({ seeds, auditEveryMeeting: !args.includes('--light'), seedPrefix: args.includes('--alt') ? 'alt' : 'soak' })
console.log(report(tally, CATALOG_IDS))
console.log(`\n${tally.mandates} mandates, ${tally.meetings} meetings, ${((Date.now() - started) / 1000).toFixed(1)} s`)
if (tally.crashes.length || tally.defects.length) proc.exitCode = 1
