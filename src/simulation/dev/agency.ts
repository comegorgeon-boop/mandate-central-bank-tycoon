/**
 * Agency in a mandate, measured (QUESTIONS #60).
 *
 * For each mandate, played by a chair who presses "Do it" (the tutor on easy,
 * the toolkit rule elsewhere), counts the meetings where the cockpit offers
 * a real choice beyond the rate:
 *  - before: only the order line's armed remedy (`leadingOrder(...).early`);
 *  - after: that, or a tool key (`toolOffers`), or a decisive fork.
 * Then plays the same seeds taking every key offered, and reports what the
 * keys changed (banked score, endings), and how far apart a fork's three
 * outcomes land.
 *
 * Run with: npx tsx src/simulation/dev/agency.ts [seeds] [bucket,...]
 *   e.g. npx tsx src/simulation/dev/agency.ts 12 fed/easy,ecb/easy,fed/medium
 */
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { startRun, submitMeeting, type RunSession } from '../replay/replayRun.ts'
import { tutorAdvice } from '../policy/tutor.ts'
import { toolkitPackage } from '../policy/toolkitRule.ts'
import { decisiveFork, toolOffers } from '../policy/toolOffers.ts'
import { theScore } from '../scoring/theScore.ts'
import { leadingOrder } from '../../features/meeting/order.ts'
import type { Difficulty, Institution } from '../types/core.ts'
import type { PolicyAction, PolicyPackage } from '../types/policy.ts'

const process = (globalThis as unknown as { process: { argv: string[] } }).process
const SEEDS = Number(process.argv[2] ?? 8)
const BUCKETS = (process.argv[3] ?? 'fed/easy,ecb/easy,fed/medium,ecb/medium').split(',')
const NAMED = ['DZGZ-D7BD']

function decide(session: RunSession): PolicyPackage {
  const { institution, difficulty } = session.state.config
  return tutorAdvice(session)?.pkg ?? toolkitPackage(session, institution, difficulty)
}

/** The instruments a key can carry: the screen's "Do it" moves them only where a key shows. */
const KEYED = new Set(['discount_window', 'swap_lines', 'asset_purchases', 'targeted_refinancing', 'transmission_protection', 'forward_guidance', 'balance_sheet_runoff'])

function rateOf(pkg: PolicyPackage): number {
  return pkg.actions.find((action) => action.instrument === 'policy_rate')?.magnitude ?? 0
}

function merge(pkg: PolicyPackage, actions: readonly PolicyAction[], communication: PolicyPackage['communication']): PolicyPackage {
  const ids = new Set(actions.map((action) => action.instrument))
  return { actions: [...pkg.actions.filter((action) => !ids.has(action.instrument)), ...actions], communication: communication ?? pkg.communication }
}

interface Tally {
  meetings: number
  holds: number
  before: number
  after: number
  holdBefore: number
  holdAfter: number
  forks: number
  forkSpread: number[]
  offered: Map<string, number>
}

