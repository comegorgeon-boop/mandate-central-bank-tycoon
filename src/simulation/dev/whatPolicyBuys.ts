/**
 * What a policy buys, against doing nothing (QUESTIONS #65).
 *
 * Tester round 6: "my whole policy was worth +81 points out of 3972 against
 * doing nothing… the real ECB path scored 3951" (ECB 2021–23); "Doing nothing
 * would have ended the mandate at meeting 32: not reappointed — exactly how
 * mine ended" (Fed medium). This plays, per seed, the same mandate four ways —
 * doing nothing (no decision at all, as the counterfactual arm), the staff's
 * toolkit rule (a sensible chair), a hawk (the rule's move plus 50 bp while
 * inflation without energy is over target) and, in a historical scenario,
 * history's own rate path — and reports the banked score, where each ended,
 * and the inflation and unemployment each produced.
 *
 * Run with: npx tsx src/simulation/dev/whatPolicyBuys.ts [seeds] [bucket,...]
 *   buckets: fed/easy, fed/medium, ecb/medium, fed/hard, or a scenario id
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import { tutorAdvice } from '../policy/tutor.ts'
import { theScore } from '../scoring/theScore.ts'
import { getScenario } from '../scenarios/scenarios.ts'
import { inflationTargetFor } from '../scenarios/scenarios.ts'
import type { Difficulty, Institution, RunConfig } from '../types/core.ts'
import type { PolicyPackage } from '../types/policy.ts'
import type { ScenarioId } from '../types/scenario.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process
const SEEDS = Number(process.argv[2] ?? 10)
const BUCKETS = (process.argv[3] ?? 'fed/easy,fed/medium,ecb/medium,transitory_ecb_2021,transitory_fed_2021,volcker_1979').split(',')
const HOLD: PolicyPackage = { actions: [], communication: null }

type Chooser = (s: RunSession) => PolicyPackage

function configOf(bucket: string, seed: number): RunConfig {
  if (bucket.includes('/')) {
    const [institution, difficulty] = bucket.split('/') as [Institution, Difficulty]
    return createRunConfig({ institution, difficulty, seed: `buys-${seed}`, simulationVersion: SIMULATION_VERSION })
  }
  const scenario = getScenario(bucket as ScenarioId)
  return createRunConfig({
    institution: scenario.institution,
    difficulty: 'medium',
    seed: `buys-${seed}`,
    simulationVersion: SIMULATION_VERSION,
    scenario: bucket as ScenarioId,
  })
}

function rateToward(s: RunSession, want: number): PolicyPackage {
  const current = s.state.stance.targetRate
  let bp = Math.round(((want - current) * 100) / 25) * 25
  bp = Math.max(-75, Math.min(75, bp))
  if (current + bp / 100 < 0) bp = Math.round((-current * 100) / 25) * 25
  return bp === 0 ? HOLD : { actions: [{ instrument: 'policy_rate', magnitude: bp }], communication: null }
}

const sensible: Chooser = (s) => {
  const { institution, difficulty } = s.state.config
  if (difficulty === 'easy' && s.state.config.scenario === null) return tutorAdvice(s)?.pkg ?? HOLD
  const pkg = toolkitPackage(s, institution, difficulty)
  // A scenario withholds some instruments: the rate alone, there.
  return s.state.config.scenario === null ? pkg : { actions: pkg.actions.filter((a) => a.instrument === 'policy_rate').map((a) => ({ ...a, magnitude: Math.max(-75, Math.min(75, a.magnitude)) })), communication: null }
}

const hawk: Chooser = (s) => {
  const target = inflationTargetFor(s.state.config)
  const core = s.observation.indicators.core_inflation?.value ?? s.state.latent.inflationCore
  const base = sensible(s)
  const rate = base.actions.find((a) => a.instrument === 'policy_rate')?.magnitude ?? 0
  if (core <= target + 0.3) return base
  const extra = Math.min(75, rate + 50)
  return rateToward(s, s.state.stance.targetRate + extra / 100)
}

function historyChooser(config: RunConfig): Chooser | null {
  if (config.scenario === null) return null
  const scenario = getScenario(config.scenario)
  return (s) => {
    const index = Math.min(s.state.meetingIndex, scenario.calendar.length - 1)
    return rateToward(s, scenario.calendar[index].benchmarkRate)
  }
}

interface Row {
  banked: number
  meetings: number
  ended: string
  meanCore: number
  endCore: number
  peakU: number
}

function play(config: RunConfig, choose: Chooser): Row {
  let session = startRun(config)
  for (let guard = 0; guard < 80 && session.outcome.status === 'active'; guard += 1) {
    const result = submitMeeting(session, choose(session))
    if (!result.ok) { if (process.argv[4] === "debug") console.log(result.validation.rejections.map((r) => r.message).join(";")); break }
    session = result.session
  }
  const h = session.state.history.slice(1)
  return {
    banked: theScore(session.state).total,
    meetings: session.state.meetingIndex,
    ended: session.outcome.status === 'active' ? 'running' : (session.outcome.triggered ?? session.outcome.status),
    meanCore: h.reduce((a, s) => a + s.latent.inflationCore, 0) / Math.max(1, h.length),
    endCore: h.at(-1)?.latent.inflationCore ?? 0,
    peakU: h.reduce((a, s) => Math.max(a, s.latent.unemployment), 0),
  }
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)

for (const bucket of BUCKETS) {
  const rows: Record<string, Row[]> = { nothing: [], sensible: [], hawk: [], history: [] }
  for (let seed = 0; seed < SEEDS; seed += 1) {
    const config = configOf(bucket, seed)
    rows.nothing.push(play(config, () => HOLD))
    rows.sensible.push(play(config, sensible))
    rows.hawk.push(play(config, hawk))
    const h = historyChooser(config)
    if (h !== null) rows.history.push(play(config, h))
  }
  console.log(`\n${bucket} (${SEEDS} seeds)`)
  console.log('policy     banked  meetings  ended(top)                        mean core  end core  peak U')
  for (const [name, list] of Object.entries(rows)) {
    if (list.length === 0) continue
    const endings = new Map<string, number>()
    for (const r of list) endings.set(r.ended, (endings.get(r.ended) ?? 0) + 1)
    const top = [...endings.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${k}×${v}`).join(' ')
    console.log(
      `${name.padEnd(9)} ${mean(list.map((r) => r.banked)).toFixed(0).padStart(7)} ${mean(list.map((r) => r.meetings)).toFixed(1).padStart(8)}  ${top.padEnd(33)} ${mean(list.map((r) => r.meanCore)).toFixed(2).padStart(9)} ${mean(list.map((r) => r.endCore)).toFixed(2).padStart(9)} ${mean(list.map((r) => r.peakU)).toFixed(2).padStart(7)}`,
    )
  }
}
