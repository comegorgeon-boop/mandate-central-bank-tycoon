/**
 * One state, three roads (QUESTIONS #77): the cockpit's expected path, the
 * true engine with its ambient draws but no new event, and the real run
 * holding. Prints the levers of core at 4, 8, 12, 16 meetings so the road
 * that runs away from the others names its cause.
 *
 * Run with: npx tsx src/simulation/dev/forecastProbe.ts ecb medium WLXK-4482 22
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { advanceExpectedState, advanceTrueState } from '../engine/advanceTrueState.ts'
import { applyPolicyPackage } from '../engine/applyPolicyPackage.ts'
import { ratePackage } from '../../features/meeting/cockpit/readings.ts'
import { taylorMove } from './forecastTrace.ts'
import { drawnDrift } from '../policy/drawnDrift.ts'
import type { Difficulty, Institution } from '../types/core.ts'
import type { SimulationState } from '../types/state.ts'

const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2)
const [institution, difficulty, seed] = [argv[0] as Institution, argv[1] as Difficulty, argv[2]!]
const at = Number(argv[3] ?? 22)
const HOLD = { actions: [], communication: null }
let session: RunSession = startRun(createRunConfig({ institution, difficulty, seed, simulationVersion: SIMULATION_VERSION }))
for (let m = 0; m < at; m += 1) {
  const r = submitMeeting(session, ratePackage(taylorMove(session)))
  if (!r.ok) throw new Error('rejected')
  session = r.session
}
const KEYS = ['inflationCore', 'inflationHeadline', 'expectedInflationShort', 'expectedInflationLong', 'anchoring', 'outputGap', 'unemployment', 'naturalUnemployment', 'supplyShock', 'demandShock', 'confidenceShock', 'financialShock', 'creditSpread', 'termPremium', 'bankingStress', 'neutralRealRate', 'fiscalImpulse', 'wageGrowth', 'importPriceInflation', 'exchangeRate', 'credibility', 'marketExpectedRate'] as const
function road(step: (s: SimulationState) => SimulationState): SimulationState[] {
  const out: SimulationState[] = []
  let s = session.state
  for (let h = 1; h <= 16; h += 1) {
    const a = applyPolicyPackage(s, HOLD)
    if (!a.ok) break
    s = step(a.state)
    out.push(s)
  }
  return out
}
const expected = road(advanceExpectedState)
const quiet = road(advanceTrueState)
const real: SimulationState[] = []
let held = session
for (let h = 1; h <= 16 && held.outcome.status === 'active'; h += 1) {
  const r = submitMeeting(held, HOLD)
  if (!r.ok) break
  held = r.session
  real.push(held.state)
}
console.log(`meeting ${at}, rate ${session.state.latent.policyRate}`)
console.log(['var', 'now', ...[4, 8, 12, 16].flatMap((h) => [`E${h}`, `Q${h}`, `R${h}`])].join('\t'))
for (const k of KEYS) {
  const row = [k.slice(0, 14), session.state.latent[k].toFixed(2)]
  for (const h of [4, 8, 12, 16]) row.push(...[expected, quiet, real].map((r) => r[h - 1]?.latent[k].toFixed(2) ?? '-'))
  console.log(row.join('\t'))
}
console.log('events in the real road:', held.state.eventLog.filter((e) => e.meetingIndex >= at).map((e) => `${e.meetingIndex}:${e.eventId}`).join(' '))
const own = drawnDrift(session.state, 16)
console.log('drawn drift core', [4, 8, 12, 16].map((h) => `${h}: ${own?.core[h]?.toFixed(2)} ±${own?.coreBand[h]?.toFixed(2)}`).join('  '), ' jobs', [4, 8, 16].map((h) => `${h}: ${own?.jobs[h]?.toFixed(2)} ±${own?.jobsBand[h]?.toFixed(2)}`).join('  '))
