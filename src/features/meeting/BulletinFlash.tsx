import { useEffect, useRef } from 'react'
import type { Bulletin } from '../../simulation/index.ts'
import { Verdict } from '../../components/instrument/parts.tsx'
import './between.css'

/**
 * The bulletin, taking the screen.
 *
 * > "Une alerte qui prend la main, dans le langage du terminal : un bulletin
 * > d'agence, bandeau rouge ou ambre. […] Elle se referme d'un geste."
 *
 * Redrawn on the instrument in wave 3 (December 2026): a paper plate with an
 * ink band, the severity as a lamp and a word on the band's edge (as the
 * order line carries it), the headline in Archivo, each reading as its new
 * figure with where it came from and a word ("worse", "better"), and one line
 * of what it means. The one thing this must not look like is a notification.
 *
 * ## Modal, and the three things that costs
 *
 * It genuinely takes the screen, because *"je veux qu'elle me coupe la
 * parole"* and a banner that can be scrolled past is a banner that is scrolled
 * past. Three obligations come with that and all three are met here rather
 * than left to a library:
 *
 *  - **It closes on one gesture** — the button, Escape, or a click on the
 *    scrim. Three ways, because a modal with one exit is a trap, and the
 *    player asked for one gesture rather than one route.
 *  - **Focus moves into it and is returned.** A dialog that does not take
 *    focus is invisible to a keyboard and to a screen reader, and this project
 *    has already shipped exactly that defect once: journal 7, *"a dialog that
 *    never took focus"*.
 *  - **The scrim is `--scrim-wash`, not `--scrim`.** Written as `bg-scrim`
 *    first, and the capture showed the whole screen flat near-black with the
 *    meeting gone — which is journal 21's blocking bug exactly: four opaque
 *    near-black panes over a near-black chassis read as a crash, not as
 *    dimming. `tokens.css` has carried a translucent `--scrim-wash` since,
 *    with that incident written out beside it, and I reached past it for the
 *    opaque one anyway. The meeting now stays visible underneath, which is
 *    also the honest thing: the bulletin is *about* the numbers behind it.
 */
export function BulletinFlash({
  bulletin,
  onDismiss,
}: {
  readonly bulletin: Bulletin
  readonly onDismiss: () => void
}) {
  const dismissRef = useRef<HTMLButtonElement>(null)
  const urgent = bulletin.severity === 'urgent'

  useEffect(() => {
    // Journal 7: a dialog that never took focus. The button rather than the
    // container, so the one gesture that closes it is already under the hand.
    const previous = document.activeElement
    dismissRef.current?.focus()

    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onDismiss()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [onDismiss])

  return (
    <div
      data-bulletin={bulletin.kind}
      className="bt fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-scrim-wash p-4 pt-[10vh]"
      onClick={(event) => {
        if (event.target === event.currentTarget) onDismiss()
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="bulletin-headline"
        aria-describedby="bulletin-meaning"
        className="bt-bulletin in-plate"
      >
        {/* The band: an ink strip with the severity lamp on its edge, as the
            order line carries it, and the severity in a word. */}
        <div className="bt-bulletin-band" data-severity={urgent ? 'urgent' : 'priority'}>
          <span className="in-label">{bulletin.label}</span>
          <Verdict state={urgent ? 'bad' : 'watch'} word={urgent ? 'Urgent' : 'Priority'} />
        </div>

        <div className="grid gap-3 px-4 py-3">
          <h2 id="bulletin-headline" className="bt-bulletin-headline text-ink">
            {bulletin.headline}
          </h2>

          {bulletin.readings.length > 0 && (
            <dl className="bt-bulletin-readings">
              {bulletin.readings.map((reading) => {
                // Unchanged is its own word: `worse` is false on a reading
                // that has not moved, and "better" would be a lie.
                // Not judged under a new shock (QUESTIONS #70): what moved
                // since the last meeting, before the shock lands.
                const tone = reading.before === reading.after || reading.worse === null ? 'text-ink-soft' : reading.worse ? 'text-bad' : 'text-good'
                const word = reading.before === reading.after ? 'unchanged' : reading.worse === null ? 'before it lands' : reading.worse ? 'worse' : 'better'
                return (
                  <div key={reading.label} className="bt-bulletin-reading">
                    <dt className="in-label text-ink-soft">{reading.label}</dt>
                    <dd className="in-caption text-ink-soft">from {reading.before}</dd>
                    <dd className={`bt-bulletin-after in-num ${reading.before === reading.after ? 'text-ink' : tone}`}>{reading.after}</dd>
                    <dd className={`in-caption font-semibold ${tone}`}>{word}</dd>
                  </div>
                )
              })}
            </dl>
          )}

          <p id="bulletin-meaning" className="text-sm leading-relaxed text-ink">
            {bulletin.meaning}
          </p>
        </div>

        <div className="px-4 pb-4">
          <button
            ref={dismissRef}
            type="button"
            data-bulletin-dismiss=""
            onClick={onDismiss}
            className="in-key w-full"
          >
            Acknowledged
          </button>
        </div>
      </div>
    </div>
  )
}
