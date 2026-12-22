/**
 * Credibility and trust lost to energy, and the explained look-through
 * (QUESTIONS #77).
 *
 * Round 11: "Credibility · fair, falling: energy keeps inflation off target",
 * "Public trust · critical: energy prices", "Reappointment · below the bar",
 * "dismissal: watch", all while inflation without energy sat on target. This
 * plays the competent toolkit chair twice on the same seeds: as before, and
 * explaining the energy shock whenever the cockpit offers the key
 * (`toolOffers`, 'explain'). Prints mean credibility and public trust over
 * the meetings energy lifted headline by a point or more, the lowest trust,
 * the Fed hearing's pass rate at meeting 32, the mandates lost, and the
 * share of meetings the key was offered.
 *
 * Run with: npx tsx src/simulation/dev/energyTrust.ts [seeds]
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import { toolOffers } from '../policy/toolOffers.ts'
import type { Difficulty, Institution } from '../types/core.ts'
import type { PolicyPackage } from '../types/policy.ts'

const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2)
const SEEDS = Number(argv[0] ?? 16)
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)

function play(institution: Institution, difficulty: Difficulty, seed: string, explain: boolean, scenario: string | null = null) {
  let session: RunSession = startRun(createRunConfig({ institution, difficulty, seed, simulationVersion: SIMULATION_VERSION, ...(scenario === null ? {} : { scenario: scenario as never }) }))
  const cred: number[] = []
  const trust: number[] = []
  let offered = 0
  let meetings = 0
  let hearing: boolean | null = null
  for (let m = 0; m < 64 && session.outcome.status === 'active'; m += 1) {
    let pkg: PolicyPackage = toolkitPackage(session, institution, difficulty)
    const offer = toolOffers(session, 0).find((o) => o.id === 'explain')
    if (offer !== undefined) offered += 1
    if (explain && offer !== undefined) pkg = { ...pkg, communication: offer.communication }
    const r = submitMeeting(session, pkg)
    if (!r.ok) break
    session = r.session
    meetings += 1
    const l = session.state.latent
    if (l.inflationHeadline - l.inflationCore >= 1) {
      cred.push(l.credibility)
      trust.push(l.publicTrust)
    }
    if (session.state.meetingIndex === 33 && hearing === null) hearing = session.outcome.status === 'active'
  }
  return { cred, trust, offered, meetings, lost: session.outcome.status === 'failed' ? (session.outcome.triggered ?? 'failed') : null, hearing }
}

const buckets: [Institution, Difficulty, string | null][] = [['fed', 'medium', null], ['ecb', 'medium', null], ['fed', 'hard', null], ['ecb', 'medium', 'transitory_ecb_2021'], ['fed', 'medium', 'transitory_fed_2021']]
for (const [institution, difficulty, scenario] of buckets) {
  for (const explain of [false, true]) {
    const cred: number[] = []
    const trust: number[] = []
    const minTrust: number[] = []
    let offered = 0
    let meetings = 0
    const lost: string[] = []
    let heard = 0
    let passed = 0
    for (let s = 0; s < (scenario === null ? SEEDS : 8); s += 1) {
      const r = play(institution, difficulty, `trust-${s}`, explain, scenario)
      cred.push(...r.cred)
      trust.push(...r.trust)
      if (r.trust.length > 0) minTrust.push(Math.min(...r.trust))
      offered += r.offered
      meetings += r.meetings
      if (r.lost !== null) lost.push(r.lost)
      if (r.hearing !== null) {
        heard += 1
        if (r.hearing) passed += 1
      }
    }
    console.log(`${institution}/${difficulty}${scenario === null ? '' : ` ${scenario}`} ${explain ? 'explains' : 'silent  '}: energy meetings ${cred.length}, credibility ${mean(cred).toFixed(1)}, trust ${mean(trust).toFixed(1)}, lowest trust ${mean(minTrust).toFixed(1)}; offered at ${offered}/${meetings} meetings; hearing ${passed}/${heard}; lost ${lost.length} ${lost.join(',')}`)
  }
}
