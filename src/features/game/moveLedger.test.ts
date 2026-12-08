// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  SIMULATION_VERSION,
  createRunConfig,
  startRun,
  submitMeeting,
  type PolicyPackage,
  type RunSession,
} from '../../simulation/index.ts'
import { advanceLedger, EMPTY_LEDGER, immediateLine, landingLine, type MoveLedger } from './moveLedger.ts'

function play(packages: readonly PolicyPackage[]): { sessions: RunSession[]; ledgers: MoveLedger[] } {
  let session = startRun(createRunConfig({ institution: 'fed', difficulty: 'easy', seed: 'DZGZ-D7BD', simulationVersion: SIMULATION_VERSION }))
  let ledger = EMPTY_LEDGER
  const sessions = [session]
  const ledgers = [ledger]
  for (const pkg of packages) {
    const result = submitMeeting(session, pkg)
    if (!result.ok) throw new Error('rejected')
    ledger = advanceLedger(ledger, session, result.session, pkg)
    session = result.session
    sessions.push(session)
    ledgers.push(ledger)
  }
  return { sessions, ledgers }
}

const HOLD: PolicyPackage = { actions: [], communication: null }
const SWAP: PolicyPackage = { actions: [{ instrument: 'swap_lines', magnitude: 2 }], communication: null }
const HIKE: PolicyPackage = { actions: [{ instrument: 'policy_rate', magnitude: 75 }], communication: null }

describe('what each move did (QUESTIONS #60)', () => {
  it('a hold opens nothing and says nothing', () => {
    const { ledgers } = play([HOLD, HOLD])
    expect(ledgers[2]!.followed).toEqual([])
    expect(ledgers[2]!.immediate).toEqual([])
    expect(ledgers[2]!.landing).toBeNull()
  })

  it('names what the swap lines did at once, in the right direction', () => {
    const { sessions, ledgers } = play([HOLD, SWAP])
    const line = ledgers[2]!.immediate[0]
    expect(line).toBeDefined()
    expect(line!.series).toBe('market_volatility')
    expect(line!.delta).toBeLessThan(0)
    expect(immediateLine(line!, sessions[2]!.observation.indicators.market_volatility?.value ?? null)).toMatch(/^Market nerves [\d.]+, not [\d.]+: your swap lines\.$/)
  })

  it('follows a notable rate move and ties a later difference back to it, once per reading', () => {
    const { ledgers } = play([HIKE, HOLD, HOLD, HOLD, HOLD, HOLD, HOLD, HOLD, HOLD])
    expect(ledgers[1]!.followed.map((move) => move.label)).toEqual(['Your +75 at meeting 1'])
    // Nothing "lands" before two meetings have passed.
    expect(ledgers[1]!.landing).toBeNull()
    expect(ledgers[2]!.landing).toBeNull()
    const landings = ledgers.map((ledger) => ledger.landing).filter((entry) => entry !== null)
    expect(landings.length).toBeGreaterThan(0)
    for (const entry of landings) expect(landingLine(entry)).toMatch(/^Your \+75 at meeting 1 is landing now: .+ (higher|lower) than without it\.$/)
    const said = landings.map((entry) => entry.series)
    expect(new Set(said).size).toBe(said.length)
  })

})
