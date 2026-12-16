/**
 * One historical scenario, meeting by meeting, on the rate that prevailed
 * (QUESTIONS #68): the model's headline, core, growth, unemployment, gap and
 * ten-year beside the calendar's record, with the shocks that drive them.
 * For locating where a scenario's economy leaves its history.
 *
 * Run with: npx tsx src/simulation/dev/scenarioTrace.ts [scenario=euro_crisis_2010] [seed=TRACE-0]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting } from '../replay/replayRun.ts'
import { getScenario } from '../scenarios/scenarios.ts'
import { getSeries } from '../observation/series.ts'
import type { ScenarioId } from '../types/scenario.ts'

const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2)
const id = (argv[0] ?? 'euro_crisis_2010') as ScenarioId
const seed = argv[1] ?? 'TRACE-0'
const scenario = getScenario(id)
const config = createRunConfig({ institution: scenario.institution, difficulty: scenario.rules, seed, simulationVersion: SIMULATION_VERSION, scenario: id })
let session = startRun(config)
const long = getSeries('long_rate')!
const f = (x: number | undefined, w = 6, d = 2) => (x === undefined || !Number.isFinite(x) ? '-' : x.toFixed(d)).padStart(w)
console.log(`${id} seed ${seed}`)
console.log(' m  date         rate  head (rec) core   grow  gap     u (rec)   uN   10y  supply  import demand conf  events')
for (let m = 0; m < config.meetingCount; m += 1) {
  const state = session.state
  const l = state.latent
  const cal = scenario.calendar[m]
  const events = state.eventLog.filter((e) => e.meetingIndex === m - 1).map((e) => e.eventId).join(" ")
  console.log(
    `${String(m).padStart(2)}  ${(cal?.date ?? '').padEnd(10)} ${f(l.policyRate)} ${f(l.inflationHeadline)} ${f(cal?.actualInflation, 5)} ${f(l.inflationCore)} ${f(l.realGrowth)} ${f(l.outputGap)} ${f(l.unemployment)} ${f(cal?.actualUnemployment, 5, 1)} ${f(l.naturalUnemployment, 5, 1)} ${f(long.read(l))} ${f(l.supplyShock)} ${f(l.importPriceInflation)} ${f(l.demandShock)} ${f(l.confidenceShock)}  ${events}`,
  )
  const next = scenario.calendar[m + 1]?.benchmarkRate ?? l.policyRate
  const bp = Math.round((next - state.stance.targetRate) * 100)
  const r = submitMeeting(session, { actions: bp === 0 ? [] : [{ instrument: 'policy_rate', magnitude: bp }], communication: null })
  if (!r.ok) break
  session = r.session
  if (session.outcome.status !== 'active') {
    console.log(`ended: ${session.outcome.triggered ?? session.outcome.status}`)
    break
  }
}
