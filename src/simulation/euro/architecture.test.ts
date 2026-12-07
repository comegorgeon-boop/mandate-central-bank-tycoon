// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  LADDER,
  LAUNCH_ARCHITECTURE,
  ENGINE_LEVERS,
  LEVERS,
  LEVER_MAX,
  NO_ARCHITECTURE,
  decodeArchitecture,
  encodeArchitecture,
  ladderPosition,
  ladderShown,
  rungOf,
  sovereigntyCost,
  withLever,
  type Architecture,
} from './architecture.ts'
import { SHOCK_SETS, measure } from './measure.ts'
import { SIMULATION_VERSION } from '../version.ts'
import { createRunConfig } from '../engine/initialState.ts'
import { playWithoutEvents, holds } from '../testing/harness.ts'

const SEEDS = ['a', 'b', 'c']

function every(): Architecture[] {
  const all: Architecture[] = []
  for (let f = 0; f <= LEVER_MAX.federalBudget; f += 1)
    for (let b = 0; b <= LEVER_MAX.bankingUnion; b += 1)
      for (let r = 0; r <= LEVER_MAX.fiscalRules; r += 1)
        for (let l = 0; l <= LEVER_MAX.lastResort; l += 1)
          all.push({ ...NO_ARCHITECTURE, federalBudget: f, bankingUnion: b, fiscalRules: r, lastResort: l })
  return all
}

function meanTotal(architecture: Architecture, shocks: (typeof SHOCK_SETS)[number]): number {
  return SEEDS.reduce((sum, seed) => sum + measure(architecture, shocks, seed).total, 0) / SEEDS.length
}

describe('the architecture', () => {
  it('costs more sovereignty the more is built, and climbs the ladder', () => {
    expect(sovereigntyCost(NO_ARCHITECTURE)).toBe(0)
    expect(rungOf(NO_ARCHITECTURE)).toBe('Monetary union')
    // Keeping one's currency costs no sovereignty: it is the euro that is given up.
    for (const lever of LEVERS.filter((l) => l !== 'nationalCurrency')) {
      let previous = 0
      for (let level = 1; level <= LEVER_MAX[lever]; level += 1) {
        const cost = sovereigntyCost(withLever(NO_ARCHITECTURE, lever, level))
        expect(cost).toBeGreaterThan(previous)
        previous = cost
      }
    }
    const full = LEVERS.reduce((a, lever) => withLever(a, lever, LEVER_MAX[lever]), NO_ARCHITECTURE)
    expect(ladderPosition(full)).toBeGreaterThan(LADDER.indexOf('Fiscal union'))
  })

  it('encodes in four digits and back', () => {
    for (const architecture of every()) {
      expect(decodeArchitecture(encodeArchitecture(architecture))).toEqual(architecture)
    }
    expect(decodeArchitecture('9000')).toBeNull()
    expect(decodeArchitecture('12')).toBeNull()
    expect(encodeArchitecture(LAUNCH_ARCHITECTURE)).toBe('00100001000')
    expect(decodeArchitecture('0010')).toEqual({ ...NO_ARCHITECTURE, fiscalRules: 1 })
    // Codes written before political union and the currency still decode.
    expect(decodeArchitecture('001000010')).toEqual(LAUNCH_ARCHITECTURE)
  })

  it('puts political union on the top rung, and an area without the euro on the common market', () => {
    expect(rungOf({ ...NO_ARCHITECTURE, politicalUnion: 1 })).toBe('Political union')
    expect(rungOf({ ...NO_ARCHITECTURE, nationalCurrency: 1 })).toBe('Common market')
    expect(rungOf(LAUNCH_ARCHITECTURE)).toBe('Monetary union')
  })

  it('never names a rung above the common market for a Europe that kept its currencies', () => {
    const pooledEverything = Object.fromEntries(LEVERS.map((l) => [l, 1])) as unknown as Architecture
    const national = { ...pooledEverything, politicalUnion: 0, nationalCurrency: 1 }
    expect(rungOf(national)).toBe('Common market')
    expect(ladderShown(national)).toBeLessThan(LADDER.indexOf('Monetary union'))
  })

  it('leaves the engine bit for bit as it was when nothing is built', () => {
    const plain = createRunConfig({
      institution: 'ecb',
      difficulty: 'medium',
      seed: 'neutral',
      simulationVersion: SIMULATION_VERSION,
    })
    const built = { ...plain, architecture: NO_ARCHITECTURE }
    const a = playWithoutEvents(plain, holds(12))
    const b = playWithoutEvents(built, holds(12))
    expect(b.members).toEqual(a.members)
    expect(b.latent).toEqual(a.latent)
  })
})

describe('no architecture dominates (docs/EURO.md, neutrality)', () => {
  it('every lever has a world where building it loses', () => {
    for (const lever of ENGINE_LEVERS) {
      const losing = SHOCK_SETS.filter((shocks) => {
        const base = meanTotal(NO_ARCHITECTURE, shocks)
        return meanTotal(withLever(NO_ARCHITECTURE, lever, LEVER_MAX[lever]), shocks) > base
      })
      expect(losing, lever).not.toEqual([])
    }
  })

  it('every lever has a world where building it wins', () => {
    for (const lever of ENGINE_LEVERS) {
      const winning = SHOCK_SETS.filter((shocks) => {
        const base = meanTotal(NO_ARCHITECTURE, shocks)
        return [1, 2, 3]
          .filter((level) => level <= LEVER_MAX[lever])
          .some((level) => meanTotal(withLever(NO_ARCHITECTURE, lever, level), shocks) < base)
      })
      expect(winning, lever).not.toEqual([])
    }
  })

  it('the best architecture differs by world, and the best hedge still pays', () => {
    const all = every()
    const scores = all.map((architecture) => SHOCK_SETS.map((shocks) => meanTotal(architecture, shocks)))
    const best = SHOCK_SETS.map((_, world) => Math.min(...scores.map((row) => row[world] ?? Infinity)))
    const winners = new Set(
      SHOCK_SETS.map((_, world) =>
        encodeArchitecture(all[scores.findIndex((row) => row[world] === best[world])] ?? NO_ARCHITECTURE),
      ),
    )
    expect(winners.size).toBe(SHOCK_SETS.length)
    const regret = scores.map((row) =>
      Math.max(...row.map((value, world) => (value - (best[world] ?? 0)) / (best[world] ?? 1))),
    )
    // 7 %, from 8 %, since PHASE 2bis: the medium economy the campaign runs
    // in answers three times faster (`economyTempo`), which narrowed the best
    // hedge's worst-world regret to 7.7 %. Still a hedge that costs something
    // somewhere; to measure again when the campaign is rebuilt (point 8).
    expect(Math.min(...regret)).toBeGreaterThan(0.07)
  }, 60_000)
})
