import type { Institution } from '../types/core.ts'
import type { EndConditionId } from '../types/scoring.ts'
import type { PolicyAction, PolicyPackage } from '../types/policy.ts'

/**
 * What to do about an alarm (BRIEF, PHASE 2bis, point 6).
 *
 * > « DIFFICILE OUI, IMPUISSANT JAMAIS. Chaque situation difficile vient avec
 * > quelque chose que je peux faire. »
 *
 * Found by playing ECB medium to its end: the mandate died of market
 * dysfunction after one meeting of "Mandate at risk" while the order line
 * read "Hold the line. Nothing needs fixing." Every alarm that can end a
 * mandate now comes with a command and a package that helps — measured
 * against holding in `remedy.test.ts` — and the order line leads with it.
 *
 * The packages hold the rate unless the remedy *is* the rate: the dial stays
 * the player's, and a liquidity remedy that also moved the rate would teach
 * the wrong lesson about which tool does what.
 */

export interface Remedy {
  /** The order, imperative, short. */
  readonly command: string
  /** Why, in one sentence. */
  readonly detail: string
  /** A package that carries it out, holding the rate unless the remedy is the rate. */
  readonly pkg: PolicyPackage
}

const REASSURING: PolicyPackage['communication'] = {
  tone: 'reassuring',
  emphasis: 'financial_stability',
  commitment: 'weak_bias',
  channel: 'statement',
}

/** The liquidity tools each institution has, at full strength. */
function liquidity(institution: Institution): readonly PolicyAction[] {
  return institution === 'fed'
    ? [
        { instrument: 'discount_window', magnitude: 3 },
        { instrument: 'swap_lines', magnitude: 2 },
      ]
    : [{ instrument: 'targeted_refinancing', magnitude: 6 }]
}

export function remedyFor(id: EndConditionId, institution: Institution): Remedy | null {
  const lend = institution === 'fed' ? 'open the discount window and the swap lines' : 'lend to the banks through targeted refinancing'
  switch (id) {
    case 'currency_dysfunction':
      return {
        command: `Calm the markets: ${lend}, and say you stand ready.`,
        detail: 'The rate cannot price a market that has stopped pricing; liquidity and a steady voice can.',
        pkg: { actions: liquidity(institution), communication: REASSURING },
      }
    case 'banking_crisis':
      return {
        command: `Shore up the banks: ${lend}.`,
        detail: 'Liquidity buys the banks time; a hike now would add to the strain.',
        pkg: { actions: liquidity(institution), communication: REASSURING },
      }
    case 'fragmentation_crisis':
      return {
        command: 'Cap the spreads: activate transmission protection.',
        detail: 'One rate cannot reach a member its own markets have shut out; this instrument can.',
        pkg: {
          actions: [{ instrument: 'transmission_protection', magnitude: 3 }, ...liquidity(institution)],
          communication: REASSURING,
        },
      }
    case 'inflation_spiral':
    case 'gave_in':
      return {
        command: 'Raise the rate by 100 bp to hold the anchor.',
        detail: 'Expectations are coming loose; every meeting late makes them dearer to pull back.',
        pkg: { actions: [{ instrument: 'policy_rate', magnitude: 100 }], communication: null },
      }
    case 'deflation_spiral':
    case 'depression':
      return {
        command: 'Cut the rate by 100 bp to support demand.',
        detail: 'Demand is giving way; the rate is the fastest thing that reaches it.',
        pkg: { actions: [{ instrument: 'policy_rate', magnitude: -100 }], communication: null },
      }
    case 'dismissed':
      return {
        command: 'Win back your word: bring inflation toward the zone, and promise nothing you will not do.',
        detail: 'Credibility is earned back by delivery, a meeting at a time.',
        pkg: { actions: [], communication: null },
      }
    case 'council_lost':
      return {
        command: 'Win back the Council: move toward what the dissenters asked for.',
        detail: 'A bloc that votes against you meeting after meeting ends a presidency; meeting them halfway keeps the room.',
        pkg: { actions: [], communication: null },
      }
    default:
      return null
  }
}
