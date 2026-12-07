import { Fragment, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  difficultyLength,
  SCENARIOS,
  getInstitution,
  type Difficulty,
  type Institution,
  type ScenarioId,
} from '../simulation/index.ts'
import { useRun } from '../features/game/runContext.ts'
import { MAX_SEED_LENGTH, randomSeed, sanitizeSeed } from '../features/game/seed.ts'
import { SettingsPanel } from '../features/settings/SettingsPanel.tsx'
import './front/front.css'

/**
 * Run setup.
 *
 * All three difficulties are selectable. They are not three settings of one
 * dial: each is a different decision problem, and what separates them most is
 * the *kind* of shock it serves. Easy is where you learn the instrument works,
 * on problems that have a right answer; medium is where the two halves of the
 * mandate first pull against each other; hard is the real job.
 *
 * The copy below says that, rather than listing multipliers, because the
 * multipliers are not the choice the player is making.
 */

/*
 * One line each (BRIEF phase 2b). The five-minute walk measured this screen
 * at 418 words, most of it these three paragraphs and the two institution
 * summaries, read before a game whose first meeting has sixteen. What each
 * mode *contains* is learnt by playing it — the opening introduces it — and
 * what the choice is about fits in a line. Since PHASE 2bis the line says
 * what a difficulty *is* — information and guidance — and the length is in
 * the card's title.
 */
const DIFFICULTY_COPY: Readonly<
  Record<Difficulty, { readonly name: string; readonly summary: string }>
> = {
  easy: { name: 'Easy', summary: 'A tutor names each move. Learn that the rate works.' },
  medium: { name: 'Medium', summary: 'The true figures, and your two objectives pulling apart.' },
  hard: { name: 'Hard', summary: 'Late, noisy, revised figures, as a real chair gets them. No tutor.' },
}

/** One line per institution; the mandate itself is in the brief. */
const INSTITUTION_LINE: Readonly<Record<Institution, string>> = {
  fed: 'Two equal objectives: prices and jobs.',
  ecb: 'Price stability first, the rest after it.',
}

/** "The Federal Reserve, August 1979 to July 1983" → "1979–83": the period as a readout. */
function yearsOf(subtitle: string): string {
  const years = subtitle.match(/\b(1[89]\d\d|20\d\d)\b/g) ?? []
  const first = years[0]
  const last = years[years.length - 1]
  if (first === undefined || last === undefined) return ''
  if (first === last) return first
  return first.slice(0, 2) === last.slice(0, 2) ? `${first}–${last.slice(2)}` : `${first}–${last}`
}

/** A small count, spelled out (as on the home page): seven, not 7. */
function countWord(n: number): string {
  const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
  const word = words[n] ?? String(n)
  return word.charAt(0).toUpperCase() + word.slice(1)
}

const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard']
const INSTITUTIONS: readonly Institution[] = ['fed', 'ecb']

