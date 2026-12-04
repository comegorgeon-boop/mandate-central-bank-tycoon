import { useState } from 'react'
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
 * what the choice is about fits in a line.
 */
const DIFFICULTY_COPY: Readonly<
  Record<Difficulty, { readonly name: string; readonly summary: string }>
> = {
  easy: { name: 'Easy', summary: 'Learn that the rate works. Ends when the job is done.' },
  medium: { name: 'Medium', summary: 'Meet the trade-off between your two objectives.' },
  hard: { name: 'Hard', summary: 'The real job: stacked shocks, nothing named, no advice.' },
}

/** One line per institution; the mandate itself is in the brief. */
const INSTITUTION_LINE: Readonly<Record<Institution, string>> = {
  fed: 'Two equal objectives: prices and jobs.',
  ecb: 'Price stability first, the rest after it.',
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
  /** The full desk from the first meeting, skipping the opening. */
  const [fullDesk, setFullDesk] = useState(false)

  const trimmed = sanitizeSeed(seed)
  const chosen = SCENARIOS.find((entry) => entry.id === scenario) ?? null

  const start = (): void => {
    if (trimmed.length === 0) return
    begin({
      institution,
      difficulty,
      seed: trimmed,
      scenario,
      ...(fullDesk ? { opening: false as const } : {}),
    })
    navigate('/play/briefing')
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-8 text-onwood">
      <h1 className="text-2xl font-semibold text-onwood">Set up your mandate</h1>
      <p className="mt-2 text-sm text-onwood-soft">
        {chosen === null
          ? 'A simplified fictional simulation of monetary policy. Not affiliated with, and not an official product of, any central bank.'
          : 'A simplified model of a real period, played from sourced starting conditions. The decisions are yours and the economy is a model; nothing here is a record of what anyone said. Not affiliated with, and not an official product of, any central bank.'}
      </p>

      {/*
        Two steps, not one list of nine.

        > "Aujourd'hui on se tape toute la liste des scénarios historiques à
        > faire défiler, c'est trop. D'abord un choix simple : HISTORIQUE ou
        > FICTIF. Si historique, alors seulement on choisit lequel."

        The first screen of a game was a scrolling catalogue of seven dated
        crises, each with a paragraph — a reading task before the reading
        task. The question is binary and it is now asked as one: an invented
        economy, or one that happened. The catalogue only appears for the
        player who has said they want it.
      */}
      <fieldset className="mt-8">
        <legend className="text-sm font-semibold uppercase tracking-wide text-onwood-soft">
          Mandate
        </legend>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            data-scenario="fictional"
            aria-pressed={kind === 'fictional'}
            onClick={() => {
              setKind('fictional')
              setScenario(null)
            }}
            className={`rounded border p-3 text-left ${
              kind === 'fictional'
                ? 'border-edge-accent bg-inset'
                : 'border-edge-room bg-room hover:bg-inset'
            }`}
          >
            <span className="font-medium text-onwood">A fictional mandate</span>
            <span className="mt-1 block text-sm text-onwood-soft">
              An invented economy, from a seed.
            </span>
          </button>
          <button
            type="button"
            data-scenario-kind="historical"
            aria-pressed={kind === 'historical'}
            onClick={() => setKind('historical')}
            className={`rounded border p-3 text-left ${
              kind === 'historical'
                ? 'border-edge-accent bg-inset'
                : 'border-edge-room bg-room hover:bg-inset'
            }`}
          >
            <span className="font-medium text-onwood">One that happened</span>
            <span className="mt-1 block text-sm text-onwood-soft">
              {SCENARIOS.length} real crises, with the data of the day.
            </span>
          </button>
        </div>

        {/* Step two, and only for the player who asked for it. */}
        {kind === 'historical' && (
          <div className="mt-3 flex flex-col gap-2 border-l-2 border-edge-accent pl-3">
            {SCENARIOS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                // The id, for the tools in `tools/` to select a scenario by.
                // Matching on the title would be matching on copy, and the
                // screenshot board exists precisely to catch copy changing.
                data-scenario={entry.id}
                aria-pressed={scenario === entry.id}
                onClick={() => setScenario(entry.id)}
                className={`rounded border p-3 text-left ${
                  scenario === entry.id
                    ? 'border-edge-accent bg-inset'
                    : 'border-edge-room bg-room hover:bg-inset'
                }`}
              >
                <span className="font-medium text-onwood">
                  {entry.title} — {entry.subtitle}
                </span>
                <span className="mt-1 block text-sm text-onwood-soft">
                  {entry.briefing}
                </span>
              </button>
            ))}
          </div>
        )}
      </fieldset>

      {chosen !== null && (
        <section
          className="mt-6 rounded border border-edge-room bg-room p-3"
          aria-labelledby="scenario-terms"
        >
          <h2
            id="scenario-terms"
            className="text-sm font-semibold uppercase tracking-wide text-onwood-soft"
          >
            There is no difficulty to choose
          </h2>
          <p className="mt-1 text-sm text-onwood-soft">
            Difficulty here is what was known at the time, and it is already
            decided: {getInstitution(chosen.institution).shortName},{' '}
            {chosen.meetingCount} meetings — the length of the period itself —
            on the statistics that were actually
            published — including the ones that were wrong in one direction the
            whole way through. The seed still changes what happens around you.
          </p>
        </section>
      )}

      {chosen === null && (
      <fieldset className="mt-6">
        <legend className="text-sm font-semibold uppercase tracking-wide text-onwood-soft">
          Institution
        </legend>
        <div className="mt-2 flex flex-col gap-2">
          {INSTITUTIONS.map((id) => {
            const selected = id === institution
            const config = getInstitution(id)
            return (
              <button
                key={id}
                type="button"
                data-institution={id}
                aria-pressed={selected}
                onClick={() => setInstitution(id)}
                className={`rounded border p-3 text-left ${
                  selected
                    ? 'border-edge-accent bg-inset'
                    : 'border-edge-room bg-room hover:bg-inset'
                }`}
              >
                <span
                  className={`font-medium ${selected ? 'text-onwood' : 'text-onwood'}`}
                >
                  {config.name}
                </span>
                <span className="mt-1 block text-sm text-onwood-soft">
                  {INSTITUTION_LINE[id]}
                </span>
              </button>
            )
          })}
        </div>
      </fieldset>
      )}

      {chosen === null && (
      <fieldset className="mt-6">
        <legend className="text-sm font-semibold uppercase tracking-wide text-onwood-soft">
          Difficulty
        </legend>
        <div className="mt-2 flex flex-col gap-2">
          {DIFFICULTIES.map((id) => {
            const selected = id === difficulty
            const copy = DIFFICULTY_COPY[id]
            return (
              <button
                key={id}
                type="button"
                data-difficulty={id}
                aria-pressed={selected}
                onClick={() => setDifficulty(id)}
                className={`rounded border p-3 text-left ${
                  selected
                    ? 'border-edge-accent bg-inset'
                    : 'border-edge-room bg-room hover:bg-inset'
                }`}
              >
                <span
                  className={`font-medium ${selected ? 'text-onwood' : 'text-onwood'}`}
                >
                  {copy.name} — {difficultyLength(id)}
                </span>
                <span className="mt-1 block text-sm text-onwood-soft">
                  {copy.summary}
                </span>
              </button>
            )
          })}
        </div>
      </fieldset>
      )}

      <section className="mt-6" aria-labelledby="seed-heading">
        <h2 id="seed-heading" className="text-sm font-semibold uppercase tracking-wide text-onwood-soft">
          Scenario seed
        </h2>
        <p className="mt-1 text-sm text-onwood-soft">Same seed, same game.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="seed-input">
            Scenario seed
          </label>
          <input
            id="seed-input"
            value={seed}
            maxLength={MAX_SEED_LENGTH}
            onChange={(event) => setSeed(sanitizeSeed(event.target.value))}
            className="flex-1 rounded border border-edge-room bg-room px-3 py-2 font-mono text-sm text-onwood"
          />
          <button
            type="button"
            onClick={() => setSeed(randomSeed())}
            className="rounded border border-edge-room px-3 py-2 text-sm text-onwood hover:bg-inset"
          >
            Random seed
          </button>
        </div>
        {trimmed.length === 0 && (
          <p className="mt-2 text-xs text-accent-onwood">
            Enter a seed of at least one letter or digit.
          </p>
        )}
      </section>

      {/* The opening is the default and this is the way out of it, for a
          player who already knows the desk. One line, unticked: a newcomer
          should never have to decide whether they are a newcomer. */}
      <label className="mt-6 flex items-center gap-2 text-sm text-onwood-soft">
        <input
          type="checkbox"
          data-full-desk=""
          checked={fullDesk}
          onChange={(event) => setFullDesk(event.target.checked)}
        />
        I know the desk — show everything from the first meeting
      </label>

      <SettingsPanel className="mt-8" />

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={start}
          /* A historical mandate needs its record chosen. Without this the
             button would start a *fictional* run for a player who had just
             said they wanted a historical one — the quietest possible way to
             ignore an answer. */
          disabled={trimmed.length === 0 || (kind === 'historical' && scenario === null)}
          /* Disabled by colour, not by transparency. `disabled:opacity-50`
             dimmed the *text* along with the button and composited
             `text-on-accent` below AA — the same defect as the steppers, on
             the button that starts every mandate, and unmeasured because
             every walk fills the seed before photographing it. The accent
             ground goes quiet instead, which is what "not yet" should look
             like anyway. */
          className="rounded-md border border-edge-accent bg-accent px-4 py-2 text-sm font-semibold text-on-accent shadow-panel transition-colors hover:bg-accent-onwood disabled:cursor-not-allowed disabled:border-edge disabled:bg-sunk disabled:text-ink-faint"
        >
          Start the mandate
        </button>
        <Link to="/" className="text-sm text-onwood-soft underline hover:text-onwood">
          Back
        </Link>
      </div>

      <p className="mt-8 text-xs text-onwood-faint">
        Your mandate is saved in this browser after every confirmed decision,
        so closing the tab does not end it. Nothing leaves this device: there
        is no account and no online table.
      </p>
    </main>
  )
}
