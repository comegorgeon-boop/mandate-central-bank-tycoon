import type { LatentState } from '../types/state.ts'
import { BANKING, INSTITUTIONAL, VOLATILITY } from '../config/model.ts'
import { INSTRUMENT_EFFECTS } from '../config/instruments.ts'
import { unemploymentGap } from '../engine/indices.ts'

/**
 * Political pressure, term by term (QUESTIONS #65).
 *
 * The engine moves pressure toward a target built from six causes; the
 * cockpit used to show only the total in a word, "rising" for twenty-five
 * meetings with no driver and no lever (tester round 6, Fed medium: not
 * reappointed at 57 against a bar of 57). The same arithmetic lives here so
 * the engine (`engine/dynamics.ts`) and the screen read one thing: the screen
 * names the largest cause and what eases it.
 */

/** How calm the economy is, 0..1: the mandate near target, banks and markets quiet. */
export function calmOf(latent: LatentState, target: number): number {
  const near = (distance: number, scale: number): number =>
    Math.max(0, 1 - Math.abs(distance) / scale)
  return (
    0.4 * near(latent.inflationHeadline - target, 2.0) +
    0.3 * near(unemploymentGap(latent), 1.5) +
    0.2 * near(latent.bankingStress - BANKING.base, 22) +
    0.1 * near(latent.marketVolatility - VOLATILITY.base, 18)
  )
}

export interface PressureTerms {
  /** Quiet times: a government leans hardest when nothing justifies dear credit. */
  readonly calm: number
  /** Unemployment above its sustainable rate. */
  readonly jobs: number
  /** A real policy rate above what is tolerated: dear credit. */
  readonly credit: number
  /** Public trust under 60. */
  readonly trust: number
  /** Inflation with energy above target: prices are what voters see. */
  readonly prices: number
  /** Buying one member's bonds (ECB). */
  readonly protection: number
}

export function pressureTerms(
  latent: LatentState,
  target: number,
  transmissionProtection: number,
  calm: number = calmOf(latent, target),
): PressureTerms {
  const pol = INSTITUTIONAL.politicalPressure
  return {
    calm: pol.complacency * calm,
    jobs: pol.unemployment * Math.max(0, unemploymentGap(latent)),
    credit:
      pol.policyRate *
      Math.max(0, latent.policyRate - latent.inflationHeadline - pol.realRateTolerance),
    trust: pol.publicTrust * Math.max(0, 60 - latent.publicTrust),
    prices: pol.inflation * Math.max(0, latent.inflationHeadline - target),
    protection: INSTRUMENT_EFFECTS.transmissionProtection.politicalCost * transmissionProtection,
  }
}

/** The level pressure moves toward, before its bounds: the engine's own sum, in its order. */
export function pressureTarget(terms: PressureTerms): number {
  return (
    INSTITUTIONAL.politicalPressure.base +
    terms.calm +
    terms.jobs +
    terms.credit +
    terms.trust +
    terms.prices +
    terms.protection
  )
}

export type PressureDriver = keyof PressureTerms

/** What each cause is called on a phone meter, and what eases it. */
export const DRIVER: Readonly<Record<PressureDriver, { readonly word: string; readonly eases: string }>> = {
  // Not "quiet times" (QUESTIONS #73): "Political pressure · rising: quiet
  // times" read as a contradiction (tester round 10). The term is the
  // government leaning for cheaper credit when nothing justifies dear credit.
  calm: { word: 'calls for cheaper credit', eases: 'Nothing a rate does: calm itself draws it. Credibility is your defence at the hearing.' },
  jobs: { word: 'jobs', eases: 'Unemployment back toward its sustainable rate: an easier rate, in time.' },
  credit: { word: 'dear credit', eases: 'A lower real rate: a cut, or inflation catching up with the rate.' },
  trust: { word: 'low trust', eases: 'Public trust over 60: inflation people feel coming down, and no surprises.' },
  prices: { word: 'prices', eases: 'Inflation people pay, energy included, back toward target.' },
  protection: { word: 'bond buying', eases: 'Standing down the protection of one member’s bonds.' },
}

/** The largest cause, with its share of what is above the base. */
export function mainDriver(terms: PressureTerms): { readonly id: PressureDriver; readonly share: number } | null {
  const entries = Object.entries(terms) as [PressureDriver, number][]
  const total = entries.reduce((sum, [, v]) => sum + Math.max(0, v), 0)
  if (total <= 0.5) return null
  const [id, value] = entries.reduce((best, entry) => (entry[1] > best[1] ? entry : best))
  return { id, share: value / total }
}
