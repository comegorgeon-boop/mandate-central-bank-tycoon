import {
  decodeArchitecture,
  encodeArchitecture,
  type Architecture,
} from '../euro/architecture.ts'
import type { Difficulty, GameMode, Institution, RunConfig } from '../types/core.ts'
import type {
  CommunicationChannel,
  CommunicationChoice,
  CommunicationCommitment,
  CommunicationEmphasis,
  CommunicationTone,
  InstrumentId,
  Pledge,
  PolicyAction,
  PolicyPackage,
} from '../types/policy.ts'
import type { CallBand } from '../policy/forecastCall.ts'
import type { DemandResponse } from '../politics/demands.ts'
import type { OperatingProcedure, ScenarioId } from '../types/scenario.ts'
import { tenureHorizon } from '../config/tenure.ts'
import { getDifficulty } from '../config/difficulty.ts'
import { getInstrument } from '../config/instruments.ts'
import { SCENARIOS } from '../scenarios/scenarios.ts'
import { createRunConfig } from '../engine/initialState.ts'

/** On the wire, "this run is not a scenario". */
const NO_SCENARIO = '-'

const SCENARIO_IDS: readonly string[] = SCENARIOS.map((scenario) => scenario.id)

/**
 * Compact, validated serialisation of a run's decisions.
 *
 * A run is fully reproducible from its simulation version, seed, institution,
 * difficulty and the ordered list of decisions, so that is exactly what this
 * encodes — and nothing else. No state, no results, no personal data.
 *
 * Everything that comes back in is validated before use. A log is untrusted
 * input: it may have been hand-edited, truncated, or produced by a different
 * engine version.
 */

export interface DecisionLogEntry {
  readonly meetingIndex: number
  readonly package: PolicyPackage
}

export interface DecisionLog {
  readonly simulationVersion: string
  readonly institution: Institution
  readonly difficulty: Difficulty
  readonly mode: GameMode
  /**
   * The historical scenario, if the run is one.
   *
   * Carried because a scenario run is not reproducible without it: the
   * opening state is the scenario's sourced table rather than a seeded draw,
   * so a log that recorded only the seed would replay a different economy.
   * `-` on the wire when there is none.
   */
  readonly scenario: ScenarioId | null
  readonly seed: string
  readonly decisions: readonly DecisionLogEntry[]
  /** See `RunConfig.opening`. Encoded in the optional ninth field. */
  readonly opening?: false
  /** See `RunConfig.architecture`. Encoded in the optional ninth field. */
  readonly architecture?: Architecture
}

export type DecodeResult =
  | { readonly ok: true; readonly log: DecisionLog }
  | { readonly ok: false; readonly error: string }

// Bumped from MCBT1 when the scenario field was added. An MCBT1 log cannot
// be read as an MCBT2 one — it is a field short — and rejecting it is correct:
// this build stores nothing, so there are no old logs to migrate.
const FORMAT_TAG = 'MCBT2'
const FIELD_SEPARATOR = '~'
/**
 * The ninth field: a comma-separated list of options, present only when one
 * applies. `full` — this mandate skipped the opening; `a` followed by four
 * digits — the euro-area architecture it was played under.
 */
const FULL_DESK = 'full'
const ARCHITECTURE_PREFIX = 'a'
const OPTION_SEPARATOR = ','

function encodeOptions(log: {
  readonly opening?: false
  readonly architecture?: Architecture
}): string[] {
  const options = [
    ...(log.opening === false ? [FULL_DESK] : []),
    ...(log.architecture === undefined
      ? []
      : [ARCHITECTURE_PREFIX + encodeArchitecture(log.architecture)]),
  ]
  return options.length === 0 ? [] : [options.join(OPTION_SEPARATOR)]
}

