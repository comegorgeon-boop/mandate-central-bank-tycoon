import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CHAPTERS, LAUNCH_ARCHITECTURE, type Architecture, type Chapter, type Difficulty } from '../simulation/index.ts'
import { useRun } from '../features/game/runContext.ts'
import { randomSeed } from '../features/game/seed.ts'
import { EuroStory } from '../features/campaign/story/EuroStory.tsx'
import { storyPlayed } from '../features/campaign/story/storyStorage.ts'
import {
  campaignDifficultyChosen,
  loadCampaign,
  loadCampaignDifficulty,
  saveCampaignDifficulty,
} from '../features/campaign/storage.ts'

/**
 * The euro-area campaign, as the storyboard tells it (docs/STORYBOARD-EURO.md):
 * one screen per moment, from Maastricht to the grand recap. Everything that
 * used to crowd the arrival — the prologue, the chair, the sandbox, the
 * ladder, Rodrik — now comes at its moment, or behind "Other modes" for a
 * player who has been here before.
 */
export default function CampaignPage() {
  const navigate = useNavigate()
  const { begin } = useRun()
  const [difficulty, setDifficulty] = useState<Difficulty>(() => loadCampaignDifficulty())
  const [chosen] = useState(() => campaignDifficultyChosen())
  const choose = (next: Difficulty): void => {
    setDifficulty(next)
    saveCampaignDifficulty(next)
  }

  const chair = (chapter: Chapter, architecture: Architecture): void => {
    if (chapter.scenario === null) return
    begin({ institution: 'ecb', difficulty, seed: randomSeed(), scenario: chapter.scenario, architecture })
    navigate('/play/briefing')
  }

  const played = storyPlayed() || Object.keys(loadCampaign().chapters).length > 0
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
      <EuroStory
        difficulty={difficulty}
        difficultyChosen={chosen}
        onDifficulty={choose}
        onChair={chair}
        otherModes={otherModes}
      />
      <nav className="mt-10 text-sm text-onwood-soft">
        <Link to="/" className="underline underline-offset-2">
          Home
        </Link>
      </nav>
    </main>
  )
}
