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
