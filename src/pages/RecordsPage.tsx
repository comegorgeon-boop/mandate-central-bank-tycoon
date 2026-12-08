import { useState } from 'react'
import { Link } from 'react-router-dom'
import { SCENARIOS, getInstitution } from '../simulation/index.ts'
import {
  clearAchievements,
  clearRecords,
  readAchievements,
  readRecords,
  type RecordEntry,
} from '../features/records/storage.ts'
import { ACHIEVEMENTS } from '../features/records/achievements.ts'
import '../features/result/result.css'

/**
 * Every finished mandate this browser remembers.
 *
 * ## Grouped, never ranked
 *
 * The page's one real design decision, and it is the same one the scoring has
 * made since it was written: **a bucket is the only comparable thing.** An
 * easy Fed tutorial, an ECB hard mandate and 1929-33 are not three attempts at
 * one problem, and a single table sorted by score would put them on one ladder
 * and teach the opposite of what the game is about. So mandates are grouped by
 * what they were, and within a group they are ranked.
 *
 * ## And honest about where it lives
 *
 * In this browser. There is no account, no server and no online table — that
 * is the project's first rule — so clearing site data clears these, and the
 * page says so in those words rather than implying a permanence it cannot
 * provide.
 */

function label(entry: RecordEntry): string {
  if (entry.scenario !== null) {
    return SCENARIOS.find((s) => s.id === entry.scenario)?.title ?? entry.scenario
  }
  const institution = getInstitution(entry.institution).shortName
  return `${institution}, ${entry.difficulty}`
}

function when(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

function AchievementList({
  items,
  earned,
}: {
  readonly items: typeof ACHIEVEMENTS
  readonly earned: Readonly<Record<string, string>>
}) {
  return (
    <ul className="space-y-2">
      {items.map((achievement) => {
        const got = earned[achievement.id] !== undefined
        return (
          <li key={achievement.id} className="border-t border-edge pt-2 text-sm first:border-t-0 first:pt-0">
            <span className={got ? 'font-semibold text-ink' : 'text-ink-soft'}>{achievement.name}</span>
            {got && <span className="ml-2 text-xs font-bold text-good">{when(earned[achievement.id] ?? '')}</span>}
            <span className="mt-0.5 block text-xs text-ink-soft">{achievement.note}</span>
          </li>
        )
      })}
    </ul>
  )
}

export default function RecordsPage() {
  const [records, setRecords] = useState(() => readRecords())
  const [earned, setEarned] = useState(() => readAchievements())

  const gotten = ACHIEVEMENTS.filter((achievement) => earned[achievement.id] !== undefined)
  const waiting = ACHIEVEMENTS.filter((achievement) => earned[achievement.id] === undefined)
  const groups = new Map<string, RecordEntry[]>()
  for (const entry of records) {
    const list = groups.get(entry.bucket) ?? []
    list.push(entry)
    groups.set(entry.bucket, list)
  }

  return (
    <main className="min-h-screen bg-page text-ink">
      <div className="rs-records">
        <header className="rs-records-head">
          <h1 className="rs-title">Records</h1>
          <p className="text-sm text-ink-soft">
            Finished mandates, grouped by kind: a score only compares with the others in its group.
          </p>
        </header>

        {groups.size === 0 ? (
          <div className="in-plate rs-record">
            <p className="text-sm text-ink">Nothing finished yet.</p>
            <Link to="/play/setup" className="in-key in-key--you self-start">
              Start a mandate
            </Link>
          </div>
        ) : (
          [...groups.entries()].map(([bucket, entries]) => {
            const ranked = [...entries].sort((a, b) => b.score - a.score)
            const best = ranked[0]
            return (
              <section key={bucket} aria-label={label(best)} className="in-plate rs-record">
                <h2 className="rs-plate-title">{label(best)}</h2>
                {/* The best in the group, as big as the result screen's score:
                    the number to beat is the reason to come back. */}
                <div className="rs-record-best">
                  <span className="rs-record-best-label">Best</span>
                  <span className="in-num rs-record-best-num">{best.score}</span>
                </div>
                <ol className="rs-record-list">
                  {ranked.map((entry) => (
                    <li key={`${entry.finishedAt}-${entry.seed}`} className="rs-record-row">
                      <span className="text-ink-soft">
                        {/* Not "N of M": the stored `meetingCount` is the
                            tenure horizon, so "15 of 64" read as a mandate
                            that had skipped forty-nine appointments. */}
                        <span className="font-semibold text-ink">{entry.outcomeLabel}</span>, {entry.meetingsServed}{' '}
                        meeting{entry.meetingsServed === 1 ? '' : 's'},{' '}
                        {/* A seed is one token to copy: never broken at its
                            hyphen ("DZGZ- / D7BD" on a phone, round 4). */}
                        <span className="whitespace-nowrap">seed {entry.seed}</span>
                        <span className="ml-2 whitespace-nowrap">{when(entry.finishedAt)}</span>
                      </span>
                      <span className="in-num rs-record-score">{entry.score}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )
          })
        )}

        <section aria-labelledby="achievements-heading" className="in-plate rs-record">
          <h2 id="achievements-heading" className="rs-plate-title">
            Achievements
          </h2>
          <p className="text-sm text-ink-soft">
            {Object.keys(earned).length} of {ACHIEVEMENTS.length}. None of these is scored — the score is the
            score — and one of them is not a virtue.
          </p>
          {/* Earned ones stand; the rest fold behind their count (phase 2:
              a folded panel says its state). Fourteen descriptions laid out at
              "0 of 14" were the whole of an empty records page on a phone. */}
          {gotten.length > 0 && <AchievementList items={gotten} earned={earned} />}
          {waiting.length > 0 && (
            <details data-achievements-waiting className="ck-fold rs-record-fold">
              <summary>
                <span className="ck-fold-state">{waiting.length} still to earn</span>
              </summary>
              <div className="ck-fold-body">
                <AchievementList items={waiting} earned={earned} />
              </div>
            </details>
          )}
        </section>

        <p className="rs-footnote">
          Kept in this browser only. Clearing your site data clears them, and they are not sent anywhere — this
          build makes no network call once it has loaded.
        </p>

        <div className="rs-records-keys">
          <Link to="/" className="in-key in-key--paper">
            Back
          </Link>
          {(records.length > 0 || Object.keys(earned).length > 0) && (
            <button
              type="button"
              onClick={() => {
                clearRecords()
                clearAchievements()
                setRecords([])
                setEarned({})
              }}
              className="in-key"
            >
              Forget all of this
            </button>
          )}
        </div>
      </div>
    </main>
  )
}
