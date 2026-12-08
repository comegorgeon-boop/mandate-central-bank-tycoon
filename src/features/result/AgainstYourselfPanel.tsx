import type { RecordEntry } from '../records/storage.ts'

/**
 * This mandate against the last one you played like it.
 *
 * ## Why this is the only league table the game can have
 *
 * There is no server, no account and no online board — that is the project's
 * first rule — so the only comparison available is against yourself, on this
 * device. That turns out to be the right one anyway: the score means something
 * different in every bucket, and a seeded game whose whole premise is "the
 * same economy, played again" is a game about beating your own last attempt.
 *
 * Compared **inside the bucket and never across it**, the same rule the
 * records page and the scoring have followed since they were written. An easy
 * Fed tutorial and 1929-33 are not two attempts at one problem.
 *
 * ## The ordering trap, which this project has now hit twice
 *
 * `previousBest` is read by the provider at the instant the mandate ends,
 * *before* `recordResult` writes this run into the history — because
 * afterwards the history contains the run being compared, and every mandate
 * reports as having failed to beat itself. The achievements panel hit exactly
 * this and could never mark anything as earned for the first time. It is
 * recorded in `runContext.ts` beside the field, because the field is useless
 * without it.
 */
export function AgainstYourselfPanel({
  banked,
  previousBest,
  bucketLabel,
}: {
  /** What this mandate banked. The score — see `scoring/theScore.ts`. */
  readonly banked: number
  /** The best in this bucket before this run, or null if this is the first. */
  readonly previousBest: RecordEntry | null
  /** What this bucket is called, in the player's words. */
  readonly bucketLabel: string
}) {
  const difference = previousBest === null ? 0 : banked - previousBest.score
  // The lid's one word: a personal best is the news, so it leads.
  const state =
    previousBest === null ? 'first go' : difference > 0 ? 'personal best' : difference === 0 ? 'equalled' : 'below best'

  return (
    <details data-fold="yourself" className="ck-fold" aria-labelledby="against-yourself-heading">
      <summary>
        <h2 id="against-yourself-heading" className="ck-fold-title">
          Against yourself
        </h2>
        <span className="ck-fold-state">{state}</span>
      </summary>
      <div className="ck-fold-body">
        {previousBest === null ? (
          <p className="text-sm text-ink-soft">
            Your first go at {bucketLabel}. The seed is on the setup screen — the same one
            replays the same economy, which is the only way to find out whether a
            different decision was a better one.
          </p>
        ) : (
          <p className="text-sm text-ink">
            {difference > 0 ? (
              <>
                <span className="font-semibold text-good">A personal best for {bucketLabel}</span> —{' '}
                {banked.toLocaleString()} against {previousBest.score.toLocaleString()}, by{' '}
                {Math.abs(difference).toLocaleString()}.
              </>
            ) : difference === 0 ? (
              <>
                Exactly your best for {bucketLabel}: {banked.toLocaleString()}, again.
              </>
            ) : (
              <>
                Your best for {bucketLabel} is{' '}
                <span className="font-semibold tabular-nums text-ink">{previousBest.score.toLocaleString()}</span>,{' '}
                {Math.abs(difference).toLocaleString()} above this one — set on <span className="whitespace-nowrap">seed {previousBest.seed}</span>.
              </>
            )}
          </p>
        )}
        <p className="text-xs text-ink-soft">
          Kept in this browser and compared only inside this bucket. There is no
          online table: an easy tutorial and a historical mandate are different
          problems, and putting them on one ladder would say they were not.
        </p>
      </div>
    </details>
  )
}
