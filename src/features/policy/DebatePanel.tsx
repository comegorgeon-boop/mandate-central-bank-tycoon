import { useState } from 'react'
import type { Debate, DoctrineSpeaker } from '../../simulation/index.ts'

/**
 * The committee arguing, at the table.
 *
 * It replaces the single smooth recommendation. Two opposed cases argued well
 * are worth more than one lisse verdict, for the reason a player put plainly:
 * the disagreement is the thing being examined on. A staff line saying "raise
 * 25 bp" teaches a number; two economists disagreeing about whether to raise
 * at all teaches why the number is contested.
 *
 * ## The density constraint
 *
 * This session spent weeks taking text off these screens, and three advisers
 * arguing is a lot of text. So: the seated speakers' *positions* are always
 * visible — a name, a school, a number — and each full argument is one click
 * away. The room's spread is on the surface, because that single figure is
 * the most informative thing here: a committee 300 basis points apart is a
 * different situation from one that agrees, and you should be able to see
 * which without reading a word.
 *
 * The advisers not called are behind one more click, with their numbers, so
 * "what would the supervisor say" is answerable without being unavoidable.
 */

function Speaker({
  speaker,
  open,
  onToggle,
  selectedMove,
}: {
  readonly speaker: DoctrineSpeaker
  readonly open: boolean
  readonly onToggle: () => void
  readonly selectedMove: number
}) {
  const { doctrine, view } = speaker
  const agrees = Math.abs(view.basisPoints - selectedMove) < 13

  return (
    <li className="border-t-2 border-edge-strong first:border-t-0" data-seat={doctrine.id}>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="rm-seat"
      >
        <span className="min-w-0">
          <span className="rm-seat-name text-ink">{doctrine.name}</span>
          <span className="rm-seat-school">{doctrine.school}</span>
        </span>
        <span className="flex flex-col items-end gap-0.5">
          <span className="in-num rm-seat-move text-ink">{moveText(view.basisPoints)}</span>
          {agrees && (
            <span className="rm-seat-with">
              <span className="in-led in-led--good" aria-hidden="true" />
              with you
            </span>
          )}
        </span>
      </button>

      {open && (
        <div className="animate-rise pb-3">
          <p className="text-sm leading-relaxed text-ink">{view.argument}</p>
          {speaker.rebuttal !== null && (
            <p className="mt-2 border-l-2 border-edge-strong pl-3 text-sm italic leading-relaxed text-ink-soft">
              {speaker.rebuttal}
            </p>
          )}
          <p className="mt-2 text-xs text-ink-soft">{view.evidence}</p>
          <p className="mt-1 text-2xs text-ink-soft">
            {doctrine.authorities.join(' · ')}
          </p>
        </div>
      )}
    </li>
  )
}

/** A move as the committee says it: "hold", or signed basis points. */
function moveText(basisPoints: number): string {
  return basisPoints === 0
    ? 'hold'
    : `${basisPoints > 0 ? '+' : '−'}${Math.abs(basisPoints)} bp`
}

export function DebatePanel({
  debate,
  selectedMove,
}: {
  readonly debate: Debate
  /** What the player currently has on the dial, so agreement can be marked. */
  readonly selectedMove: number
}) {
  // Every argument starts folded: the seats, the schools and the moves are
  // the table; each case is one tap away (wave 3, "long prose folds away").
  const [open, setOpen] = useState<string | null>(null)
  const [showRest, setShowRest] = useState(false)

  if (debate.speakers.length === 0) return null

  return (
    <section aria-labelledby="debate-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 id="debate-heading" className="rm-title text-ink">
          The advisers
        </h3>
        <span className="in-label text-ink-soft">
          {debate.disagreement === 0
            ? 'agreed'
            : `${debate.disagreement} bp apart`}
        </span>
      </div>
      {/* Not the vote (QUESTIONS #66): "the hawk +350" here beside "the
          hawkish wing wanted +75" in the vote read as one person saying two
          things (tester round 7). These are schools naming the whole move
          their rule wants; the committee votes on this meeting's step. */}
      <p className="rm-cost">Schools of thought, not voters: each names the whole move its rule wants. Tap one to hear its case.</p>

      <ul className="mt-1">
        {debate.speakers.map((speaker) => (
          <Speaker
            key={speaker.doctrine.id}
            speaker={speaker}
            selectedMove={selectedMove}
            open={open === speaker.doctrine.id}
            onToggle={() =>
              setOpen((current) =>
                current === speaker.doctrine.id ? null : speaker.doctrine.id,
              )
            }
          />
        ))}
      </ul>

      {debate.silent.length > 0 && (
        <div className="mt-1 border-t-2 border-edge-strong pt-2">
          <button
            type="button"
            aria-expanded={showRest}
            onClick={() => setShowRest((value) => !value)}
            className="flex w-full items-baseline justify-between gap-3 text-left"
          >
            <span className="in-label text-ink">The rest of the room</span>
            <span className="text-xs font-semibold text-ink-soft">
              {showRest ? 'hide ▴' : `${debate.silent.length} more ▾`}
            </span>
          </button>
          {showRest && (
            <ul className="mt-1">
              {debate.silent.map(({ doctrine, view }) => (
                <li key={doctrine.id} className="rm-seat border-t border-edge">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ink">{doctrine.name}</span>
                    <span className="rm-seat-school">{doctrine.school}</span>
                  </span>
                  <span className="in-label tabular-nums text-ink">{moveText(view.basisPoints)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
