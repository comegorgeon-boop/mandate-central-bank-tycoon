/**
 * "Your policy: 0.1 pt" for whole mandates (tester round 10, QUESTIONS #73).
 *
 * Plays the competent toolkit rule beside the doing-nothing arm, exactly as
 * the meeting screen does (`openArms` / `advanceArms` / `counterfactualLine`),
 * and reports, from meeting 4 on:
 * - the headline figure the desk prints (its series and size);
 * - the core and unemployment gaps against doing nothing;
 * - the rate gap (yours − doing nothing's) now and averaged since meeting 1;
 * - how often the headline sits at ≤ 0.1 while the other mandate figure moved
 *   more.
 *
 * Also a policy that comes back to doing nothing's rate: 2010–12 on its
 * history (1.00 → 1.25 → 1.50 → 1.25 → 1.00 → 0.75), where the old rule
 * (core leads once it has moved 0.05) is counted beside the new one.
 *
 * Run with: npx tsx src/simulation/dev/yourPolicy.ts [seeds=8]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting } from '../replay/replayRun.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import { advanceArms, openArms, readAttribution } from '../../features/game/counterfactualRun.ts'
import { counterfactualLine } from '../../features/meeting/counterfactualLine.ts'
import type { Difficulty, Institution } from '../types/core.ts'

const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2)
const SEEDS = Number(argv[0] ?? 8)
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length === 0 ? NaN : s[Math.floor(s.length / 2)]!
}

for (const [institution, difficulty] of [
  ['fed', 'easy'],
  ['fed', 'medium'],
  ['ecb', 'medium'],
  ['fed', 'hard'],
] as [Institution, Difficulty][]) {
  const heads: number[] = []
  const coreGaps: number[] = []
  const uGaps: number[] = []
  const rateGaps: number[] = []
  const avgGaps: number[] = []
  let small = 0
  let smallWhileOtherMoved = 0
  let onU = 0
  let n = 0
  for (let s = 0; s < SEEDS; s += 1) {
    let session = startRun(createRunConfig({ institution, difficulty, seed: `YP-${s}`, simulationVersion: SIMULATION_VERSION }))
    let arms = openArms(session)
    let gapSum = 0
    for (let m = 0; m < 64 && session.outcome.status === 'active'; m += 1) {
      const pkg = toolkitPackage(session, institution, difficulty)
      const r = submitMeeting(session, pkg)
      if (!r.ok) break
      arms = advanceArms(arms, session, r.session, pkg)
      session = r.session
      const nothing = arms.everything
      if (nothing === undefined) break
      const gap = session.state.latent.policyRate - nothing.latent.policyRate
      gapSum += gap
      if (session.state.meetingIndex < 4) continue
      const att = readAttribution(session, arms)
      const line = counterfactualLine(att, session.state.meetingIndex)
      const core = att.find((a) => a.seriesId === 'core_inflation')?.total ?? 0
      const u = att.find((a) => a.seriesId === 'unemployment')?.total ?? 0
      const head = line?.figure ?? null
      n += 1
      heads.push(Math.abs(head?.value ?? 0))
      coreGaps.push(Math.abs(core))
      uGaps.push(Math.abs(u))
      rateGaps.push(Math.abs(gap))
      avgGaps.push(Math.abs(gapSum / session.state.meetingIndex))
      if (head?.series === 'unemployment rate') onU += 1
      if (Math.abs(head?.value ?? 0) <= 0.1) {
        small += 1
        if (Math.max(Math.abs(core), Math.abs(u)) > 0.2) smallWhileOtherMoved += 1
      }
    }
  }
  console.log(
    `${institution}/${difficulty}: ${n} meetings | headline |fig| median ${median(heads).toFixed(2)}, ≤0.1 in ${small} (${Math.round((100 * small) / n)} %), of which other figure >0.2: ${smallWhileOtherMoved} | lead on unemployment ${onU}` +
      ` | |core| median ${median(coreGaps).toFixed(2)}, |u| median ${median(uGaps).toFixed(2)} | |rate gap| now ${median(rateGaps).toFixed(2)}, averaged ${median(avgGaps).toFixed(2)}`,
  )
}

{
  const PATH: Record<number, number> = { 6: 25, 9: 25, 14: -25, 16: -25, 21: -25 }
  let oldSmall = 0
  let newSmall = 0
  let n = 0
  const at24: string[] = []
  for (let s = 0; s < SEEDS; s += 1) {
    let session = startRun(createRunConfig({ institution: 'ecb', difficulty: 'hard', seed: `YH-${s}`, simulationVersion: SIMULATION_VERSION, scenario: 'euro_crisis_2010' }))
    let arms = openArms(session)
    for (let m = 1; m <= 64 && session.outcome.status === 'active'; m += 1) {
      const bp = PATH[m] ?? 0
      const pkg = { actions: bp === 0 ? [] : [{ instrument: 'policy_rate' as const, magnitude: bp }], communication: null }
      const r = submitMeeting(session, pkg)
      if (!r.ok) break
      arms = advanceArms(arms, session, r.session, pkg)
      session = r.session
      if (m < 4) continue
      const att = readAttribution(session, arms)
      const core = att.find((a) => a.seriesId === 'core_inflation')?.total ?? 0
      const u = att.find((a) => a.seriesId === 'unemployment')?.total ?? 0
      const old = Math.abs(core) >= 0.05 ? Math.abs(core) : Math.abs(u)
      const head = Math.abs(counterfactualLine(att, session.state.meetingIndex)?.figure?.value ?? 0)
      n += 1
      if (old < 0.15) oldSmall += 1
      if (head < 0.15) newSmall += 1
      if (m === 24) at24.push(`core ${core.toFixed(2)} u ${u.toFixed(2)}`)
    }
  }
  console.log(`euro 2010–12 on history's path: ${n} meetings, headline under 0.15: old rule ${oldSmall}, new rule ${newSmall}; at meeting 24: ${at24.slice(0, 4).join(' | ')}`)
}
