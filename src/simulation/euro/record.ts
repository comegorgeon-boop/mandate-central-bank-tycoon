/**
 * The architecture that was actually built, at its dates — history's road.
 *
 * Its own module so that `history.ts` can read it without a cycle: Build
 * Europe's amplification (config/amplification.ts) measures every road
 * against this one under the same shocks. Re-exported by `strategies.ts`.
 */

import { LAUNCH_ARCHITECTURE as L } from './architecture.ts'
import type { HistoryChoices } from './history.ts'

export const HISTORICAL_CHOICES: HistoryChoices = {
  refused: [],
  timeline: [
    { from: 1999, architecture: L },
    { from: 2010, architecture: { ...L, lastResort: 1 } },
    { from: 2012, architecture: { ...L, fiscalRules: 2, lastResort: 1 } },
    { from: 2014, architecture: { ...L, fiscalRules: 2, lastResort: 1, bankingUnion: 1 } },
    { from: 2016, architecture: { ...L, fiscalRules: 2, lastResort: 1, bankingUnion: 2 } },
    {
      from: 2020,
      architecture: { ...L, fiscalRules: 2, lastResort: 1, bankingUnion: 2, commonDebt: 1, unemploymentReinsurance: 1 },
    },
    {
      from: 2022,
      architecture: {
        ...L,
        fiscalRules: 2,
        lastResort: 2,
        bankingUnion: 2,
        commonDebt: 1,
        unemploymentReinsurance: 1,
        wageFloor: 1,
      },
    },
  ],
}
