import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  CHAPTERS,
  LADDER,
  LAUNCH_ARCHITECTURE,
  TREATY_TABLES,
  choicesFrom,
  ladderPosition,
  rodrik,
  rodrikLine,
  rungOf,
  type Architecture,
  type Chapter,
  type Difficulty,
} from '../simulation/index.ts'
import { useRun } from '../features/game/runContext.ts'
import { randomSeed } from '../features/game/seed.ts'
import { Construction } from '../features/campaign/Construction.tsx'
import { FuturePanel } from '../features/campaign/FuturePanel.tsx'
import {
  loadCampaign,
  loadCampaignDifficulty,
  loadConstruction,
  saveCampaignDifficulty,
} from '../features/campaign/storage.ts'

/**
 * The euro-area campaign (docs/EURO.md). First, build the union: treaty
 * tables at the real dates, the years run on what you signed, each era set
 * against what happened. Then, sit in the chair: replay a real crisis as the
 * ECB on the architecture you built.
 */

function Ladder({ architecture, signed }: { readonly architecture: Architecture; readonly signed: boolean }) {
  const position = ladderPosition(architecture)
  const share = (position / (LADDER.length - 1)) * 100
  return (
    <figure data-ladder aria-label={`The ladder: ${rungOf(architecture)}`} className="mt-6">
      <div className="relative h-2 rounded-full bg-inset">
        <div className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${share}%` }} />
      </div>
      <ol className="mt-2 grid grid-cols-6 gap-1 text-2xs text-onwood-faint">
        {LADDER.map((rung, index) => (
          <li key={rung} className={index <= Math.floor(position + 1e-9) ? 'font-semibold text-onwood' : ''}>
            {rung}
          </li>
        ))}
      </ol>
      {/* From the first signature: before it, "again" pointed back at a
          prologue a newcomer has not played, on the first screen (phase 5). */}
      {signed && (
        <figcaption data-rodrik={rodrik(architecture).corner} className="mt-2 text-xs text-onwood-soft">
          <span className="font-semibold text-onwood">Pick two, again.</span> {rodrikLine(rodrik(architecture))}
        </figcaption>
      )}
    </figure>
  )
}

/**
 * The same scale as the rate game (BRIEF, PHASE 2bis, point 8). At the treaty
 * table, easy has an adviser whose road keeps the union whole, medium shows
 * what each package does to the era, hard has only the debate; in the chair,
 * the difficulty is the rate game's own.
 */
const CAMPAIGN_DIFFICULTY: Readonly<Record<Difficulty, { readonly name: string; readonly summary: string }>> = {
  easy: { name: 'Easy', summary: 'An adviser names the package. Follow it and the union holds.' },
  medium: { name: 'Medium', summary: 'See what each package does to the years it opens.' },
  hard: { name: 'Hard', summary: 'Only the debate, as the governments had it.' },
}

function DifficultyChoice({
  value,
  onChange,
}: {
  readonly value: Difficulty
  readonly onChange: (difficulty: Difficulty) => void
}) {
  return (
    <fieldset data-campaign-difficulty className="mt-6">
      <legend className="text-sm font-semibold uppercase tracking-wide text-onwood-soft">Difficulty</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {(['easy', 'medium', 'hard'] as const).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={value === id}
            onClick={() => onChange(id)}
            className={`rounded-md border px-3 py-2 text-left ${
              value === id ? 'border-edge-accent bg-accent text-on-accent' : 'border-edge-room text-onwood'
            }`}
          >
            <span className="block text-sm font-semibold">{CAMPAIGN_DIFFICULTY[id].name}</span>
            <span className={`block text-xs ${value === id ? 'text-on-accent' : 'text-onwood-soft'}`}>
              {CAMPAIGN_DIFFICULTY[id].summary}
            </span>
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export default function CampaignPage() {
  const navigate = useNavigate()
  const { begin } = useRun()
  const [decisions, setDecisions] = useState(() => loadConstruction())
  const architecture = decisions[decisions.length - 1]?.architecture ?? LAUNCH_ARCHITECTURE
  const records = loadCampaign().chapters
  const [difficulty, setDifficulty] = useState<Difficulty>(() => loadCampaignDifficulty())
  const choose = (next: Difficulty): void => {
    setDifficulty(next)
    saveCampaignDifficulty(next)
  }

  const chair = (chapter: Chapter): void => {
    if (chapter.scenario === null) return
    begin({
      institution: 'ecb',
      difficulty,
      seed: randomSeed(),
      scenario: chapter.scenario,
      architecture,
    })
    navigate('/play/briefing')
  }

  const started = decisions.length > 0
  const prologue = (
      <section aria-labelledby="prologue-heading" data-prologue className="mt-8">
        <h2 id="prologue-heading" className="text-sm font-semibold uppercase tracking-wide text-onwood-soft">
          Before the euro
        </h2>
        <p className="mt-1 text-sm text-onwood-soft">
          Keep a currency inside its band against the anchor — and find out why the governments gave up trying.
        </p>
        <ul className="mt-3 flex flex-wrap gap-4">
          {(['snake', 'ems'] as const).map((id) => {
            const chapter = CHAPTERS.find((candidate) => candidate.id === id)
            return chapter === undefined ? null : (
              <li key={id} className="border-l-2 border-edge-room pl-3">
                <p className="text-2xs uppercase tracking-[0.14em] text-onwood-faint">{chapter.years}</p>
                <Link
                  to={`/campaign/prologue/${id}`}
                  data-play-prologue={id}
                  className="text-sm font-semibold text-accent-onwood underline underline-offset-2"
                >
                  {chapter.title}
                </Link>
              </li>
            )
          })}
        </ul>
      </section>
  )

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-12 text-onwood">
      <h1 className="font-display text-3xl font-bold text-onwood">Build the euro</h1>
      <p className="mt-3 text-base text-onwood-soft">
        One rate for many economies. At each treaty table you choose what to build around it — every
        insurance costs sovereignty — and history runs on what you signed.
      </p>

      {/* Once the first table is signed, what was chosen before it folds to
          one word and the prologue moves under the tables: mid-campaign they
          were ~650 px in front of the table on a phone (first-five walk). A
          folded panel says its state (CLAUDE.md, figures rule). */}
      {started ? (
        <details data-campaign-difficulty-folded className="mt-4 text-sm text-onwood-soft">
          <summary className="cursor-pointer">
            Difficulty: <span className="font-semibold text-onwood">{CAMPAIGN_DIFFICULTY[difficulty].name}</span>
          </summary>
          <DifficultyChoice value={difficulty} onChange={choose} />
        </details>
      ) : (
        <DifficultyChoice value={difficulty} onChange={choose} />
      )}

      {!started && prologue}

      <Ladder architecture={architecture} signed={started} />
      <Construction onChange={setDecisions} difficulty={difficulty} />
      {decisions.length >= TREATY_TABLES.length && (
        <FuturePanel
          choices={choicesFrom(decisions)}
          label="Your federation, as you built it at the tables, against a future drawn at random."
        />
      )}

      {started && prologue}

      <section aria-labelledby="chair-heading" className="mt-12 border-t border-edge-room pt-6">
        <h2 id="chair-heading" className="text-sm font-semibold uppercase tracking-wide text-onwood-soft">
          Sit in the chair
        </h2>
        <p className="mt-1 text-sm text-onwood-soft">
          Replay a real crisis as the ECB, on the architecture you have built ({rungOf(architecture)}).
        </p>
        <ul className="mt-3 space-y-3">
          {CHAPTERS.filter((chapter) => chapter.scenario !== null).map((chapter) => {
            const record = records[chapter.id]
            return (
              <li key={chapter.id} data-chapter={chapter.id} className="border-l-2 border-edge-room pl-3">
                <p className="text-2xs uppercase tracking-[0.14em] text-onwood-faint">{chapter.years}</p>
                <p className="text-sm font-medium text-onwood">{chapter.title}</p>
                <p className="text-xs text-onwood-soft">{chapter.ask}</p>
                {record !== undefined && (
                  <p data-chapter-record className="mt-1 text-xs text-onwood">
                    Played: {record.figures.strained} member{record.figures.strained === 1 ? '' : 's'} under
                    strain.
                  </p>
                )}
                <button
                  type="button"
                  data-play-chapter={chapter.id}
                  onClick={() => chair(chapter)}
                  className="mt-2 text-sm font-semibold text-accent-onwood underline underline-offset-2"
                >
                  Take the chair
                </button>
              </li>
            )
          })}
        </ul>

      </section>

      <section aria-labelledby="sandbox-heading" className="mt-10 border-t border-edge-room pt-6">
        <h2 id="sandbox-heading" className="text-sm font-semibold uppercase tracking-wide text-onwood-soft">
          The sandbox
        </h2>
        <p className="mt-1 text-sm text-onwood-soft">
          No Council and no dates: build any euro you like, run all of history on it, and take the chair.
        </p>
        <Link
          to="/campaign/sandbox"
          data-open-sandbox
          className="mt-2 inline-block text-sm font-semibold text-accent-onwood underline underline-offset-2"
        >
          Open the sandbox
        </Link>
      </section>

      <nav className="mt-10 text-sm text-onwood-soft">
        <Link to="/" className="underline underline-offset-2">
          Home
        </Link>
      </nav>
    </main>
  )
}