export default function SetupPage() {
  const navigate = useNavigate()
  const { begin } = useRun()
  const [seed, setSeed] = useState(randomSeed)
  const [difficulty, setDifficulty] = useState<Difficulty>('easy')
  const [institution, setInstitution] = useState<Institution>('fed')
  const [scenario, setScenario] = useState<ScenarioId | null>(null)
  /** Which of the two questions the player has answered. */
  const [kind, setKind] = useState<'fictional' | 'historical'>('fictional')

  const trimmed = sanitizeSeed(seed)
  const chosen = SCENARIOS.find((entry) => entry.id === scenario) ?? null

  const start = (): void => {
    if (trimmed.length === 0) return
    begin({
      institution,
      difficulty,
      seed: trimmed,
      scenario,
    })
    navigate('/play/briefing')
  }

  const pickScenario = (entry: (typeof SCENARIOS)[number]): void => {
    setScenario(entry.id)
    // A record belongs to one bank; step one follows it, so the two steps
    // never disagree on screen.
    setInstitution(entry.institution)
  }

  const ownCrises = SCENARIOS.filter((entry) => entry.institution === institution)
  const otherCrises = SCENARIOS.filter((entry) => entry.institution !== institution)
  const otherBank = getInstitution(institution === 'fed' ? 'ecb' : 'fed').shortName

  const crisisButton = (entry: (typeof SCENARIOS)[number]) => {
    const selected = scenario === entry.id
    return (
      <Fragment key={entry.id}>
      <button
        type="button"
        // The id, for the tools in `tools/` to select a scenario by.
        // Matching on the title would be matching on copy, and the
        // screenshot board exists precisely to catch copy changing.
        data-scenario={entry.id}
        aria-pressed={selected}
        onClick={() => pickScenario(entry)}
        className="fr-choice"
      >
        <span className="fr-crisis-row">
          <span className="fr-choice-name">{entry.title}</span>
          <span className="fr-crisis-years">{yearsOf(entry.subtitle)}</span>
        </span>
        {/* The bank is the group it sits in; the dates are what is left. */}
        <span className="fr-choice-meta">{entry.subtitle.replace(/^[^,]+,\s*/, '')}</span>
        {/* Detail opens with the gesture: the paragraph is for the record you picked. */}
        {selected && (
          <span className="fr-crisis-open">
            <span className="fr-choice-line">{entry.briefing}</span>
          </span>
        )}
      </button>
      {selected && (
        <section aria-labelledby="scenario-terms" className="fr-notes">
          <h2 id="scenario-terms" className="in-label">
            There is no difficulty to choose
          </h2>
          <p className="fr-small">
            Difficulty here is what was known at the time, and it is already
            decided: {getInstitution(entry.institution).shortName},{' '}
            {entry.meetingCount} meetings — the length of the period itself —
            on the statistics that were actually published, including the ones
            that were wrong in one direction the whole way through. The seed
            still changes what happens around you.
          </p>
        </section>
      )}
      </Fragment>
    )
  }

  const choiceLine =
    kind === 'historical'
      ? (chosen?.title ?? 'Pick a crisis')
      : `${getInstitution(institution).shortName}, ${DIFFICULTY_COPY[difficulty].name.toLowerCase()}`

  return (
    <main className="fr-page fr-setup">
      <div className="fr-top">
        <h1>Set up your mandate</h1>
        <Link to="/">Back</Link>
      </div>

      <div className="fr-notes">
        <p className="fr-small">
          {chosen === null
            ? 'A simplified fictional simulation of monetary policy. Not affiliated with, and not an official product of, any central bank.'
            : 'A simplified model of a real period, played from sourced starting conditions. The decisions are yours and the economy is a model; nothing here is a record of what anyone said. Not affiliated with, and not an official product of, any central bank.'}
        </p>
        {/* Said once, where every mandate starts (config/amplification.ts,
            QUESTIONS #54): the engine multiplies what the player's levers do. */}
        <p className="fr-small">
          The game speeds up and enlarges effects so you can feel them; their
          direction and trade-offs are real.
        </p>
      </div>

      {/*
        Two steps: the bank, then the economy it runs — an invented one at a
        difficulty, or one that happened.

        > "Aujourd'hui on se tape toute la liste des scénarios historiques à
        > faire défiler, c'est trop. D'abord un choix simple : HISTORIQUE ou
        > FICTIF. Si historique, alors seulement on choisit lequel."

        The catalogue of crises only appears for the player who has said they
        want it, and the crises of the bank chosen in step one come first.
        Every hook the tools click (`data-institution`, `data-scenario`,
        `data-scenario-kind`, `data-difficulty`) is on screen once its step is.
      */}
      <fieldset className="in-plate in-plate--screws fr-step">
        <legend className="fr-step-head">
          <span className="fr-step-n" aria-hidden="true">1</span>
          Your bank
        </legend>
        <div className="fr-banks">
          {INSTITUTIONS.map((id) => {
            const config = getInstitution(id)
            return (
              <button
                key={id}
                type="button"
                data-institution={id}
                aria-pressed={id === institution}
                aria-label={`${config.name}. ${INSTITUTION_LINE[id]}`}
                onClick={() => {
                  setInstitution(id)
                  if (chosen !== null && chosen.institution !== id) setScenario(null)
                }}
                className="fr-choice fr-bank"
              >
                <span className="fr-choice-name">{config.shortName}</span>
                <span className="fr-choice-meta">{config.name}</span>
                <span className="fr-choice-line">{INSTITUTION_LINE[id]}</span>
              </button>
            )
          })}
        </div>
      </fieldset>

      <fieldset className="in-plate in-plate--screws fr-step">
        <legend className="fr-step-head">
          <span className="fr-step-n" aria-hidden="true">2</span>
          Your economy
        </legend>
        <div className="fr-switch">
          <button
            type="button"
            data-scenario="fictional"
            aria-pressed={kind === 'fictional'}
            onClick={() => {
              setKind('fictional')
              setScenario(null)
            }}
          >
            <span className="fr-switch-name">Invented</span>
            <span className="fr-switch-line">From a seed, at a difficulty.</span>
          </button>
          <button
            type="button"
            data-scenario-kind="historical"
            aria-pressed={kind === 'historical'}
            onClick={() => setKind('historical')}
          >
            <span className="fr-switch-name">One that happened</span>
            <span className="fr-switch-line">
              {countWord(SCENARIOS.length)} real crises, with the data of the day.
            </span>
          </button>
        </div>

        {kind === 'fictional' && (
          <div className="fr-levels" role="group" aria-label="Difficulty">
            {DIFFICULTIES.map((id) => {
              const copy = DIFFICULTY_COPY[id]
              return (
                <button
                  key={id}
                  type="button"
                  data-difficulty={id}
                  aria-pressed={id === difficulty}
                  onClick={() => setDifficulty(id)}
                  className="fr-choice"
                >
                  <span className="fr-choice-name">
                    {copy.name}
                    {/* Read aloud as "Easy — ends when…"; the dash is for the ear. */}
                    <span className="sr-only"> — </span>
                  </span>
                  <span className="fr-choice-meta">{difficultyLength(id)}</span>
                  <span className="fr-choice-line">{copy.summary}</span>
                </button>
              )
            })}
          </div>
        )}

        {/* Step two, the real ones, and only for the player who asked for them. */}
        {kind === 'historical' && (
          <div className="fr-crises">
            {ownCrises.map(crisisButton)}
            {otherCrises.length > 0 && (
              <p className="fr-crises-other">At the {otherBank}</p>
            )}
            {otherCrises.map(crisisButton)}
          </div>
        )}

      </fieldset>

      <div className="in-plate fr-seed">
        {/* Folded: a newcomer does not need it, and the fold shows the seed itself (CLAUDE.md: a folded panel says its state). */}
        <details data-seed className="ck-fold">
          <summary>
            <span className="ck-fold-title">Seed</span>
            <span className="ck-fold-state">{trimmed.length === 0 ? 'none' : seed}</span>
          </summary>
          <div className="ck-fold-body">
            <p className="fr-small">Same seed, same game.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <label className="sr-only" htmlFor="seed-input">
                Scenario seed
              </label>
              <input
                id="seed-input"
                value={seed}
                maxLength={MAX_SEED_LENGTH}
                onChange={(event) => setSeed(sanitizeSeed(event.target.value))}
              />
              <button type="button" onClick={() => setSeed(randomSeed())} className="in-key in-key--paper">
                Random seed
              </button>
            </div>
          </div>
        </details>
      </div>
      {trimmed.length === 0 && (
        <p className="px-1 text-xs font-semibold text-bad">
          Enter a seed of at least one letter or digit.
        </p>
      )}

      <SettingsPanel />

      <p className="fr-small px-1">
        Your mandate is saved in this browser after every confirmed decision,
        so closing the tab does not end it. Nothing leaves this device: there
        is no account and no online table.
      </p>

      {/* Under the thumb: what you picked, and the one magenta key. */}
      <div className="fr-commit">
        <div className="fr-commit-read">
          <span className="fr-commit-label">Your mandate</span>
          <span className="fr-commit-choice">{choiceLine}</span>
        </div>
        <button
          type="button"
          onClick={start}
          /* A historical mandate needs its record chosen. Without this the
             button would start a *fictional* run for a player who had just
             said they wanted a historical one — the quietest possible way to
             ignore an answer. Disabled by colour, never by transparency
             (lintGuards): the key goes quiet on the deck. */
          disabled={trimmed.length === 0 || (kind === 'historical' && scenario === null)}
          className="in-key in-key--you"
        >
          Start the mandate
        </button>
      </div>
    </main>
  )
}
