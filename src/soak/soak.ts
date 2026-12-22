/**
 * The soak: play many mandates to their end and record everything they
 * produced — every event, ending, adviser, bulletin, achievement — and audit
 * every piece of text the game would put on a screen along the way.
 *
 * Lives outside `src/simulation/` because it reads the pure text builders of
 * `src/features/` too (the order line, the brief, the report, achievements):
 * those are what reach the player, and a soak that stopped at the engine's
 * edge would be the next entry in the journal's list of checks that covered
 * less than they claimed. Nothing here imports React.
 *
 * Two callers: `soak.test.ts` (a sample big enough to prove reachability, on
 * every `npm test`) and `run.ts` (thousands, by hand: `npx tsx src/soak/run.ts`).
 */
import type { Difficulty, Institution, RunConfig } from '../simulation/types/core.ts'
import type { PolicyAction, PolicyPackage } from '../simulation/types/policy.ts'
import type { ScenarioId } from '../simulation/types/scenario.ts'
import type { RunSession } from '../simulation/replay/replayRun.ts'
import { playRun } from '../simulation/replay/replayRun.ts'
import { validatePolicyPackage } from '../simulation/engine/applyPolicyPackage.ts'
import { createRunConfig } from '../simulation/engine/initialState.ts'
import { SIMULATION_VERSION } from '../simulation/version.ts'
import { toolkitPackage } from '../simulation/policy/toolkitRule.ts'
import { hashUnit } from '../simulation/rng/prng.ts'
import {
  COMMUNICATION_AVAILABILITY,
  availableInstruments,
  getInstrumentRange,
} from '../simulation/config/instruments.ts'
import { SCENARIOS, instrumentRangesFor, scenarioOf } from '../simulation/scenarios/scenarios.ts'
import { openDebate } from '../simulation/doctrines/debate.ts'
import { doctrineContext } from '../simulation/doctrines/doctrines.ts'
import { calculateScore } from '../simulation/scoring/calculateScore.ts'
import { buildTheStandard } from '../features/result/theStandard.ts'
import { theScore } from '../simulation/scoring/theScore.ts'
import { buildPressPage } from '../simulation/press/pressPage.ts'
import { orientation, aimLine } from '../simulation/explain/orientation.ts'
import { readMandate } from '../simulation/explain/mandate.ts'
import { liveShocks } from '../simulation/explain/liveShocks.ts'
import { revealedDispatches } from '../simulation/events/dispatches.ts'
import { readOrder } from '../features/meeting/order.ts'
import { meetingLine } from '../features/meeting/meetingLine.ts'
import { tenureLine } from '../features/meeting/tenureLine.ts'
import { readConsequence } from '../features/meeting/consequence.ts'
import { buildMandateReport } from '../features/result/report.ts'
import { earnedBy, type AchievementId } from '../features/records/achievements.ts'

export type PolicyName = 'competent' | 'passive' | 'stubborn' | 'dove' | 'chaos' | 'max_tight' | 'max_loose' | 'keeper'
/**
 * The chairs. `max_tight` and `max_loose` are wreckers: the dial at its limit
 * every meeting, in one direction. They exist because some endings are only
 * reachable by policy that bad, and "reachable" has to mean reachable by some
 * player, not by the median one. `keeper` is the competent chair who also
 * publishes a binding path one step ahead of its own move and then walks it —
 * the only chair that can keep a promise, so the only one that can earn the
 * achievement for keeping them.
 */
export const POLICIES: readonly PolicyName[] = ['competent', 'passive', 'stubborn', 'dove', 'chaos', 'max_tight', 'max_loose', 'keeper']

export interface Bucket {
  readonly institution: Institution
  readonly difficulty: Difficulty
  readonly scenario: ScenarioId | null
}

export function allBuckets(): readonly Bucket[] {
  const out: Bucket[] = []
  for (const institution of ['fed', 'ecb'] as const) {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      out.push({ institution, difficulty, scenario: null })
    }
  }
  for (const scenario of SCENARIOS) {
    out.push({ institution: scenario.institution, difficulty: scenario.rules, scenario: scenario.id })
  }
  return out
}

export function bucketName(bucket: Bucket): string {
  return bucket.scenario ?? `${bucket.institution}/${bucket.difficulty}`
}

/** One defect found in the text or numbers of one meeting. */
export interface Defect {
  readonly where: string
  readonly path: string
  readonly value: string
}

