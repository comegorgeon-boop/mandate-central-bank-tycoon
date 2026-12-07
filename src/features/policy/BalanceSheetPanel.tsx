import {
  availableInstruments,
  getInstrumentRange,
  setsStandingLevel,
  standingLevel,
  type Difficulty,
  type Institution,
  type InstrumentId,
  type PolicyStance,
} from '../../simulation/index.ts'
import { InstrumentStepper } from './InstrumentStepper.tsx'
import { WITHHELD_REASON } from './toolCopy.ts'

/**
 * Everything in the toolkit that is not the policy rate or the words.
 *
 * The balance sheet, the liquidity facilities, the corridor: instruments that
 * set a standing *level* which stays in force until the committee changes it,
 * rather than a change measured from where things are.
 *
 * Which of them appear is entirely `config/instruments.ts`'s
 * `availableInstruments` — easy reaches only the rate and guidance, medium adds
 * the balance sheet and the institution's main refinancing facility, hard opens
 * the corridor and the emergency backstops. Before this panel existed the desk
 * rendered a hard-coded policy rate at every difficulty, so four instruments
 * that had been configured `availableFrom: 'medium'` since the toolkit was
 * written had never been reachable by a player.
 */

/** Handled by their own dedicated controls, not as standing levels. */
const DEDICATED: ReadonlySet<InstrumentId> = new Set(['policy_rate', 'forward_guidance'])

export function BalanceSheetPanel({
  institution,
  difficulty,
  stance,
  balanceSheet,
  levels,
  withheld = [],
  onChange,
}: {
  readonly institution: Institution
  readonly difficulty: Difficulty
  readonly stance: PolicyStance
  /**
   * The institution's own holdings, % of GDP. Null if unpublished.
   *
   * A player entering a purchase pace in % of GDP asked, in as many words, how
   * much they had. The engine has published this series with no lag and no
   * measurement error since it existed, and no screen had ever rendered it.
   */
  readonly balanceSheet: number | null
  /** Levels currently selected at the desk, keyed by instrument. */
  readonly levels: Readonly<Partial<Record<InstrumentId, number>>>
  /** The scenario's instruments that did not exist yet: shown greyed. */
  readonly withheld?: readonly string[]
  readonly onChange: (instrument: InstrumentId, next: number) => void
}) {
  const instruments = availableInstruments(institution, difficulty).filter(
    (instrument) => !DEDICATED.has(instrument.id) && setsStandingLevel(instrument.id),
  )

  if (instruments.length === 0) return null

  /*
   * **The balance-sheet sentence needs the balance-sheet controls, not the
   * balance-sheet series.**
   *
   * It used to be gated on `balanceSheet !== null`, which asks whether the
   * holdings are *published* — and they are published at every difficulty,
   * with no lag and no measurement error. So the moment this panel first
   * rendered at easy, it explained that "purchases add to that at an annual
   * pace and runoff subtracts from it" on a screen carrying neither control:
   * `asset_purchases` and `balance_sheet_runoff` are both
   * `availableFrom: 'medium'`.
   *
   * Found by photographing the easy desk rather than by any test, and it is
   * this project's own parade again — copy describing a control that is not
   * there, which is the same defect as a gate that cannot fire, read from the
   * other end. The condition is now what the sentence is actually about.
   */
  const explainsBalanceSheet = instruments.some(
    (instrument) =>
      instrument.id === 'asset_purchases' || instrument.id === 'balance_sheet_runoff',
  )

  // Usable tools first; the greyed ones sink to the bottom of the panel.
  const ordered = [
    ...instruments.filter((instrument) => !withheld.includes(instrument.id)),
    ...instruments.filter((instrument) => withheld.includes(instrument.id)),
  ]

  return (
    <section aria-labelledby="toolkit-heading" data-toolkit="">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 id="toolkit-heading" className="rm-title">
          Standing settings
        </h3>
        {balanceSheet !== null && explainsBalanceSheet && (
          <span className="in-caption text-ink-soft">
            Holdings{' '}
            <span className="in-label tabular-nums text-ink">{balanceSheet.toFixed(1)} % of GDP</span>
          </span>
        )}
      </div>
      <p className="rm-cost mt-0.5">They stay in force until you change them.</p>

      <div className="mt-2">
        {ordered.map((instrument) => {
          const standing = standingLevel(stance, instrument.id) ?? 0
          return (
            <InstrumentStepper
              key={instrument.id}
              instrument={instrument}
              range={getInstrumentRange(instrument, difficulty)}
              label={instrument.label[institution]}
              value={levels[instrument.id] ?? standing}
              standing={standing}
              withheld={withheld.includes(instrument.id) ? WITHHELD_REASON : null}
              onChange={(next) => onChange(instrument.id, next)}
            />
          )
        })}
      </div>
    </section>
  )
}
