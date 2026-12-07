import type { RunSession } from '../../simulation/index.ts'
import { anchorDebrief } from './anchorDebrief.ts'

/**
 * The hidden anchor, revealed after the run, and the real debate, both camps.
 *
 * A fold like the rest of the detail; the draw itself is the lid's one word,
 * so the reveal is on the screen without opening anything.
 */
export function AnchorDebriefPanel({ session }: { readonly session: RunSession }) {
  const debrief = anchorDebrief(session.state.config)
  if (debrief === null) return null
  return (
    <details data-anchor-debrief={debrief.draw} className="ck-fold">
      <summary>
        <h2 className="ck-fold-title">The anchor you were dealt</h2>
        <span className="ck-fold-state">{debrief.draw === 'middle' ? 'in between' : debrief.draw}</span>
      </summary>
      <div className="ck-fold-body">
        <p className="font-semibold text-ink">{debrief.reveal}</p>
        <p className="text-xs font-bold text-ink-soft">The real debate</p>
        <ul className="space-y-2">
          {debrief.camps.map((camp) => (
            <li key={camp.side} data-camp className="border-l-2 border-edge-strong pl-3 text-sm text-ink">
              <span className="font-semibold">{camp.side}.</span> {camp.argument}
            </li>
          ))}
        </ul>
        <p className="text-sm text-ink-soft">{debrief.honest}</p>
      </div>
    </details>
  )
}