export interface SoakTally {
  mandates: number
  meetings: number
  readonly events: Map<string, number>
  readonly endings: Map<string, number>
  /** `bucket: ending` — where each ending happens, not only whether. */
  readonly endingsByBucket: Map<string, number>
  readonly speakers: Map<string, number>
  readonly bulletins: Map<string, number>
  readonly cheers: Map<string, number>
  readonly achievements: Map<string, number>
  readonly orderKinds: Map<string, number>
  readonly defects: Defect[]
  readonly crashes: { where: string; message: string }[]
}

export function emptyTally(): SoakTally {
  return {
    mandates: 0,
    meetings: 0,
    events: new Map(),
    endings: new Map(),
    endingsByBucket: new Map(),
    speakers: new Map(),
    bulletins: new Map(),
    cheers: new Map(),
    achievements: new Map(),
    orderKinds: new Map(),
    defects: [],
    crashes: [],
  }
}

function bump(map: Map<string, number>, key: string): void {
  map.set(key, (map.get(key) ?? 0) + 1)
}

/** Strings that must never reach a screen. */
const POISON = /\bundefined\b|\bNaN\b|\bInfinity\b|\[object |\bnull\b(?! hypothesis)/

/** Keys whose empty string is meaningful rather than missing. */
const EMPTY_OK = new Set(['article', 'suffix', 'prefix', 'unit', 'sign', 'short'])

/**
 * Walk any value and report poisoned strings and non-finite numbers.
 * Functions are skipped; cycles are guarded.
 */
export function auditValue(
  value: unknown,
  where: string,
  out: Defect[],
  path = '$',
  seen = new WeakSet<object>(),
  depth = 0,
): void {
  if (out.length > 200 || depth > 12) return
  if (typeof value === 'string') {
    if (POISON.test(value)) out.push({ where, path, value: value.slice(0, 160) })
    else if (value.trim() === '' && value !== '') out.push({ where, path, value: '(blank)' })
    return
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) out.push({ where, path, value: String(value) })
    return
  }
  if (value === null || typeof value !== 'object') return
  if (seen.has(value)) return
  seen.add(value)
  if (Array.isArray(value)) {
    value.forEach((item, index) => auditValue(item, where, out, `${path}[${index}]`, seen, depth + 1))
    return
  }
  if (value instanceof Map || value instanceof Set) return
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'function') continue
    if (item === '' && !EMPTY_OK.has(key) && /text|line|title|headline|label|body|sentence|name|note|newswire/i.test(key)) {
      out.push({ where, path: `${path}.${key}`, value: '(empty)' })
      continue
    }
    auditValue(item, where, out, `${path}.${key}`, seen, depth + 1)
  }
}

function unit(seed: string, meeting: number, salt: string): number {
  return hashUnit(`${seed}|${meeting}|${salt}`)
}

function pick<T>(items: readonly T[], u: number): T {
  return items[Math.min(items.length - 1, Math.floor(u * items.length))]
}

/** A random but seeded chair: every instrument, every channel, calls and answers. */
function chaosPackage(session: RunSession, config: RunConfig, seed: string): PolicyPackage {
  const meeting = session.state.meetingIndex
  const scenario = scenarioOf(config)
  const instruments = availableInstruments(
    config.institution,
    config.difficulty,
    scenario?.withheldInstruments ?? [],
  )
  const actions: PolicyAction[] = []
  for (const instrument of instruments) {
    if (unit(seed, meeting, `use-${instrument.id}`) > 0.45) continue
    const range = getInstrumentRange(instrument, config.difficulty, instrumentRangesFor(config))
    const steps = Math.floor((range.max - range.min) / range.increment)
    const magnitude = range.min + Math.floor(unit(seed, meeting, `mag-${instrument.id}`) * (steps + 1)) * range.increment
    actions.push({ instrument: instrument.id, magnitude })
  }
  const availability = COMMUNICATION_AVAILABILITY[config.difficulty]
  const speaks = unit(seed, meeting, 'speak') < 0.6
  return {
    actions,
    communication: speaks
      ? {
          tone: pick(['hawkish', 'neutral', 'dovish', 'reassuring', 'alarmed'] as const, unit(seed, meeting, 'tone')),
          emphasis: pick(
            ['inflation', 'employment', 'growth', 'financial_stability', 'uncertainty', 'data_dependence'] as const,
            unit(seed, meeting, 'emph'),
          ),
          commitment: pick(availability.commitments, unit(seed, meeting, 'commit')),
          channel: pick(availability.channels, unit(seed, meeting, 'chan')),
        }
      : null,
    call:
      unit(seed, meeting, 'call') < 0.25
        ? {
            centre: Math.round((1 + 4 * unit(seed, meeting, 'centre')) * 10) / 10,
            band: pick(['wide', 'even', 'tight'] as const, unit(seed, meeting, 'band')),
          }
        : null,
    demandResponse: pick(['yield', 'resist', null] as const, unit(seed, meeting, 'demand')),
    procedure:
      unit(seed, meeting, 'proc') < 0.1 ? pick(['rate_target', 'reserve_target'] as const, unit(seed, meeting, 'pp')) : null,
  }
}