function decodeOptions(
  raw: string,
): { readonly opening?: false; readonly architecture?: Architecture } | null {
  let opening: false | undefined
  let architecture: Architecture | undefined
  for (const option of raw.split(OPTION_SEPARATOR)) {
    if (option === FULL_DESK && opening === undefined) {
      opening = false
    } else if (option.startsWith(ARCHITECTURE_PREFIX) && architecture === undefined) {
      const decoded = decodeArchitecture(option.slice(ARCHITECTURE_PREFIX.length))
      if (decoded === null) return null
      architecture = decoded
    } else {
      return null
    }
  }
  return {
    ...(opening === false ? { opening } : {}),
    ...(architecture === undefined ? {} : { architecture }),
  }
}
const MEETING_SEPARATOR = '|'
const ACTION_SEPARATOR = ';'
const COMMUNICATION_PREFIX = '!'
/** Marks the one-off operating-procedure decision inside a meeting slot. */
const PROCEDURE_PREFIX = '@'
const COMMUNICATION_SEPARATOR = '.'
/**
 * Marks the block of the package's smaller commitments — the forecast wager,
 * the answer to a government demand, the dated objective — at the very end
 * of a meeting slot, split off before anything else is read. They were
 * missing from the format: a saved run that used the wager or answered a
 * demand replayed as if it had not, and the credibility each one pays came
 * out different. A slot without them encodes exactly as before.
 */
const EXTRAS_PREFIX = '#'
const EXTRAS_SEPARATOR = '/'
const CALL_BANDS: readonly CallBand[] = ['wide', 'even', 'tight']

/**
 * Marks a meeting at which the committee deliberately decided nothing.
 *
 * An explicit hold is a decision and must survive the round trip. Without a
 * marker it would encode to an empty slot, decode as "no decision recorded",
 * and shift every later decision onto the wrong meeting during replay.
 */
const EMPTY_PACKAGE = '-'

/**
 * Percent-encodes a seed, including the characters `encodeURIComponent`
 * leaves alone. `~` in particular is a field separator here, so a seed
 * containing one would otherwise split the record apart.
 */
