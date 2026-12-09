/**
 * What holds core inflation up (QUESTIONS #66).
 *
 * Tester round 7: "core 3.5 at meeting 1, 3.6 at meeting 32, while the rate
 * went 4.00 % → 8.50 % and back" (Fed medium 39EV-Z2EQ); "core 3.0–3.8 % for
 * ~45 meetings through +200, cuts, +450, output gap negative throughout,
 * belief in the target 63 % → 5 % while hiking" (ECB medium X42U-74DW);
 * "+275 bp in nine meetings, inflation 3.5 → 4.2" (ECB medium AFY5-KTNK).
 *
 * Plays one seed with a policy (hold, the staff's toolkit rule, or a tester-
 * like path) and prints, per meeting, the rate, core, energy, expectations,
 * the anchor and the four parts of the Phillips curve's target (expectations,
 * gap, unit labour cost, supply), then the two-year hold projection the
 * cockpit shows and its meeting-to-meeting jump.
 *
 * Run with: npx tsx src/simulation/dev/coreHold.ts fed/medium:39EV-Z2EQ [hold|staff|path:+25,+50,...]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import { projectPath } from '../policy/projection.ts'
import { PHILLIPS, EXPECTATIONS } from '../config/model.ts'
import { anchorPrice, expostRealRateGap } from '../engine/indices.ts'
import { anchorFragilityOf } from '../scenarios/scenarios.ts'
import type { Difficulty, Institution } from '../types/core.ts'
import type { PolicyPackage } from '../types/policy.ts'

const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2)
const [cell = 'fed/medium:39EV-Z2EQ', policy = 'staff'] = argv
const [id, seed] = cell.split(':') as [string, string]
const [institution, difficulty] = id.split('/') as [Institution, Difficulty]
const HOLD: PolicyPackage = { actions: [], communication: null }
const path = policy.startsWith('path:') ? policy.slice(5).split(',').map(Number) : null

function choose(s: RunSession, m: number): PolicyPackage {
  if (policy === 'hold') return HOLD
  if (path !== null) {
    const bp = path[m - 1] ?? 0
    return bp === 0 ? HOLD : { actions: [{ instrument: 'policy_rate', magnitude: bp }], communication: null }
  }
  if (policy === 'lean') {
    const l = s.state.latent
    const want = l.neutralRealRate + l.expectedInflationShort + 1.5 * (l.inflationCore - 2) + 1.5 * (l.expectedInflationShort - 2) + 0.5 * l.outputGap
    let bp = Math.round(((want - l.policyRate) * 100) / 25) * 25
    bp = Math.max(-150, Math.min(150, bp))
    if (l.policyRate + bp / 100 < 0) bp = -Math.round(l.policyRate * 4) * 25
    return bp === 0 ? HOLD : { actions: [{ instrument: 'policy_rate', magnitude: bp }], communication: null }
  }
  const pkg = toolkitPackage(s, institution, difficulty)
  return { actions: pkg.actions.filter((a) => a.instrument === 'policy_rate'), communication: null }
}

const config = createRunConfig({ institution, difficulty, seed, simulationVersion: SIMULATION_VERSION })
let s = startRun(config)
const f = (x: number, d = 2, w = 6) => (Number.isFinite(x) ? x.toFixed(d) : '-').padStart(w)
console.log(`${cell} ${policy}`)
console.log('  m  rate  core  head  enrg    eS    eL   anc  cred   gap     u    uN | tgt: eS-2   gap   ulc   sup | hold16  jump | anchor: miss  cred  resl indep  tgt')
let lastHold = NaN
const jumps: number[] = []
for (let m = 1; m <= config.meetingCount; m += 1) {
  const l = s.state.latent
  const proj = projectPath(s.state, HOLD, ['core_inflation'], 16)
  const hold16 = proj?.core_inflation?.holding[16] ?? NaN
  const jump = hold16 - lastHold
  if (Number.isFinite(jump)) jumps.push(Math.abs(jump))
  lastHold = hold16
  const ulc = l.wageGrowth - l.potentialGrowth - l.inflationCore
  const E = EXPECTATIONS
  const raw = Math.abs(l.expectedInflationLong - 2) + 0.5 * Math.abs(anchorPrice(l) - 2)
  const mp = raw <= E.anchoringMissKnee ? raw : E.anchoringMissKnee + (raw - E.anchoringMissKnee) * E.anchoringMissCompression
  const missT = -E.anchoringMissSensitivity * anchorFragilityOf(config) * mp
  const credT = E.anchoringCredibility * ((l.credibility - 50) / 50)
  const share = Math.max(Math.min(1, Math.max(0, Math.abs(l.expectedInflationLong - 2) - 1)), 1 - l.anchoring)
  const resl = E.anchoringResolve * Math.min(1, Math.max(0, expostRealRateGap(l) / E.anchoringResolveFullAt)) * share
  const indep = -E.anchoringIndependence * Math.max(0, l.politicalPressure - E.independenceTolerance) / 100
  const tgt = Math.min(1, Math.max(0, 1 + missT + credT + resl + indep))
  console.log(
    `${String(m).padStart(3)}${f(l.policyRate)}${f(l.inflationCore)}${f(l.inflationHeadline)}${f(l.inflationHeadline - l.inflationCore)}${f(l.expectedInflationShort)}${f(l.expectedInflationLong)}${f(l.anchoring)}${f(l.credibility, 0)}${f(l.outputGap)}${f(l.unemployment)}${f(l.naturalUnemployment)} |     ${f(l.expectedInflationShort - 2)}${f(PHILLIPS.gapSlope * l.outputGap)}${f(PHILLIPS.wagePressure * ulc)}${f(PHILLIPS.supplyDirect * l.supplyShock)} | ${f(hold16)}${f(jump)} |      ${f(missT)}${f(credT)}${f(resl)}${f(indep)}${f(tgt)}`,
  )
  const r = submitMeeting(s, choose(s, m))
  if (!r.ok) break
  s = r.session
  if (s.outcome.status !== 'active') {
    console.log(`ended at ${m}: ${s.outcome.status}`)
    break
  }
}
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)
console.log(`mean |jump| of the two-year hold forecast: ${mean(jumps).toFixed(2)} pt; energyPassAnchored ${EXPECTATIONS.energyPassAnchored}`)
