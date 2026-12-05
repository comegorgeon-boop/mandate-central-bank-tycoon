/**
 * Developer probe for QUESTIONS #39: the 2021 chapter with an anchor whose
 * strength is hidden and drawn per seed.
 *
 * On the same seeds, five strategies: wait, the staff rule, insure early,
 * read the signals, and the record's own path. Reports the banked score and
 * the failures, split by the hidden fragility. The bar the player set: no
 * strategy dominates, and reading the signals well beats reading them badly
 * by a wide margin.
 *
 * Run with: npx tsx src/simulation/dev/anchor2021.ts
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import type { PolicyPackage } from '../types/policy.ts'
import { bankedTotal } from '../scoring/banked.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import { anchorFragilityOf, getScenario } from '../scenarios/scenarios.ts'
import { LAUNCH_ARCHITECTURE } from '../euro/architecture.ts'

const SEEDS = 40
const DIFFICULTY = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.DIFFICULTY === 'hard' ? 'hard' : 'medium'
const scenario = getScenario('transitory_ecb_2021')

const rate = (bp: number): PolicyPackage => ({
  actions: bp === 0 ? [] : [{ instrument: 'policy_rate', magnitude: bp }],
  communication: null,
})
const value = (s: RunSession, id: 'inflation_expectations_1y' | 'wage_growth' | 'inflation_expectations') =>
  s.observation.indicators[id]?.value ?? null

const STRATEGIES: Record<string, (s: RunSession) => PolicyPackage> = {
  wait: () => rate(0),
  staff: (s) => toolkitPackage(s, 'ecb', s.state.config.difficulty),
  insure: (s) => rate(s.state.meetingIndex >= 3 && s.state.stance.targetRate < 3 ? 50 : 0),
  // Reads only what a player sees: the published anchor. Raises hard as it
  // falls, follows the record while it holds.
  anchorReader: (s) => {
    const anchor = s.observation.indicators.expectations_anchor?.value ?? 100
    if (anchor < 55) return rate(s.state.stance.targetRate < 5 ? 75 : 0)
    if (anchor < 70) return rate(s.state.stance.targetRate < 4 ? 50 : 0)
    return STRATEGIES.record(s)
  },
  // The same reading, acted on backwards: what misreading the signal costs.
  anchorMisreader: (s) => {
    const anchor = s.observation.indicators.expectations_anchor?.value ?? 100
    if (anchor < 70) return STRATEGIES.record(s)
    return rate(s.state.stance.targetRate < 4 ? 50 : 0)
  },
  signals: (s) => {
    const short = value(s, 'inflation_expectations_1y') ?? 2
    const wages = value(s, 'wage_growth') ?? 2
    // The anchor is going when households expect well above target and
    // wages have started to follow: raise hard. Otherwise look through.
    if (short > 3.2 && wages > 3.5) return rate(s.state.stance.targetRate < 5 ? 75 : 0)
    if (short > 2.8 && wages > 3) return rate(s.state.stance.targetRate < 4 ? 25 : 0)
    return rate(0)
  },
  // The two that know the hidden draw: the value of reading the anchor is
  // the gap between them. Neither is a player; they bound what one can do.
  readWell: (s) => (anchorFragilityOf(s.state.config) > 1.2 ? STRATEGIES.staff(s) : STRATEGIES.record(s)),
  readBadly: (s) => (anchorFragilityOf(s.state.config) > 1.2 ? STRATEGIES.record(s) : STRATEGIES.staff(s)),
  record: (s) => {
    const today = scenario.calendar[s.state.meetingIndex]?.benchmarkRate ?? 0
    const next = scenario.calendar[s.state.meetingIndex + 1]?.benchmarkRate ?? today
    return rate(Math.round((next - today) * 100 / 25) * 25)
  },
}

function play(seed: string, choose: (s: RunSession) => PolicyPackage) {
  const config = createRunConfig({
    institution: 'ecb',
    difficulty: DIFFICULTY,
    seed,
    simulationVersion: SIMULATION_VERSION,
    scenario: 'transitory_ecb_2021',
    opening: false,
    architecture: LAUNCH_ARCHITECTURE,
  })
  let session = startRun(config)
  while (session.outcome.status === 'active') {
    let pkg = choose(session)
    let result = submitMeeting(session, pkg)
    if (!result.ok) {
      pkg = rate(0)
      result = submitMeeting(session, pkg)
      if (!result.ok) throw new Error(result.validation.rejections[0]?.message)
    }
    session = result.session
  }
  const peakExpect = Math.max(...session.state.history.map((h) => h.latent.expectedInflationLong))
  return {
    fragility: anchorFragilityOf(config),
    score: bankedTotal(session.state).total,
    failed: session.outcome.status !== 'completed',
    reason: session.outcome.triggered ?? session.outcome.status,
    peakExpect,
  }
}

const seeds = Array.from({ length: SEEDS }, (_, i) => `anchor-${i}`)
const results = Object.fromEntries(
  Object.entries(STRATEGIES).map(([name, choose]) => [name, seeds.map((seed) => play(seed, choose))]),
)
const fragilities = results.wait.map((r) => r.fragility).sort((a, b) => a - b)
const cut1 = fragilities[Math.floor(SEEDS / 3)]
const cut2 = fragilities[Math.floor((2 * SEEDS) / 3)]
const band = (f: number) => (f < cut1 ? 'robust' : f < cut2 ? 'middle' : 'fragile')

console.log(`${DIFFICULTY}: fragility range ${scenario.uncertainAnchor?.robust}–${scenario.uncertainAnchor?.fragile}, ${SEEDS} seeds`)
for (const [name, rows] of Object.entries(results)) {
  const parts = (['robust', 'middle', 'fragile'] as const).map((b) => {
    const r = rows.filter((x) => band(x.fragility) === b)
    const mean = r.reduce((a, x) => a + x.score, 0) / Math.max(1, r.length)
    const fails = r.filter((x) => x.failed).length
    const expect = r.reduce((a, x) => a + x.peakExpect, 0) / Math.max(1, r.length)
    return `${b} ${mean.toFixed(0).padStart(5)} (fail ${fails}, peak exp ${expect.toFixed(1)})`
  })
  const all = rows.reduce((a, x) => a + x.score, 0) / rows.length
  console.log(`${name.padEnd(8)} all ${all.toFixed(0).padStart(5)} | ${parts.join(' | ')}`)
}
// Per-seed winner, the dominance test.
const wins: Record<string, number> = {}
seeds.forEach((_, i) => {
  const best = Object.entries(results).reduce((a, [n, rows]) => ((rows[i]?.score ?? -1e9) > (results[a]?.[i]?.score ?? -1e9) ? n : a), 'wait')
  wins[best] = (wins[best] ?? 0) + 1
})
console.log('per-seed winners', wins)
const reasons: Record<string, number> = {}
for (const rows of Object.values(results)) for (const r of rows) if (r.failed) reasons[r.reason] = (reasons[r.reason] ?? 0) + 1
console.log('failure reasons', reasons)

// Do the published signals carry the hidden draw? Correlation, across seeds,
// between the fragility and each signal at meetings 4, 6 and 8 of the record's
// own path — what a player following the Council would have been reading.
function corr(xs: number[], ys: number[]) {
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length
  const my = ys.reduce((a, b) => a + b, 0) / ys.length
  let sxy = 0, sxx = 0, syy = 0
  xs.forEach((x, i) => { const dx = x - mx; const dy = (ys[i] ?? 0) - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy })
  return sxy / Math.sqrt(sxx * syy)
}
for (const at of [4, 6, 8]) {
  const f: number[] = [], short: number[] = [], long: number[] = [], wage: number[] = [], anchor: number[] = []
  for (const seed of seeds) {
    const config = createRunConfig({ institution: 'ecb', difficulty: 'medium', seed, simulationVersion: SIMULATION_VERSION, scenario: 'transitory_ecb_2021', opening: false })
    let session = startRun(config)
    while (session.state.meetingIndex < at && session.outcome.status === 'active') {
      const r = submitMeeting(session, STRATEGIES.record(session))
      if (!r.ok) break
      session = r.session
    }
    f.push(anchorFragilityOf(config))
    short.push(value(session, 'inflation_expectations_1y') ?? 0)
    long.push(value(session, 'inflation_expectations') ?? 0)
    wage.push(value(session, 'wage_growth') ?? 0)
    anchor.push(session.state.latent.anchoring)
  }
  console.log(`meeting ${at + 1}: corr(fragility, 1y exp) ${corr(f, short).toFixed(2)}  (long exp) ${corr(f, long).toFixed(2)}  (wages) ${corr(f, wage).toFixed(2)}  (the anchor itself) ${corr(f, anchor).toFixed(2)}`)
}
