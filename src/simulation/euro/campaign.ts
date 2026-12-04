/**
 * The euro-area campaign: chapters of the area's history, each played on the
 * architecture the player has built (docs/EURO.md).
 *
 * A chapter is a historical scenario the engine already plays, plus the state
 * of the Council when the treaty table convenes before it. The campaign's
 * own figures — strain, sovereignty, the ladder — are computed from the run's
 * history and the architecture, never written by hand.
 *
 * Pure. No React, no network, no randomness.
 */

import type { ScenarioId } from '../types/scenario.ts'
import type { SimulationState } from '../types/state.ts'
import { sovereigntyCost, type Architecture } from './architecture.ts'

export type ChapterId =
  | 'snake'
  | 'ems'
  | 'launch'
  | 'calm'
  | 'sovereign'
  | 'pandemic'
  | 'future'

export interface Chapter {
  readonly id: ChapterId
  readonly years: string
  readonly title: string
  /** One line: what the chapter asks of the player. */
  readonly ask: string
  /** The scenario played, or null while the chapter is still being built. */
  readonly scenario: ScenarioId | null
  /** Whether the treaty table before it convenes in a crisis. */
  readonly crisis: boolean
}

export const CHAPTERS: readonly Chapter[] = [
  {
    id: 'snake',
    years: '1972–1979',
    title: 'The snake',
    ask: 'Hold a currency inside its band, or leave it.',
    scenario: null,
    crisis: false,
  },
  {
    id: 'ems',
    years: '1992–1993',
    title: 'The bands break',
    ask: 'Defend a peg while the anchor tightens.',
    scenario: null,
    crisis: true,
  },
  {
    id: 'launch',
    years: '1999–2001',
    title: 'One rate for eleven',
    ask: 'Set one rate for economies that disagree.',
    scenario: null,
    crisis: false,
  },
  {
    id: 'calm',
    years: '2002–2007',
    title: 'The quiet years',
    ask: 'Spreads vanish. Decide whether to believe it.',
    scenario: null,
    crisis: false,
  },
  {
    id: 'sovereign',
    years: '2010–2012',
    title: 'The sovereign crisis',
    ask: 'Keep the area whole on the architecture you built.',
    scenario: 'euro_crisis_2010',
    crisis: true,
  },
  {
    id: 'pandemic',
    years: '2021–2023',
    title: 'The energy shock',
    ask: 'Tighten into a supply shock without splitting the area.',
    scenario: 'transitory_ecb_2021',
    crisis: true,
  },
  {
    id: 'future',
    years: '2024–',
    title: 'Your federation',
    ask: 'Shocks nobody has seen, on what you built.',
    scenario: null,
    crisis: false,
  },
]

export function getChapter(id: ChapterId): Chapter {
  const chapter = CHAPTERS.find((candidate) => candidate.id === id)
  if (chapter === undefined) throw new Error(`Unknown chapter: ${id}`)
  return chapter
}

/** The chapter a scenario belongs to, if any. */
export function chapterOfScenario(scenario: ScenarioId | null): Chapter | null {
  if (scenario === null) return null
  return CHAPTERS.find((chapter) => chapter.scenario === scenario) ?? null
}

/**
 * A spread at which a member is under strain: borrowing at it for long is
 * what a programme exists to stop. Measured, not written: see `strained`.
 */
export const STRAIN_SPREAD = 450

/** The campaign's three figures, for the result screen. */
export interface CampaignFigures {
  /** Members whose spread reached `STRAIN_SPREAD` at any meeting. */
  readonly strained: number
  /** The widest spread any member reached, bp. */
  readonly worstSpread: number
  /** Sovereignty the architecture cost, tenths of a rung. */
  readonly sovereignty: number
}

export function campaignFigures(
  state: SimulationState,
  architecture: Architecture,
): CampaignFigures {
  const peak = new Map<string, number>()
  for (const snapshot of [...state.history, { members: state.members }]) {
    for (const member of snapshot.members) {
      peak.set(member.id, Math.max(peak.get(member.id) ?? -Infinity, member.spread))
    }
  }
  const peaks = [...peak.values()]
  return {
    strained: peaks.filter((spread) => spread >= STRAIN_SPREAD).length,
    worstSpread: peaks.length === 0 ? 0 : Math.max(...peaks),
    sovereignty: sovereigntyCost(architecture),
  }
}