function encodeSeed(seed: string): string {
  return encodeURIComponent(seed).replace(
    /[~!.*'()]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  )
}

/** Short codes keep challenge strings and saved logs small. */
const INSTRUMENT_CODES: Readonly<Record<InstrumentId, string>> = {
  policy_rate: 'pr',
  asset_purchases: 'ap',
  balance_sheet_runoff: 'ro',
  forward_guidance: 'fg',
  iorb_spread: 'io',
  discount_window: 'dw',
  reverse_repo: 'rr',
  swap_lines: 'sl',
  deposit_facility_spread: 'df',
  minimum_reserves: 'mr',
  targeted_refinancing: 'tr',
  transmission_protection: 'tp',
}

const CODE_TO_INSTRUMENT = new Map<string, InstrumentId>(
  (Object.entries(INSTRUMENT_CODES) as [InstrumentId, string][]).map(
    ([id, code]) => [code, id],
  ),
)

const TONES: readonly CommunicationTone[] = [
  'hawkish',
  'neutral',
  'dovish',
  'reassuring',
  'alarmed',
]
const EMPHASES: readonly CommunicationEmphasis[] = [
  'inflation',
  'employment',
  'growth',
  'financial_stability',
  'uncertainty',
  'data_dependence',
  'energy',
]
const COMMITMENTS: readonly CommunicationCommitment[] = [
  'none',
  'weak_bias',
  'conditional_path',
  'strong_commitment',
]
const CHANNELS: readonly CommunicationChannel[] = [
  'statement',
  'press_conference',
  'speech',
  'social_post',
]

const INSTITUTIONS: readonly Institution[] = ['fed', 'ecb']
const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard']
const MODES: readonly GameMode[] = ['fictional', 'historical', 'alternate_history']

function encodeCommunication(communication: CommunicationChoice): string {
  return [
    TONES.indexOf(communication.tone),
    EMPHASES.indexOf(communication.emphasis),
    COMMITMENTS.indexOf(communication.commitment),
    CHANNELS.indexOf(communication.channel),
  ].join(COMMUNICATION_SEPARATOR)
}

function encodePackage(pkg: PolicyPackage): string {
  const actions = pkg.actions
    .map((action) => `${INSTRUMENT_CODES[action.instrument] ?? action.instrument}=${action.magnitude}`)
    .join(ACTION_SEPARATOR)
  const communication = pkg.communication
    ? COMMUNICATION_PREFIX + encodeCommunication(pkg.communication)
    : ''
  // Last, so the two optional blocks can be split off in a fixed order.
  const procedure =
    pkg.procedure == null ? '' : PROCEDURE_PREFIX + (pkg.procedure === 'reserve_target' ? 'r' : 't')
  const extras: string[] = []
  if (pkg.call != null) extras.push(`c${pkg.call.centre}:${CALL_BANDS.indexOf(pkg.call.band)}`)
  if (pkg.demandResponse != null) extras.push(pkg.demandResponse === 'yield' ? 'dy' : 'dr')
  if (pkg.pledge != null) extras.push(`p${pkg.pledge.by}:${pkg.pledge.within}`)
  const tail = extras.length === 0 ? '' : EXTRAS_PREFIX + extras.join(EXTRAS_SEPARATOR)
  const encoded = actions + communication + procedure + tail
  return encoded.length === 0 ? EMPTY_PACKAGE : encoded
}

type Extras = Pick<PolicyPackage, 'call' | 'demandResponse' | 'pledge'>

function decodeExtras(raw: string): Extras | null {
  const extras: { call?: PolicyPackage['call']; demandResponse?: DemandResponse; pledge?: Pledge } = {}
  for (const item of raw.split(EXTRAS_SEPARATOR)) {
    const kind = item.charAt(0)
    const body = item.slice(1)
    if (kind === 'c' && extras.call === undefined) {
      const [centre, band] = body.split(':').map(Number)
      const named = CALL_BANDS[band ?? -1]
      if (!Number.isFinite(centre) || named === undefined) return null
      extras.call = { centre: centre as number, band: named }
    } else if (kind === 'd' && extras.demandResponse === undefined && (body === 'y' || body === 'r')) {
      extras.demandResponse = body === 'y' ? 'yield' : 'resist'
    } else if (kind === 'p' && extras.pledge === undefined) {
      const [by, within] = body.split(':').map(Number)
      if (!Number.isInteger(by) || !Number.isFinite(within)) return null
      extras.pledge = { by: by as number, within: within as number }
    } else {
      return null
    }
  }
  return extras
}

export function encodeDecisionLog(log: DecisionLog): string {
  // Decisions are stored densely by meeting index, so a skipped meeting
  // survives the round trip as an empty slot rather than shifting the rest.
  const meetingCount = log.decisions.reduce(
    (highest, entry) => Math.max(highest, entry.meetingIndex + 1),
    0,
  )
  const slots = new Array<string>(meetingCount).fill('')
  for (const entry of log.decisions) {
    slots[entry.meetingIndex] = encodePackage(entry.package)
  }

  return [
    FORMAT_TAG,
    log.simulationVersion,
    log.institution,
    log.difficulty,
    log.mode,
    log.scenario ?? NO_SCENARIO,
    encodeSeed(log.seed),
    slots.join(MEETING_SEPARATOR),
    // A ninth field only when an option applies, so every log written
    // before it existed still decodes, and still decodes to the same run.
    ...encodeOptions(log),
  ].join(FIELD_SEPARATOR)
}

function decodeCommunication(raw: string): CommunicationChoice | null {
  const parts = raw.split(COMMUNICATION_SEPARATOR)
  if (parts.length !== 4) return null

  const [tone, emphasis, commitment, channel] = parts.map((part) => Number(part))
  if (![tone, emphasis, commitment, channel].every(Number.isInteger)) return null

  const choice = {
    tone: TONES[tone],
    emphasis: EMPHASES[emphasis],
    commitment: COMMITMENTS[commitment],
    channel: CHANNELS[channel],
  }
  if (
    choice.tone === undefined ||
    choice.emphasis === undefined ||
    choice.commitment === undefined ||
    choice.channel === undefined
  ) {
    return null
  }
  return choice
}

function decodePackage(raw: string, meetingIndex: number): PolicyPackage | string {
  if (raw === EMPTY_PACKAGE) return { actions: [], communication: null }

  const extrasAt = raw.indexOf(EXTRAS_PREFIX)
  let extras: Extras = {}
  if (extrasAt >= 0) {
    const decoded = decodeExtras(raw.slice(extrasAt + 1))
    if (decoded === null) return `Meeting ${meetingIndex}: malformed commitments block.`
    extras = decoded
    raw = raw.slice(0, extrasAt)
  }

  const procedureAt = raw.indexOf(PROCEDURE_PREFIX)
  let procedure: OperatingProcedure | null = null
  if (procedureAt >= 0) {
    const code = raw.slice(procedureAt + 1)
    if (code !== 'r' && code !== 't') {
      return `Meeting ${meetingIndex}: malformed operating procedure "${code}".`
    }
    procedure = code === 'r' ? 'reserve_target' : 'rate_target'
    raw = raw.slice(0, procedureAt)
  }

  const communicationAt = raw.indexOf(COMMUNICATION_PREFIX)
  const actionsPart = communicationAt >= 0 ? raw.slice(0, communicationAt) : raw
  const communicationPart =
    communicationAt >= 0 ? raw.slice(communicationAt + 1) : null

  const actions: PolicyAction[] = []
  if (actionsPart.length > 0) {
    for (const chunk of actionsPart.split(ACTION_SEPARATOR)) {
      if (chunk.length === 0) continue
      const equals = chunk.indexOf('=')
      if (equals <= 0) return `Meeting ${meetingIndex}: malformed action "${chunk}".`

      const code = chunk.slice(0, equals)
      const instrument = CODE_TO_INSTRUMENT.get(code)
      if (!instrument || !getInstrument(instrument)) {
        return `Meeting ${meetingIndex}: unknown instrument code "${code}".`
      }

      const magnitude = Number(chunk.slice(equals + 1))
      if (!Number.isFinite(magnitude)) {
        return `Meeting ${meetingIndex}: non-finite magnitude for "${code}".`
      }

      actions.push({ instrument, magnitude })
    }
  }

  let communication: CommunicationChoice | null = null
  if (communicationPart !== null) {
    communication = decodeCommunication(communicationPart)
    if (communication === null) {
      return `Meeting ${meetingIndex}: malformed communication block.`
    }
  }

  return procedure === null
    ? { actions, communication, ...extras }
    : { actions, communication, procedure, ...extras }
}

/**
 * Parses an encoded log.
 *
 * Rejects rather than throws, and never returns a partially trusted object:
 * either every field validated, or the caller gets an error string it can
 * show the player.
 */
export function decodeDecisionLog(encoded: unknown): DecodeResult {
  if (typeof encoded !== 'string') {
    return { ok: false, error: 'A decision log must be a string.' }
  }
  if (encoded.length > 20000) {
    return { ok: false, error: 'Decision log is implausibly large.' }
  }

  const fields = encoded.split(FIELD_SEPARATOR)
  const options = fields.length === 9 ? decodeOptions(fields[8] ?? '') : {}
  if ((fields.length !== 8 && fields.length !== 9) || options === null) {
    return { ok: false, error: 'Decision log does not have the expected structure.' }
  }

  const [tag, simulationVersion, institution, difficulty, mode, scenario, seed, meetings] =
    fields

  if (tag !== FORMAT_TAG) {
    return { ok: false, error: `Unrecognised decision log format "${tag}".` }
  }
  if (simulationVersion.length === 0 || simulationVersion.length > 32) {
    return { ok: false, error: 'Missing or implausible simulation version.' }
  }
  if (!INSTITUTIONS.includes(institution as Institution)) {
    return { ok: false, error: `Unknown institution "${institution}".` }
  }
  if (!DIFFICULTIES.includes(difficulty as Difficulty)) {
    return { ok: false, error: `Unknown difficulty "${difficulty}".` }
  }
  if (!MODES.includes(mode as GameMode)) {
    return { ok: false, error: `Unknown game mode "${mode}".` }
  }
  if (scenario !== NO_SCENARIO && !SCENARIO_IDS.includes(scenario as ScenarioId)) {
    return { ok: false, error: `Unknown scenario "${scenario}".` }
  }

  let decodedSeed: string
  try {
    decodedSeed = decodeURIComponent(seed)
  } catch {
    return { ok: false, error: 'Seed is not valid percent-encoded text.' }
  }
  if (decodedSeed.length === 0 || decodedSeed.length > 128) {
    return { ok: false, error: 'Seed is missing or implausibly long.' }
  }

  const slots = meetings.length === 0 ? [] : meetings.split(MEETING_SEPARATOR)
  /*
   * The cap is the institution's tenure horizon, not the difficulty's length.
   *
   * Length stopped being a property of the difficulty when the structure
   * became survival — a Fed Chair term is four years whether the economy is
   * kind or not — and this check was the last place still asking the
   * difficulty how long a mandate is. The symptom was precise and extremely
   * misleading: a perfectly good ECB log of 40 meetings was rejected because
   * `MEETING_COUNT.medium` is 16, and the determinism round-trip test
   * reported that the engine could not reproduce its own run.
   */
  const limit = tenureHorizon(institution as Institution)
  if (slots.length > limit) {
    return {
      ok: false,
      error: `Decision log holds ${slots.length} meetings, more than the ${limit} a ${institution} tenure can run to.`,
    }
  }

  const decisions: DecisionLogEntry[] = []
  for (let index = 0; index < slots.length; index += 1) {
    if (slots[index].length === 0) continue
    const decoded = decodePackage(slots[index], index)
    if (typeof decoded === 'string') return { ok: false, error: decoded }
    decisions.push({ meetingIndex: index, package: decoded })
  }

  return {
    ok: true,
    log: {
      simulationVersion,
      institution: institution as Institution,
      difficulty: difficulty as Difficulty,
      mode: mode as GameMode,
      scenario: scenario === NO_SCENARIO ? null : (scenario as ScenarioId),
      seed: decodedSeed,
      decisions,
      ...options,
    },
  }
}

/** The RunConfig a decoded log describes. */
export function configFromLog(log: DecisionLog): RunConfig {
  if (log.scenario !== null) {
    // A scenario owns its institution, its rules and its length, so the log's
    // own fields are not consulted for any of them: rebuilding through
    // `createRunConfig` is the only way the two can never drift apart.
    return createRunConfig({
      institution: log.institution,
      difficulty: log.difficulty,
      seed: log.seed,
      simulationVersion: log.simulationVersion,
      scenario: log.scenario,
      ...(log.opening === false ? { opening: false as const } : {}),
      ...(log.architecture === undefined ? {} : { architecture: log.architecture }),
    })
  }
  return {
    simulationVersion: log.simulationVersion,
    institution: log.institution,
    difficulty: log.difficulty,
    seed: log.seed,
    mode: log.mode,
    // The horizon, matching `createRunConfig`. A log that rebuilt a different
    // horizon from the one the run was played under would replay a different
    // game — which is the one thing this module exists to make impossible.
    //
    // A tutorial keeps its own cap there (easy: 36), and so must it here: a
    // resumed easy mandate used to rebuild with the tenure horizon (64), so
    // every share-of-horizon term (the event generator's, the integrator's,
    // the tenure score) replayed a different game from the one played.
    meetingCount: getDifficulty(log.difficulty).tutorialGoal?.maxMeetings ?? tenureHorizon(log.institution),
    scenario: null,
    ...(log.opening === false ? { opening: false as const } : {}),
    ...(log.architecture === undefined ? {} : { architecture: log.architecture }),
  }
}

/**
 * A challenge code: the run setup with no decisions attached.
 *
 * Contains institution, difficulty, simulation version and seed, and nothing
 * else — no nickname, no score, no personal data.
 */
export function encodeChallenge(config: RunConfig): string {
  return encodeDecisionLog({
    simulationVersion: config.simulationVersion,
    institution: config.institution,
    difficulty: config.difficulty,
    mode: config.mode,
    scenario: config.scenario,
    seed: config.seed,
    decisions: [],
    ...(config.opening === false ? { opening: false as const } : {}),
    ...(config.architecture === undefined ? {} : { architecture: config.architecture }),
  })
}
