/**
 * How much does the chair's reading of an energy shock matter, on medium?
 *
 * The complaint (BRIEF phase 5, winter 2026): on medium, inflation is huge,
 * the game says it is energy and that no rate removes the cause — and the
 * player's policy visibly changes nothing. This plays the same seeds under a
 * set of *reasonable* policies, from looking through to leaning hard, and
 * prints what each did to inflation ex-energy, expectations, unemployment and
 * the score. The spread between the best and the worst reasonable policy is
 * the lever the player has; if it is small, the player is powerless.
 *
 * Run with: npx tsx src/simulation/dev/energyLever.ts [fed|ecb] [seeds]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting } from '../replay/replayRun.ts'
import { getInstrument, getInstrumentRange } from '../config/instruments.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import { calculateScore } from '../scoring/calculateScore.ts'
import { bankedTotal } from '../scoring/banked.ts'
import { getInstitution } from '../config/institutions.ts'
import { anchorFragilityOf, FICTIONAL_ANCHOR } from '../scenarios/scenarios.ts'
import type { Institution } from '../types/core.ts'
import type { PolicyPackage } from '../types/policy.ts'
import type { RunSession } from '../replay/replayRun.ts'

const process = (globalThis as unknown as { process: { argv: string[]; env: Record<string, string | undefined> } }).process

const institution = (process.argv[2] ?? 'fed') as Institution
const SEEDS = Number(process.argv[3] ?? 30)
const MEETINGS = Number(process.env.MEETINGS ?? 16)
const BACKSTOP = process.argv[4] === 'backstop'

type Rule = (s: RunSession) => number // the rate the rule wants

const target = getInstitution(institution).inflationTarget
const neutral = (s: RunSession) => s.state.latent.neutralRealRate + s.state.latent.expectedInflationShort
const RULES: Record<string, Rule> = {
  // Hold the rate where it is, whatever happens.
  hold: (s) => s.state.latent.policyRate,
  // Look through energy: react to core only, Taylor-principle coefficient.
  lookThrough: (s) => neutral(s) + 1.5 * (s.state.latent.inflationCore - target) + 0.5 * s.state.latent.outputGap,
  // Standard Taylor rule on headline.
  taylor: (s) => neutral(s) + 1.5 * (s.state.latent.inflationHeadline - target) + 0.5 * s.state.latent.outputGap,
  // Accommodate: weak response to inflation, strong to the slump (the 1970s).
  accommodate: (s) => neutral(s) + 0.5 * (s.state.latent.inflationHeadline - target) + 1.0 * s.state.latent.outputGap,
  // Lean hard on headline (a Volcker, early).
  hawk: (s) => neutral(s) + 2.5 * (s.state.latent.inflationHeadline - target),
}
// Lean on what the public expects as well as on core: right when the anchor goes.
RULES.lean = (s) => neutral(s) + 1.5 * (s.state.latent.inflationCore - target) + 1.5 * (s.state.latent.expectedInflationShort - target) + 0.5 * s.state.latent.outputGap
// Reads only the published anchor (/100): looks through while it holds, leans as it goes.
RULES.reader = (s) => {
  const anchor = s.observation.indicators.expectations_anchor?.value ?? 100
  return anchor >= 55 ? RULES.accommodate(s) : RULES.lean(s)
}
// The staff's own rule, which follows the centre of the room (and so keeps the Council).
RULES.staff = (s) => s.state.latent.policyRate
// Every rule again, smoothed as real committees smooth: a quarter of the way
// to the rule's rate each meeting.
for (const [name, rule] of Object.entries({ ...RULES })) {
  if (name === 'hold' || name === 'staff') continue
  RULES[`${name}~`] = (s) => 0.75 * s.state.latent.policyRate + 0.25 * rule(s)
}

function packageFor(s: RunSession, wanted: number): PolicyPackage {
  const instrument = getInstrument('policy_rate')!
  const range = getInstrumentRange(instrument, s.state.config.difficulty)
  const current = s.state.latent.policyRate
  // The range is in basis points; the rates are in percent.
  let move = Math.min(range.max, Math.max(range.min, (wanted - current) * 100))
  move = Math.round(move / range.increment) * range.increment
  // Never below the floor.
  if (current + move / 100 < 0) move = Math.ceil((-current * 100) / range.increment) * range.increment
  const actions: PolicyPackage['actions'][number][] = move === 0 ? [] : [{ instrument: 'policy_rate', magnitude: move }]
  if (BACKSTOP) {
    // Lend to banks as stress rises, as the historical replay does (theStandard.ts).
    const stress = s.state.latent.bankingStress
    const window = stress > 40 ? 3 : stress > 28 ? 2 : stress > 20 ? 1 : 0
    if (window !== s.state.stance.discountWindowLevel && institution === 'fed') actions.push({ instrument: 'discount_window', magnitude: window })
  }
  return { actions, communication: null }
}

const why = new Map<string, number>()
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)

console.log(`\n${institution.toUpperCase()} medium, ${SEEDS} seeds, ${MEETINGS} meetings`)
console.log('rule          core@8  core@16  head@16  expL@16  anch@16  peakU  banked   ended')
for (const [name, rule] of Object.entries(RULES)) {
  const third = { robust: [] as string[], middle: [] as string[], fragile: [] as string[] }
  const rows = { c8: [] as number[], c16: [] as number[], h16: [] as number[], e16: [] as number[], a16: [] as number[], u: [] as number[], score: [] as number[], ended: 0 }
  for (let seed = 0; seed < SEEDS; seed += 1) {
    const config = createRunConfig({ institution, difficulty: 'medium', seed: `energy-${seed}`, simulationVersion: SIMULATION_VERSION })
    let s = startRun(config)
    let peakU = s.state.latent.unemployment
    for (let m = 0; m < MEETINGS; m += 1) {
      const r = submitMeeting(s, name === 'staff' ? toolkitPackage(s, institution, 'medium') : packageFor(s, rule(s)))
      if (!r.ok) throw new Error(JSON.stringify(r).slice(0, 300))
      s = r.session
      peakU = Math.max(peakU, s.state.latent.unemployment)
      if (m === 7) rows.c8.push(s.state.latent.inflationCore)
      if (s.outcome.status !== 'active') break
    }
    if (s.outcome.status === 'failed') { rows.ended += 1; why.set(`${name}:${s.outcome.triggered}@${s.state.meetingIndex}`, (why.get(`${name}:${s.outcome.triggered}@${s.state.meetingIndex}`) ?? 0) + 1) }
    rows.c16.push(s.state.latent.inflationCore)
    rows.h16.push(s.state.latent.inflationHeadline)
    rows.e16.push(s.state.latent.expectedInflationLong)
    rows.a16.push(s.state.latent.anchoring)
    rows.u.push(peakU)
    const sc = calculateScore(s.state, s.outcome)
    rows.score.push(bankedTotal(s.state).total)
    const share = (anchorFragilityOf(config) - FICTIONAL_ANCHOR.robust) / (FICTIONAL_ANCHOR.fragile - FICTIONAL_ANCHOR.robust)
    const bucket = share < 1 / 3 ? 'robust' : share < 2 / 3 ? 'middle' : 'fragile'
    third[bucket].push(`${s.state.latent.inflationCore.toFixed(1)}/${peakU.toFixed(1)}/${bankedTotal(s.state).total.toFixed(0)}/${s.state.latent.anchoring.toFixed(2)}/${s.state.latent.expectedInflationLong.toFixed(1)}${s.outcome.status === 'failed' ? '✗' : ''}`)
    if (seed === 1 && process.env.DETAIL) console.log(name, 'score', sc.score.toFixed(0), 'weighted', sc.weightedTotal.toFixed(3), 'conduct', sc.conductGate.toFixed(3), 'priceGate', sc.priceStabilityGate.toFixed(2), 'supply', sc.supplyRegimeShare.toFixed(2), 'mult', sc.difficultyMultiplier, 'meetings', s.state.meetingIndex, sc.components.map((c) => `${c.id}=${c.raw.toFixed(2)}`).join(' '))
  }
  const f = (x: number, w = 7) => x.toFixed(2).padStart(w)
  console.log(
    `${name.padEnd(12)}${f(mean(rows.c8))}${f(mean(rows.c16), 9)}${f(mean(rows.h16), 9)}${f(mean(rows.e16), 9)}${f(mean(rows.a16), 9)}${f(mean(rows.u), 8)}${f(mean(rows.score), 8)}   ${rows.ended}`,
  )
  if (process.env.THIRDS) {
    const avg = (xs: string[], i: number) => mean(xs.map((x) => Number(x.replace('✗', '').split('/')[i])))
    for (const [k, xs] of Object.entries(third)) console.log(`   ${k.padEnd(8)} core ${avg(xs, 0).toFixed(1)}  peakU ${avg(xs, 1).toFixed(1)}  banked ${avg(xs, 2).toFixed(0)}  anchor ${avg(xs, 3).toFixed(2)}  expL ${avg(xs, 4).toFixed(1)}  ended ${xs.filter((x) => x.includes('✗')).length}/${xs.length}`)
  }
}

console.log([...why.entries()].sort().map(([k, v]) => `${k} ×${v}`).join('\n'))