/**
 * What the chair wants, made legal the way the desk would: a rejected action
 * is dropped (the dial stops at its floor), and a package still refused after
 * that keeps only its words. The chairs are crude on purpose; the engine's
 * refusals are correct and not what this soak is looking for.
 */
export function chairPackage(policy: PolicyName, session: RunSession, config: RunConfig, seed: string): PolicyPackage {
  const wanted = want(policy, session, config, seed)
  let validation = validatePolicyPackage(session.state, wanted)
  if (validation.ok) return wanted
  const refused = new Set(validation.rejections.map((r) => r.instrument))
  const trimmed: PolicyPackage = { ...wanted, actions: wanted.actions.filter((a) => !refused.has(a.instrument)) }
  validation = validatePolicyPackage(session.state, trimmed)
  if (validation.ok) return trimmed
  return { actions: [], communication: null }
}

function want(policy: PolicyName, session: RunSession, config: RunConfig, seed: string): PolicyPackage {
  switch (policy) {
    case 'competent':
      return toolkitPackage(session, config.institution, config.difficulty)
    case 'passive':
      return { actions: [], communication: null }
    case 'stubborn':
      return { actions: [{ instrument: 'policy_rate', magnitude: 50 }], communication: null }
    case 'dove':
      return { actions: [{ instrument: 'policy_rate', magnitude: -50 }], communication: null }
    case 'chaos':
      return chaosPackage(session, config, seed)
    case 'keeper': {
      const base = toolkitPackage(session, config.institution, config.difficulty)
      const guides = availableInstruments(config.institution, config.difficulty, scenarioOf(config)?.withheldInstruments ?? [])
        .some((i) => i.id === 'forward_guidance')
      if (!guides) return base
      const move = base.actions.find((a) => a.instrument === 'policy_rate')?.magnitude ?? 0
      return {
        ...base,
        actions: [
          ...base.actions.filter((a) => a.instrument !== 'forward_guidance'),
          { instrument: 'forward_guidance', magnitude: Math.max(-200, Math.min(200, move)) },
        ],
        communication: {
          tone: move > 0 ? 'hawkish' : move < 0 ? 'dovish' : 'neutral',
          emphasis: 'inflation',
          // Binds itself only to a real step. Since the promise horizon runs
          // in the economy's own time (`guidanceHorizonFor`: three meetings
          // on medium), a path bound at every small move came due mid-turn and
          // every keeper broke one; a careful chair leans, unbound, on drift.
          commitment: Math.abs(move) >= 50 ? 'conditional_path' : 'weak_bias',
          channel: 'statement',
        },
        // The keeper keeps the institution too, out loud (QUESTIONS #77):
        // "Held the line" needs a refusal made, and no chair here made one.
        demandResponse: 'resist',
      }
    }
    case 'max_tight':
    case 'max_loose': {
      const rate = availableInstruments(config.institution, config.difficulty, scenarioOf(config)?.withheldInstruments ?? [])
        .find((i) => i.id === 'policy_rate')
      if (!rate) return { actions: [], communication: null }
      const range = getInstrumentRange(rate, config.difficulty, instrumentRangesFor(config))
      return {
        actions: [{ instrument: 'policy_rate', magnitude: policy === 'max_tight' ? range.max : range.min }],
        communication: null,
      }
    }
  }
}