function play(institution: Institution, difficulty: Difficulty, seed: string, takeKeys: boolean, tally: Tally | null): { banked: number; ending: string; meetings: number } {
  let session = startRun(createRunConfig({ institution, difficulty, seed, simulationVersion: SIMULATION_VERSION }))
  for (let meeting = 0; meeting < 64 && session.outcome.status === 'active'; meeting += 1) {
    let pkg = decide(session)
    const move = rateOf(pkg)
    const carried = pkg.actions.filter((action) => action.instrument !== 'policy_rate')
    const offers = toolOffers(session, move, carried)
    const fork = decisiveFork(session, move)
    if (tally !== null) {
      const tutor = tutorAdvice(session)
      const { early } = leadingOrder(session, tutor)
      const hold = move === 0
      const before = early.length > 0
      const after = before || offers.length > 0 || fork !== null
      tally.meetings += 1
      if (hold) tally.holds += 1
      if (before) tally.before += 1
      if (after) tally.after += 1
      if (hold && before) tally.holdBefore += 1
      if (hold && after) tally.holdAfter += 1
      for (const offer of offers) tally.offered.set(offer.id, (tally.offered.get(offer.id) ?? 0) + 1)
      if (fork !== null) {
        tally.forks += 1
        const outcomes = fork.options.map((option) => option.outcome)
        tally.forkSpread.push(Math.max(...outcomes) - Math.min(...outcomes))
      }
    }
    // "Do it" as the screen builds it (`followWithKeys`): the tutor's tools
    // only where a key or the fork shows them, armed by default.
    const shown = new Set([...offers.flatMap((o) => o.actions), ...(fork?.options.flatMap((o) => o.actions) ?? [])].map((a) => a.instrument))
    pkg = { ...pkg, actions: pkg.actions.filter((action) => !KEYED.has(action.instrument) || shown.has(action.instrument)) }
    if (fork !== null) pkg = { ...pkg, actions: pkg.actions.filter((action) => !fork.options.some((o) => o.actions.some((a) => a.instrument === action.instrument))) }
    if (takeKeys) {
      for (const offer of offers) pkg = merge(pkg, offer.actions, offer.communication)
      if (fork !== null) pkg = merge(pkg, fork.options[0]!.actions, null)
    }
    const result = submitMeeting(session, pkg)
    if (!result.ok) break
    session = result.session
  }
  return { banked: theScore(session.state).total, ending: session.outcome.triggered ?? session.outcome.status, meetings: session.state.meetingIndex }
}

function seedsFor(): readonly string[] {
  return [...NAMED, ...Array.from({ length: SEEDS }, (_, i) => `AGENCY-${i}`)]
}

for (const bucket of BUCKETS) {
  const [institution, difficulty] = bucket.split('/') as [Institution, Difficulty]
  const tally: Tally = { meetings: 0, holds: 0, before: 0, after: 0, holdBefore: 0, holdAfter: 0, forks: 0, forkSpread: [], offered: new Map() }
  let bankedDoIt = 0
  let bankedKeys = 0
  const endingsDoIt = new Map<string, number>()
  const endingsKeys = new Map<string, number>()
  for (const seed of seedsFor()) {
    const a = play(institution, difficulty, seed, false, tally)
    const b = play(institution, difficulty, seed, true, null)
    bankedDoIt += a.banked
    bankedKeys += b.banked
    endingsDoIt.set(a.ending, (endingsDoIt.get(a.ending) ?? 0) + 1)
    endingsKeys.set(b.ending, (endingsKeys.get(b.ending) ?? 0) + 1)
    if (seed === 'DZGZ-D7BD') console.log(`${bucket} DZGZ-D7BD: ${a.meetings} meetings, ${a.ending} (${Math.round(a.banked)}); taking every key: ${b.meetings}, ${b.ending} (${Math.round(b.banked)})`)
  }
  const n = seedsFor().length
  const spread = tally.forkSpread.length === 0 ? '—' : (tally.forkSpread.reduce((s, x) => s + x, 0) / tally.forkSpread.length).toFixed(1)
  console.log(
    `${bucket.padEnd(11)} meetings ${tally.meetings}, rate held at ${tally.holds}. A choice beyond the rate: before ${tally.before}, after ${tally.after}. ` +
      `At held meetings: before ${tally.holdBefore}, after ${tally.holdAfter}. Forks ${tally.forks} (outcomes spread ${spread}). Keys: ${[...tally.offered].map(([id, c]) => `${id} ${c}`).join(', ')}`,
  )
  console.log(
    `            banked, mean of ${n}: "Do it" ${Math.round(bankedDoIt / n)}, taking every key ${Math.round(bankedKeys / n)}. Endings: ${[...endingsDoIt].map(([k, v]) => `${k} ${v}`).join(', ')} | with keys: ${[...endingsKeys].map(([k, v]) => `${k} ${v}`).join(', ')}`,
  )
}
