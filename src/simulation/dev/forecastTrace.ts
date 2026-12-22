/**
 * The forecast on one seed, meeting by meeting (QUESTIONS #77).
 *
 * Round 11's designer (ecb/medium WLXK-4482) and strategist (fed/medium
 * EWKW-F78F) watched the two-year "if you hold" figure sit 1–2 points under
 * core for fifteen meetings or more mid-mandate. This plays a seed with an
 * active chair (the toolkit rule, or `taylor`: a hand rule that leans on core
 * like the testers did) and prints, every meeting: the published core, the
 * cockpit's hold figure at 16 meetings (as drawn: published start, engine
 * steps, events' drift), and what core actually did 16 meetings later, on
 * the path played and holding from that meeting.
 *
 * Run with: npx tsx src/simulation/dev/forecastTrace.ts fed medium EWKW-F78F [toolkit|taylor]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import { latestPublished } from '../index.ts'
import { projectionOf, ratePackage } from '../../features/meeting/cockpit/readings.ts'
import type { Difficulty, Institution } from '../types/core.ts'
import type { PolicyPackage } from '../types/policy.ts'

const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2)
const [institution, difficulty, seed, who] = [argv[0] as Institution, argv[1] as Difficulty, argv[2]!, argv[3] ?? 'toolkit']
const HOLD: PolicyPackage = { actions: [], communication: null }

/** A chair who leans on published core like the round-11 testers did. */
export function taylorMove(session: RunSession): number {
  const core = latestPublished(session.observation, 'core_inflation') ?? session.state.latent.inflationCore
  const u = latestPublished(session.observation, 'unemployment') ?? session.state.latent.unemployment
  const want = 2 + core + 0.5 * (core - 2) - 0.5 * (u - session.state.latent.naturalUnemployment)
  const gap = want - session.state.latent.policyRate
  return Math.max(-50, Math.min(100, Math.round(gap * 0.5 * 4) * 25))
}

function play(s: RunSession): PolicyPackage {
  return who === 'taylor' ? ratePackage(taylorMove(s)) : toolkitPackage(s, institution, difficulty)
}

function main(): void {
  const config = createRunConfig({ institution, difficulty, seed, simulationVersion: SIMULATION_VERSION })
  let session = startRun(config)
  const sessions: RunSession[] = [session]
  const forecasts: { hold: number; mine: number }[] = []
  for (let m = 0; m < 64 && session.outcome.status === 'active'; m += 1) {
    const pkg = play(session)
    const core = latestPublished(session.observation, 'core_inflation') ?? NaN
    const jobs = latestPublished(session.observation, 'unemployment') ?? NaN
    const p = projectionOf(session, pkg, { inflation: core, jobs })
    forecasts.push({ hold: p?.inflation.without.at(-1) ?? NaN, mine: p?.inflation.withYou.at(-1) ?? NaN })
    const r = submitMeeting(session, pkg)
    if (!r.ok) break
    session = r.session
    sessions.push(session)
  }
  const pub = (s: RunSession) => latestPublished(s.observation, 'core_inflation') ?? NaN
  console.log(`${institution}/${difficulty} ${seed} ${who}: m, rate, core pub, latent, exp long, anchoring, hold16, mine16, core@m+16 played, core@m+16 held`)
  for (let m = 0; m < forecasts.length; m += 1) {
    const s = sessions[m]!
    let held = s
    for (let h = 0; h < 16 && held.outcome.status === 'active'; h += 1) {
      const r = submitMeeting(held, HOLD)
      if (!r.ok) break
      held = r.session
    }
    const later = sessions[m + 16]
    const f = forecasts[m]!
    const reached = held.state.meetingIndex - s.state.meetingIndex
    console.log([reached < 16 ? `${m}!${reached}` : m, s.state.latent.policyRate.toFixed(2), pub(s).toFixed(2), s.state.latent.inflationCore.toFixed(2), s.state.latent.expectedInflationLong.toFixed(2), s.state.latent.anchoring.toFixed(2), f.hold.toFixed(2), f.mine.toFixed(2), later === undefined ? '' : pub(later).toFixed(2), pub(held).toFixed(2)].join('\t'))
  }
}

const entry = (globalThis as unknown as { process: { argv: string[] } }).process.argv[1]
if (import.meta.url === `file://${entry}`) main()
