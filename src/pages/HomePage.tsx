import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  SCENARIOS,
  getInstitution,
} from '../simulation/index.ts'
import { useRun } from '../features/game/runContext.ts'
import { bestByBucket, loadSave, type SavedRun } from '../features/records/storage.ts'
import { europeInProgress, type EuropeInProgress } from '../features/campaign/europe/europeStorage.ts'
import { loadCampaignDifficulty } from '../features/campaign/storage.ts'
import { RateSketch } from './front/RateSketch.tsx'
import './front/front.css'

/**
 * The front door.
 *
 * It used to be a title, one sentence about chairing the Federal Reserve for
 * twelve meetings, and a button — written when twelve meetings was the whole
 * game. It now has seven historical mandates behind it and a mandate in
 * progress to come back to, and a front door that mentions neither is lying
 * about what is through it.
 *
 * Three things, in the order a visitor needs them: **carry on** if there is
 * something to carry on with, **start** if there is not, and **what this is**
 * for somebody deciding whether to. Everything else — the glossary, the
 * records, the legal page — is a line of links at the bottom, because a front
 * page that leads with its own footer is a brochure.
 *
 * Read once, at mount. A save written in another tab is not watched for: the
 * interesting failure is two tabs playing two mandates into one save slot, and
 * the honest answer to that is the last confirmed decision wins, not a page
 * that reshuffles itself underneath a reader.
 */

/**
 * A small count, spelled out.
 *
 * Because the heading above the scenario list said "Six that happened" over a
 * list rendered from `SCENARIOS` — so the moment a seventh was added the page
 * contradicted itself in two adjacent lines. A number that is *derived* from
 * the same array as the thing it counts cannot do that. Falls back to digits
 * above twelve, which is where spelling out stops helping anyway.
 */
