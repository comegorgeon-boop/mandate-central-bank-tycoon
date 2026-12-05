/**
 * Developer probe: what the architecture does to the campaign's playable
 * chapters, under competent and passive play.
 *
 * Run with: npx tsx src/simulation/dev/campaign.ts
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import type { PolicyPackage } from '../types/policy.ts'
import { bankedTotal } from '../scoring/banked.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import { CHAPTERS, campaignFigures } from '../euro/campaign.ts'
import {
  LAUNCH_ARCHITECTURE,
  NO_ARCHITECTURE,
  type Architecture,
} from '../euro/architecture.ts'

const BUILDS: Record<string, Architecture> = {
  none: NO_ARCHITECTURE,
  launch: LAUNCH_ARCHITECTURE,
  bargain: { ...NO_ARCHITECTURE, federalBudget: 0, bankingUnion: 2, fiscalRules: 2, lastResort: 1 },
  insurer: { ...NO_ARCHITECTURE, federalBudget: 2, bankingUnion: 3, fiscalRules: 0, lastResort: 2 },
  everything: { federalBudget: 3, bankingUnion: 3, fiscalRules: 2, lastResort: 2, commonDebt: 2, unemploymentReinsurance: 2, mobility: 2, structuralFunds: 2, wageFloor: 1, politicalUnion: 0, nationalCurrency: 0 },
}
const SEEDS = ['s1', 's2', 's3', 's4']

/** Plays `choose`, dropping any instrument the scenario's year did not have. */
function playScenario(config: Parameters<typeof startRun>[0], choose: (s: RunSession) => PolicyPackage): RunSession {
  let session = startRun(config)
  while (session.outcome.status === 'active') {
    let pkg = choose(session)
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const result = submitMeeting(session, pkg)
      if (result.ok) {
        session = result.session
        break
      }
      const bad = new Set(result.validation.rejections.map((r) => r.instrument))
      pkg = { ...pkg, actions: pkg.actions.filter((a) => !bad.has(a.instrument)) }
      if (bad.has(null)) pkg = { actions: pkg.actions, communication: null }
      if (attempt === 5) throw new Error(result.validation.rejections.map((r) => r.message).join(' '))
    }
  }
  return session
}

for (const chapter of CHAPTERS) {
  if (chapter.scenario === null) continue
  console.log(`\n${chapter.title} (${chapter.scenario})`)
  for (const [name, architecture] of Object.entries(BUILDS)) {
    for (const play of ['competent', 'passive', 'hawk', 'hawk+tpi'] as const) {
      const rows = SEEDS.map((seed) => {
        const config = createRunConfig({
          institution: 'ecb',
          difficulty: 'medium',
          seed,
          simulationVersion: SIMULATION_VERSION,
          scenario: chapter.scenario,
          opening: false,
          architecture,
        })
        const session = playScenario(config, (s) =>
          play === 'competent'
            ? toolkitPackage(s, 'ecb', s.state.config.difficulty)
            : play === 'passive'
              ? { actions: [], communication: null }
              : {
                  // A hawk: fifty points a meeting until the rate reaches 4 %,
                  // with or without the transmission instrument switched on.
                  actions: [
                    ...(s.state.stance.targetRate < 4 ? [{ instrument: 'policy_rate' as const, magnitude: 50 }] : []),
                    ...(play === 'hawk+tpi' && s.state.meetingIndex === 0 ? [{ instrument: 'transmission_protection' as const, magnitude: 1 }] : []),
                  ],
                  communication: null,
                },
        )
        const figures = campaignFigures(session.state, architecture)
        return { score: bankedTotal(session.state).total, ...figures, status: session.outcome.status }
      })
      const mean = (f: (r: (typeof rows)[number]) => number) =>
        (rows.reduce((a, r) => a + f(r), 0) / rows.length).toFixed(1)
      console.log(
        `  ${name.padEnd(10)} ${play.padEnd(9)} score ${mean((r) => r.score)}  strained ${mean((r) => r.strained)}  worst ${mean((r) => r.worstSpread)}  sov ${rows[0]?.sovereignty}  ${rows.map((r) => r.status).join(',')}`,
      )
    }
  }
}
