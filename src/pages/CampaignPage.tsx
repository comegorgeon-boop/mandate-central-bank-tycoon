import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CHAPTERS, LAUNCH_ARCHITECTURE, type Architecture, type Chapter, type Difficulty } from '../simulation/index.ts'
import { useRun } from '../features/game/runContext.ts'
import { randomSeed } from '../features/game/seed.ts'
import { BuildEurope } from '../features/campaign/europe/BuildEurope.tsx'
import { europePlayed } from '../features/campaign/europe/europeStorage.ts'
import {
  campaignDifficultyChosen,
  loadCampaign,
  loadCampaignDifficulty,
  saveCampaignDifficulty,
} from '../features/campaign/storage.ts'

/**
 * Build Europe (docs/CAMPAGNE-EUROPE.md): stop by stop from Maastricht to
 * 2024, one screen per moment, as the storyboard's four rules require. Everything that
 * used to crowd the arrival — the prologue, the chair, the sandbox, the
 * ladder, Rodrik — now comes at its moment, or behind "Other modes" for a
 * player who has been here before.
 */
export default function CampaignPage() {
  const navigate = useNavigate()
  const { begin } = useRun()
  const [difficulty, setDifficulty] = useState<Difficulty>(() => loadCampaignDifficulty())
  const [chosen] = useState(() => campaignDifficultyChosen())
  const [seed] = useState(() => randomSeed())
  const choose = (next: Difficulty): void => {
    setDifficulty(next)
    saveCampaignDifficulty(next)
  }

  const chair = (chapter: Chapter, architecture: Architecture): void => {
    if (chapter.scenario === null) return
    begin({ institution: 'ecb', difficulty, seed: randomSeed(), scenario: chapter.scenario, architecture })
    navigate('/play/briefing')
  }

  const played = europePlayed() || Object.keys(loadCampaign().chapters).length > 0
  const otherModes = played ? (
    <details data-other-modes className="mt-8 text-sm text-onwood-soft">
      <summary className="cursor-pointer">Other modes</summary>
      <ul className="mt-2 space-y-2 pl-4">
        {CHAPTERS.filter((chapter) => chapter.scenario !== null).map((chapter) => (
          <li key={chapter.id}>
            <button
              type="button"
              data-play-chapter={chapter.id}
              onClick={() => chair(chapter, LAUNCH_ARCHITECTURE)}
              className="text-accent-onwood underline underline-offset-2"
            >
              The ECB chair, {chapter.years}
            </button>
          </li>
        ))}
        <li>
          <Link to="/campaign/sandbox" data-open-sandbox className="text-accent-onwood underline underline-offset-2">
            The sandbox
          </Link>
        </li>
      </ul>
    </details>
  ) : null

  return (
    <main className="mx-auto min-h-screen w-full max-w-xl px-4 py-8 text-onwood">
      <BuildEurope
        difficulty={difficulty}
        difficultyChosen={chosen}
        seed={seed}
        onDifficulty={choose}
        onChair={chair}
        otherModes={otherModes}
      />
      <nav className="eu-home mt-10 text-sm text-onwood-soft">
        <Link to="/" className="underline underline-offset-2">
          Home
        </Link>
      </nav>
    </main>
  )
}
