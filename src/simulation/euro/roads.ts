/**
 * The typical roads of CAMPAGNE-EUROPE part 6, as far as the model runs
 * today (1999–2024): the strategies whose scores QUESTIONS.md reports, and
 * which `roads.test.ts` holds to what the theory announces.
 */
import { LAUNCH_ARCHITECTURE as L } from './architecture.ts'
import type { HistoryChoices } from './history.ts'
import { HISTORICAL_CHOICES, REFERENCE_STRATEGIES } from './strategies.ts'

export const ROADS: Readonly<Record<string, { readonly label: string; readonly choices: HistoryChoices }>> = {
  history: { label: 'History', choices: HISTORICAL_CHOICES },
  mastermind: { label: 'The mastermind: deepen in the right order', choices: REFERENCE_STRATEGIES.expert },
  noEuro: {
    label: 'No euro: the single market and national currencies',
    choices: {
      refused: [],
      timeline: HISTORICAL_CHOICES.timeline.map((entry) => ({
        ...entry,
        architecture: { ...entry.architecture, nationalCurrency: 1 },
      })),
    },
  },
  bareEuro: { label: 'The money without shock absorbers', choices: REFERENCE_STRATEGIES.naive },
  federation: {
    label: 'A federation from the start',
    choices: { refused: [], timeline: [{ from: 1999, architecture: { ...L, politicalUnion: 1 } }] },
  },
}

// ---------------------------------------------------------------------------
// The same roads as proposals put to the peoples (`support.ts`, step 1c):
// from Maastricht, each reform must be ratified, and support follows.
// ---------------------------------------------------------------------------

import type { Architecture } from './architecture.ts'
import { BEFORE_MAASTRICHT, type Proposal } from './support.ts'

const MAASTRICHT: Architecture = { ...BEFORE_MAASTRICHT, nationalCurrency: 0, structuralFunds: 1 }

/** The stops of 1990–99 every euro road shares: Maastricht, then the Pact. */
const MAASTRICHT_ROAD: readonly Proposal[] = [
  // The United Kingdom negotiated its opt-out before signing; Denmark won its
  // own after the 1992 no (Edinburgh), and voted yes in 1993.
  { year: 1992, architecture: MAASTRICHT, effective: 1999, optOuts: ['uk'], onRefusal: 'optOut' },
  { year: 1997, architecture: L, effective: 1999, onRefusal: 'abandon' },
]

/** Turns a timeline from 1999 into proposals at the dates it changes. */
function fromTimeline(choices: HistoryChoices, onRefusal: Proposal['onRefusal'] = 'abandon'): Proposal[] {
  return choices.timeline
    .filter((entry) => entry.from > 1999)
    .map((entry) => ({ year: entry.from, architecture: entry.architecture, onRefusal }))
}

export const PROPOSAL_ROADS: Readonly<Record<string, { readonly label: string; readonly proposals: readonly Proposal[] }>> = {
  history: {
    label: 'History',
    proposals: [
      ...MAASTRICHT_ROAD,
      // The Constitution (majority voting) to the peoples in 2005; Lisbon, the
      // same in substance, through the parliaments in 2007 — and Ireland's
      // second vote.
      { year: 2005, architecture: L, adoptsMajority: true, onRefusal: 'abandon' },
      { year: 2007, architecture: L, adoptsMajority: true, parliamentary: true, onRefusal: 'revote' },
      // 2022 was two acts: the backstop (TPI), then the minimum-wage
      // directive, a law voted on its own.
      ...fromTimeline(HISTORICAL_CHOICES).flatMap((p): Proposal[] =>
        p.year === 2022
          ? [
              { ...p, architecture: { ...p.architecture, wageFloor: 0 }, onRefusal: 'revote' },
              { ...p, onRefusal: 'revote' },
            ]
          : [{ ...p, onRefusal: 'revote' }],
      ),
    ],
  },
  mastermind: {
    label: 'The mastermind: deepen in the right order',
    proposals: [...MAASTRICHT_ROAD, ...fromTimeline(REFERENCE_STRATEGIES.expert, 'revote')],
  },
  noEuro: {
    label: 'No euro: the single market and national currencies',
    proposals: [],
  },
  bareEuro: { label: 'The money without shock absorbers', proposals: MAASTRICHT_ROAD },
  federation: {
    label: 'A federation from the start',
    proposals: [
      ...MAASTRICHT_ROAD,
      { year: 1999, architecture: { ...L, politicalUnion: 1 }, onRefusal: 'optOut' },
    ],
  },
}