function countWord(n: number): string {
  const words = [
    'None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six',
    'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  ]
  return words[n] ?? String(n)
}

export default function HomePage() {
  const navigate = useNavigate()
  const { resume } = useRun()
  const [saved] = useState<SavedRun | null>(() => loadSave()?.save ?? null)
  const [europe] = useState<EuropeInProgress | null>(() => europeInProgress())
  const [best] = useState(() => bestByBucket())
  const [error, setError] = useState<string | null>(null)

  const carryOn = (): void => {
    const result = resume()
    if (result.ok) {
      navigate('/play/briefing')
      return
    }
    setError(result.error)
  }

  const savedLabel =
    saved === null
      ? null
      : saved.scenario !== null
        ? (SCENARIOS.find((entry) => entry.id === saved.scenario)?.title ?? saved.scenario)
        : `${getInstitution(saved.institution).shortName}, ${saved.difficulty}`

  return (
    <main className="fr-page">
      <div className="fr-home">
        <header className="in-plate in-plate--screws fr-nameplate">
          <h1 aria-label="Mandate: Central Bank Tycoon">
            <span className="fr-name">Mandate</span>
            <span className="fr-subname">Central Bank Tycoon</span>
          </h1>
          <p className="fr-pitch">
            You chair a central bank. You set one rate and answer for the whole
            economy. It works, and it works slowly: that is the game.
          </p>
        </header>

        <RateSketch />

        {/* The two big choices, side by side and of equal weight (BRIEF, PHASE
            2bis, point 1): the euro campaign is the flagship. Both are deck
            keys; magenta is kept for the player's hand, so only "Carry on",
            a mandate already in your hands, wears it. `data-start` and
            `data-campaign-link` are what the tests and the browser tools
            match on. */}
        <div className="fr-doors">
          {saved !== null && (
            <section aria-labelledby="resume-heading" className="fr-resume">
              <h2 id="resume-heading" className="sr-only">
                A mandate in progress
              </h2>
              <button type="button" onClick={carryOn} className="in-key in-key--you fr-door w-full">
                <span className="fr-door-name">Carry on</span>
                <span className="fr-door-line">
                  {savedLabel} · <span className="whitespace-nowrap">seed {saved.seed}</span> · {saved.meetingsServed} meeting
                  {saved.meetingsServed === 1 ? '' : 's'} served
                </span>
              </button>
              {error !== null && (
                <p role="alert" className="mt-2 text-xs text-bad">
                  {error}
                </p>
              )}
            </section>
          )}
          <Link data-start="true" to="/play/setup" className="in-key fr-door">
            <span className="fr-door-name">
              {saved === null ? 'Start a mandate' : 'Start a new mandate'}
            </span>
            <span className="fr-door-line">Run the Fed or the ECB through one economy.</span>
          </Link>
          {/* A Europe half built is carried on as a mandate is, in the player's magenta: the door to
              /campaign resumes it anyway, so it says so (tester round 8: no "carry on" for Build Europe). */}
          {europe !== null ? (
            <Link data-campaign-link="true" data-europe-resume="true" to="/campaign" className="in-key in-key--you fr-door">
              <span className="fr-door-name">Carry on</span>
              <span className="fr-door-line">
                Build Europe, {loadCampaignDifficulty()} · <span className="whitespace-nowrap">seed {europe.seed}</span> ·{' '}
                {europe.lastStop === null ? `from ${europe.start === 1950 ? 1950 : 'Maastricht'}` : `last stop ${europe.lastStop}`}
              </span>
            </Link>
          ) : (
            <Link data-campaign-link="true" to="/campaign" className="in-key fr-door">
              <span className="fr-door-name">Build Europe</span>
              <span className="fr-door-line">From 1950 to 2024: trade, money, budget, and maybe a federation.</span>
            </Link>
          )}
        </div>

        <div className="fr-more grid gap-3">
          <div className="in-plate fr-folds">
            {/* Folded: the setup screen asks the same choice. The fold says what it holds (CLAUDE.md). */}
            <details data-kinds className="ck-fold">
              <summary>
                <span className="ck-fold-title">Two kinds of mandate</span>
                <span className="ck-fold-state">invented or real</span>
              </summary>
              <dl className="ck-fold-body fr-fold-body">
                <dt>An invented economy</dt>
                <dd>
                  Pick the Fed or the ECB. Easy has right answers and ends when you
                  find them; medium pulls two ways at once; hard has none. Past easy,
                  you serve until you are revoked.
                </dd>
                <dt>{countWord(SCENARIOS.length)} that happened</dt>
                <dd>
                  {/* Titles hold commas of their own ("One rate, several economies"): a dot between them. */}
                  {SCENARIOS.map((entry) => entry.title).join(' · ')}. Sourced
                  figures, and only what was known at the time.
                </dd>
              </dl>
            </details>

            {best.size > 0 && (
              <details className="ck-fold">
                <summary>
                  <span id="best-heading" className="ck-fold-title">
                    Your best, on this device
                  </span>
                  <span className="ck-fold-state">{countWord(best.size).toLowerCase()} kept</span>
                </summary>
                <div className="ck-fold-body fr-fold-body">
                  <ul className="fr-best" aria-labelledby="best-heading">
                    {[...best.values()]
                      .sort((a, b) => b.score - a.score)
                      .slice(0, 4)
                      .map((entry) => (
                        <li key={entry.bucket}>
                          <span>
                            {entry.scenario !== null
                              ? (SCENARIOS.find((s) => s.id === entry.scenario)?.title ??
                                entry.scenario)
                              : `${getInstitution(entry.institution).shortName}, ${entry.difficulty}`}
                          </span>
                          <span className="in-num">{entry.score}</span>
                        </li>
                      ))}
                  </ul>
                  <p className="fr-small mt-2">
                    Kept in this browser and nowhere else — there is no account and no
                    online table. Scores from different mandates are not comparable and
                    are never put on one ladder.{' '}
                    <Link to="/records" className="underline">
                      All of them
                    </Link>
                    .
                  </p>
                </div>
              </details>
            )}
          </div>

          <nav aria-label="About this game" className="fr-links px-1">
            <Link to="/glossary">Glossary</Link>
            <Link to="/records">Records</Link>
            <Link to="/about">What this is, and what it is not</Link>
          </nav>

          <p className="fr-small max-w-prose px-1">
            An educational simulation. The economies are models and the newswire is
            fiction. Not investment advice, and not affiliated with the Federal
            Reserve, the European Central Bank or any other institution.
          </p>
        </div>
      </div>
    </main>
  )
}