/** Audit everything one meeting puts on a screen. */
function auditMeeting(session: RunSession, where: string, tally: SoakTally): void {
  const config = session.state.config
  const defects = tally.defects
  const order = readOrder(session)
  bump(tally.orderKinds, (order as { kind?: string }).kind ?? 'order')
  auditValue(order, `${where} order`, defects)
  auditValue(meetingLine(session), `${where} meetingLine`, defects)
  auditValue(tenureLine(session), `${where} tenureLine`, defects)
  for (const move of [-50, 0, 50]) auditValue(readConsequence(session, move), `${where} consequence`, defects)
  auditValue(session.newswire, `${where} newswire`, defects)
  auditValue(session.clues, `${where} clues`, defects)
  auditValue(session.bulletin, `${where} bulletin`, defects)
  auditValue(session.cheer, `${where} cheer`, defects)
  auditValue(session.majorEvent, `${where} majorEvent`, defects)
  auditValue(session.vote, `${where} vote`, defects)
  auditValue(readMandate(session.state.latent, config), `${where} mandate`, defects)
  auditValue(liveShocks(session.state), `${where} liveShocks`, defects)
  auditValue(revealedDispatches(session.state.eventLog, session.state.meetingIndex), `${where} dispatches`, defects)
  auditValue(session.state.latent, `${where} latent`, defects)
  auditValue(session.observation, `${where} observation`, defects)
  if (session.bulletin) bump(tally.bulletins, session.bulletin.kind)
  if (session.cheer) bump(tally.cheers, session.cheer.kind)
  auditValue(
    buildPressPage({
      state: session.state,
      observation: session.observation,
      newswire: session.newswire,
      majorEvent: session.majorEvent,
      minorEvents: session.minorEvents,
    }),
    `${where} press`,
    defects,
  )

  const debate = openDebate(
    doctrineContext({
      observation: session.observation,
      institution: config.institution,
      currentRate: session.state.stance.targetRate,
      lastMove: 0,
      meetingIndex: session.state.meetingIndex,
      maxMove: 150,
    }),
  )
  for (const speaker of debate.speakers) bump(tally.speakers, speaker.doctrine.id)
  auditValue(debate.speakers, `${where} debate`, defects)
}

export interface SoakOptions {
  readonly buckets?: readonly Bucket[]
  readonly policies?: readonly PolicyName[]
  readonly seeds: number
  readonly seedPrefix?: string
  /** Audit text every meeting (slow) or only at the end. */
  readonly auditEveryMeeting?: boolean
}

export function soak(options: SoakOptions, tally: SoakTally = emptyTally()): SoakTally {
  const buckets = options.buckets ?? allBuckets()
  const policies = options.policies ?? POLICIES
  const prefix = options.seedPrefix ?? 'soak'
  const scenariosCompleted = new Set<string>()
  for (const bucket of buckets) {
    for (const policy of policies) {
      for (let index = 0; index < options.seeds; index += 1) {
        const seed = `${prefix}-${policy}-${index}`
        const where = `${bucketName(bucket)} ${policy} ${seed}`
        try {
          const config = createRunConfig({
            institution: bucket.institution,
            difficulty: bucket.difficulty,
            seed,
            simulationVersion: SIMULATION_VERSION,
            scenario: bucket.scenario ?? undefined,
          })
          auditValue(orientation(config), `${where} orientation`, tally.defects)
          auditValue(aimLine(config), `${where} aimLine`, tally.defects)
          const session = playRun(config, (current) => {
            tally.meetings += 1
            if (options.auditEveryMeeting !== false) {
              auditMeeting(current, `${where} m${current.state.meetingIndex}`, tally)
            }
            return chairPackage(policy, current, config, seed)
          })
          tally.mandates += 1
          const outcome = session.outcome
          bump(tally.endings, outcome.triggered ?? 'mandate_completed')
          bump(tally.endingsByBucket, `${bucketName(bucket)}: ${outcome.triggered ?? 'mandate_completed'}`)
          for (const record of session.state.eventLog) bump(tally.events, record.eventId)

          // The end of the run: the report, the press of the last meeting, the
          // score and what it earned.
          const score = calculateScore(session.state, outcome)
          auditValue(score, `${where} score`, tally.defects)
          auditValue(theScore(session.state), `${where} theScore`, tally.defects)
          auditValue(buildMandateReport(session.state, outcome, score), `${where} report`, tally.defects)
          auditMeeting(session, `${where} final`, tally)
          const banked = theScore(session.state).total
          const id = outcome.triggered ?? 'mandate_completed'
          if (bucket.scenario && (id === 'mandate_completed')) scenariosCompleted.add(bucket.scenario)
          const earned = earnedBy({
            state: session.state,
            decisions: session.decisions,
            score,
            banked,
            outcome: id,
            // As ResultPage computes it, from the same comparison.
            beatTheStandard: (() => {
              const standard = buildTheStandard(session, score)
              return standard !== null && banked > standard.replay.banked
            })(),
            scenariosCompleted,
          })
          for (const achievement of earned) bump(tally.achievements, achievement)
        } catch (error) {
          tally.crashes.push({ where, message: error instanceof Error ? `${error.message}\n${error.stack?.split('\n').slice(1, 4).join('\n')}` : String(error) })
        }
      }
    }
  }
  return tally
}

export type { AchievementId }
