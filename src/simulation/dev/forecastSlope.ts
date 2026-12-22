/**
 * Does the hold forecast over-react? (QUESTIONS #77)
 *
 * Round 11 saw hold forecasts of 0.7 or −1.0 beside a core that stayed at
 * 2.5–3.8. The pooled bias is near zero, so the question is conditional:
 * when the forecast predicts a large fall (or rise), does the outcome move
 * as far? For mid-mandate states of a toolkit chair, the predicted change at
 * 16 meetings (forecast − now) is bucketed and set beside the realised change
 * holding, with events (`hold`) and without new events (`quiet`).
 * A slope well under one means the forecast promises moves the economy does
 * not make.
 *
 * Run with: npx tsx src/simulation/dev/forecastSlope.ts [seeds] [bucket]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { advanceTrueState } from '../engine/advanceTrueState.ts'
import { applyPolicyPackage } from '../engine/applyPolicyPackage.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { projectPath } from '../policy/projection.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import { forecastDrift } from '../config/forecastBand.ts'
import { resolveEvent } from '../events/resolveEvent.ts'
import { drawnDrift } from '../policy/drawnDrift.ts'
import type { Difficulty, Institution } from '../types/core.ts'
import type { PolicyPackage } from '../types/policy.ts'

const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2)
const SEEDS = Number(argv[0] ?? 12)
const [institution, difficulty] = (argv[1] ?? 'fed/medium').split('/') as [Institution, Difficulty]
const HOLD: PolicyPackage = { actions: [], communication: null }
const AHEAD = 16
const rows: { predicted: number; drawn: number; held: number; quiet: number; events: number; survived: boolean }[] = []
for (let seed = 0; seed < SEEDS; seed += 1) {
  let session: RunSession = startRun(createRunConfig({ institution, difficulty, seed: `slope-${seed}`, simulationVersion: SIMULATION_VERSION }))
  for (let m = 0; m < 48 && session.outcome.status === 'active'; m += 1) {
    if (m >= 8 && m % 2 === 0) {
      const now = session.state.latent.inflationCore
      const path = projectPath(session.state, HOLD, ['core_inflation'], AHEAD)?.core_inflation?.holding ?? []
      const predicted = path[AHEAD]! + forecastDrift(difficulty, 'core', AHEAD) - now
      let held = session
      for (let h = 1; h <= AHEAD && held.outcome.status === 'active'; h += 1) {
        const r = submitMeeting(held, HOLD)
        if (!r.ok) break
        held = r.session
      }
      let quiet = session.state
      for (let h = 1; h <= AHEAD; h += 1) {
        const a = applyPolicyPackage(quiet, HOLD)
        if (!a.ok) break
        quiet = advanceTrueState(a.state)
      }
      // The same live generator, events on, no end condition: no survivor selection.
      let events = session.state
      for (let h = 1; h <= AHEAD; h += 1) {
        const a = applyPolicyPackage(events, HOLD)
        if (!a.ok) break
        events = advanceTrueState(resolveEvent(a.state).state)
      }
      const own = drawnDrift(session.state, AHEAD)
      const drawn = path[AHEAD]! + (own?.core[AHEAD] ?? 0) - now
      const survived = held.state.meetingIndex - session.state.meetingIndex === AHEAD
      rows.push({ predicted, drawn, held: survived ? held.state.latent.inflationCore - now : NaN, quiet: quiet.latent.inflationCore - now, events: events.latent.inflationCore - now, survived })
    }
    const r = submitMeeting(session, toolkitPackage(session, institution, difficulty))
    if (!r.ok) break
    session = r.session
  }
}
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)
const slope = (ys: number[], xs0: number[] = rows.map((r) => r.predicted)) => {
  const keep = ys.map((y, i) => [xs0[i]!, y] as const).filter(([, y]) => Number.isFinite(y))
  const xs = keep.map(([x]) => x)
  ys = keep.map(([, y]) => y)
  const mx = mean(xs)
  const my = mean(ys)
  return xs.reduce((a, x, i) => a + (x - mx) * (ys[i]! - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0)
}
console.log(`${institution}/${difficulty}, ${rows.length} mid-mandate states, change in core over ${AHEAD} meetings holding`)
for (const [lo, hi] of [[-9, -2], [-2, -1], [-1, -0.3], [-0.3, 0.3], [0.3, 1], [1, 9]] as const) {
  const b = rows.filter((r) => r.predicted >= lo && r.predicted < hi)
  if (b.length === 0) continue
  const alive = b.filter((r) => r.survived)
  console.log(`predicted ${String(lo).padStart(4)}…${String(hi).padEnd(4)} n ${String(b.length).padStart(3)} (${alive.length} survive): predicted ${mean(b.map((r) => r.predicted)).toFixed(2)}, drawn ${mean(b.map((r) => r.drawn)).toFixed(2)}, held (survivors) ${mean(alive.map((r) => r.held)).toFixed(2)}, events ${mean(b.map((r) => r.events)).toFixed(2)}, quiet ${mean(b.map((r) => r.quiet)).toFixed(2)}`)
}
console.log(`slope of realised on predicted: held ${slope(rows.map((r) => r.held)).toFixed(2)}, events ${slope(rows.map((r) => r.events)).toFixed(2)}, quiet ${slope(rows.map((r) => r.quiet)).toFixed(2)}; events on drawn ${slope(rows.map((r) => r.events), rows.map((r) => r.drawn)).toFixed(2)}`)
