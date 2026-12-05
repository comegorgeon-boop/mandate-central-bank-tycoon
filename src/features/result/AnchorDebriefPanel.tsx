import type { RunSession } from '../../simulation/index.ts'
import { anchorDebrief } from './anchorDebrief.ts'

/** The hidden anchor, revealed after the run, and the real debate, both camps. */
export function AnchorDebriefPanel({ session }: { readonly session: RunSession }) {
  const debrief = anchorDebrief(session.state.config)
  if (debrief === null) return null
  return (
    <section data-anchor-debrief={debrief.draw} className="mt-4 rounded-lg bg-inset p-4">
      <h2 className="text-sm font-semibold text-onwood">{debrief.reveal}</h2>
      <p className="mt-2 text-xs uppercase tracking-wide text-onwood-faint">The real debate</p>
      <ul className="mt-1 space-y-2">
        {debrief.camps.map((camp) => (
          <li key={camp.side} data-camp className="border-l-2 border-edge-room pl-3 text-sm text-onwood">
            <span className="font-semibold">{camp.side}.</span> {camp.argument}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-onwood-soft">{debrief.honest}</p>
    </section>
  )
}
