import type { InstrumentId } from '../../simulation/index.ts'

/**
 * Each tool on the desk in two short lines: what it does, in about five
 * words, and what it costs (SPRINT-INTERFACE part 3, "vos outils"). The full
 * purpose, range note and risk stay in each instrument's definition and fold
 * behind the tool; these are the labels on the back panel.
 *
 * Paraphrased from each definition's own `purpose` and `abuseRisk` in
 * `config/instruments.ts`, so the label never claims more than the model does.
 */
export const TOOL_COPY: Readonly<Partial<Record<InstrumentId, { readonly does: string; readonly cost: string }>>> = {
  policy_rate: { does: 'Makes borrowing dearer or cheaper.', cost: 'Too far costs jobs or prices.' },
  forward_guidance: { does: 'Steer what markets expect.', cost: 'Broken words cost credibility.' },
  asset_purchases: { does: 'Buy bonds, lower long rates.', cost: 'Lifts asset prices; must unwind.' },
  balance_sheet_runoff: { does: 'Let held bonds mature away.', cost: 'Slow to help, quick to hurt.' },
  iorb_spread: { does: 'Steer where market rates settle.', cost: 'Too far, the rate detaches.' },
  discount_window: { does: 'Lend to banks shut out.', cost: 'Opened in calm, it alarms.' },
  reverse_repo: { does: 'Drain spare overnight cash.', cost: 'Thins private money markets.' },
  swap_lines: { does: 'Lend dollars to central banks.', cost: 'Insures borrowers you do not supervise.' },
  deposit_facility_spread: { does: 'Steer where market rates settle.', cost: 'Too wide, overnight rates wander.' },
  minimum_reserves: { does: 'Lock deposits away from lending.', cost: 'A tax on banks.' },
  targeted_refinancing: { does: 'Cheap loans, if banks lend.', cost: 'Everything comes due at once.' },
  transmission_protection: { does: 'Buy a stressed member’s bonds.', cost: 'Misused, it finances governments.' },
}

/** Why a tool is greyed, in three words. */
export const WITHHELD_REASON = 'Not invented yet'
