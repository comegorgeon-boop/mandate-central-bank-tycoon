import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  CHAPTERS,
  LADDER,
  LEVERS,
  LEVER_MAX,
  MEMBERS,
  QUALIFIED_MAJORITY,
  ladderPosition,
  putToCouncil,
  rungOf,
  sovereigntyCost,
  withLever,
  type Architecture,
  type Chapter,
  type Lever,
} from '../simulation/index.ts'
import { useRun } from '../features/game/runContext.ts'
import { randomSeed } from '../features/game/seed.ts'
import {
  adoptArchitecture,
  loadCampaign,
  resetCampaign,
  type CampaignSave,
} from '../features/campaign/storage.ts'

/**
 * The euro-area campaign (docs/EURO.md): the area's history as chapters, and
 * between them the treaty table, where every insurance is bought with
 * sovereignty and has to pass the Council.
 */

const LEVER_COPY: Readonly<Record<Lever, { name: string; levels: readonly string[] }>> = {
  federalBudget: { name: 'Federal budget', levels: ['None', 'Small', 'Medium', 'Large'] },
  bankingUnion: {
    name: 'Banking union',
    levels: ['None', 'Supervision', 'Resolution', 'Deposit insurance'],
  },
  fiscalRules: { name: 'Fiscal rules', levels: ['None', 'A pact', 'Automatic sanctions'] },
  lastResort: {
    name: 'Lender of last resort',
    levels: ['None', 'Conditional', 'Unconditional'],
  },
  commonDebt: { name: 'Common debt', levels: ['None', 'A recovery fund', 'Eurobonds'] },
  unemploymentReinsurance: {
    name: 'Unemployment reinsurance',
    levels: ['None', 'Crisis loans', 'Permanent'],
  },
  mobility: { name: 'Labour mobility', levels: ['On paper', 'Portable rights', 'Full portability'] },
  structuralFunds: { name: 'Structural funds', levels: ['None', 'Cohesion funds', 'Doubled'] },
  wageFloor: { name: 'Wage floor', levels: ['None', 'Adequate minimum wages'] },
}

/** What each lever buys and what it costs, in a line each. */
const LEVER_TRADE: Readonly<Record<Lever, string>> = {
  federalBudget: 'Transfers close a member’s slump faster.',
  bankingUnion: 'Banks stop dragging their own state down.',
  fiscalRules: 'Markets trust debt more; a slump is made deeper.',
  lastResort: 'Caps spreads in a panic; loosens discipline without rules.',
  commonDebt: 'Lighter spreads and a common stimulus; looser budgets.',
  unemploymentReinsurance: 'Cushions a member’s jobless in a slump.',
  mobility: 'Workers move to the jobs; regions they leave age.',
  structuralFunds: 'Slowly narrows the gaps between regions.',
  wageFloor: 'Curbs wage competition; slows wage adjustment.',
}

function Ladder({ architecture }: { readonly architecture: Architecture }) {
  const position = ladderPosition(architecture)
  const share = (position / (LADDER.length - 1)) * 100
  return (
    <figure data-ladder aria-label={`The ladder: ${rungOf(architecture)}`} className="mt-6">
      <div className="relative h-2 rounded-full bg-inset">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-accent"
          style={{ width: `${share}%` }}
        />
      </div>
      <ol className="mt-2 grid grid-cols-6 gap-1 text-2xs text-onwood-faint">
        {LADDER.map((rung, index) => (
          <li
            key={rung}
            className={index <= Math.floor(position + 1e-9) ? 'font-semibold text-onwood' : ''}
          >
            {rung}
          </li>
        ))}
      </ol>
    </figure>
  )
}

function TreatyTable({
  chapter,
  adopted,
  onAdopt,
  onPlay,
}: {
  readonly chapter: Chapter
  readonly adopted: Architecture
  readonly onAdopt: (architecture: Architecture) => void
  readonly onPlay: () => void
}) {
  const [proposal, setProposal] = useState<Architecture>(adopted)
  const [verdict, setVerdict] = useState<string | null>(null)
  const council = useMemo(
    () => putToCouncil(adopted, proposal, chapter.crisis),
    [adopted, proposal, chapter.crisis],
  )
  const changed = LEVERS.some((lever) => proposal[lever] !== adopted[lever])

  const move = (lever: Lever, delta: number): void => {
    setProposal((current) => withLever(current, lever, delta))
    setVerdict(null)
  }

  const submit = (): void => {
    if (council.passed) {
      onAdopt(proposal)
      setVerdict('Adopted.')
    } else {
      setVerdict(`Blocked: ${Math.round(council.yes * 100)} % of the area voted yes.`)
    }
  }

  return (
    <section data-treaty aria-labelledby="treaty-heading" className="mt-6 rounded-lg bg-inset p-4">
      <h2 id="treaty-heading" className="font-display text-lg font-semibold text-onwood">
        The treaty table, {chapter.years.split('–')[0]}
      </h2>
      <p className="mt-1 text-sm text-onwood-soft">
        {chapter.crisis ? 'A crisis: the Council is listening.' : 'Calm: the Council guards its powers.'}
      </p>

      <ul className="mt-4 space-y-3">
        {LEVERS.map((lever) => (
          <li key={lever} data-lever={lever} className="flex flex-wrap items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-onwood">
                {LEVER_COPY[lever].name}:{' '}
                <span data-level>{LEVER_COPY[lever].levels[proposal[lever]]}</span>
              </p>
              <p className="text-xs text-onwood-soft">{LEVER_TRADE[lever]}</p>
            </div>
            <button
              type="button"
              aria-label={`Less ${LEVER_COPY[lever].name}`}
              disabled={proposal[lever] === 0}
              onClick={() => move(lever, -1)}
              className="h-8 w-8 rounded-md border border-edge-room text-onwood disabled:cursor-not-allowed disabled:border-transparent disabled:text-onwood-faint"
            >
              −
            </button>
            <button
              type="button"
              aria-label={`More ${LEVER_COPY[lever].name}`}
              disabled={proposal[lever] === LEVER_MAX[lever]}
              onClick={() => move(lever, 1)}
              className="h-8 w-8 rounded-md border border-edge-room text-onwood disabled:cursor-not-allowed disabled:border-transparent disabled:text-onwood-faint"
            >
              +
            </button>
          </li>
        ))}
      </ul>

      <p className="mt-4 text-sm text-onwood">
        Sovereignty given up: <strong data-sovereignty>{sovereigntyCost(proposal) / 10}</strong>{' '}
        rung{sovereigntyCost(proposal) === 10 ? '' : 's'} · {rungOf(proposal)}
      </p>

      {changed && (
        <div data-council className="mt-3">
          <p className="text-xs text-onwood-soft">
            The Council, by share of the area ({Math.round(QUALIFIED_MAJORITY * 100)} % needed):
          </p>
          <ul className="mt-1 flex flex-wrap gap-1 text-xs">
            {council.votes.map((vote) => {
              const member = MEMBERS.find((m) => m.id === vote.member)
              return (
                <li
                  key={vote.member}
                  data-vote={vote.yes ? 'yes' : 'no'}
                  className={`rounded px-2 py-0.5 ${
                    vote.yes ? 'bg-good-surface text-good-onwood' : 'bg-bad-surface text-bad-onwood'
                  }`}
                >
                  {member?.short ?? vote.member} {vote.yes ? 'yes' : 'no'}
                </li>
              )
            })}
          </ul>
          <button
            type="button"
            data-propose
            onClick={submit}
            className="mt-3 rounded-md border border-edge-room px-3 py-1.5 text-sm text-onwood hover:border-edge-accent"
          >
            Put it to the Council
          </button>
        </div>
      )}
      {verdict !== null && (
        <p role="status" className="mt-2 text-sm text-onwood">
          {verdict}
        </p>
      )}

      <button
        type="button"
        data-play-chapter
        onClick={onPlay}
        className="mt-4 block rounded-md border border-edge-accent bg-accent px-4 py-2 text-sm font-semibold text-on-accent shadow-panel transition-colors hover:bg-accent-onwood"
      >
        Play {chapter.years} on what was adopted
      </button>
    </section>
  )
}

export default function CampaignPage() {
  const navigate = useNavigate()
  const { begin } = useRun()
  const [save, setSave] = useState<CampaignSave>(() => loadCampaign())
  const [open, setOpen] = useState<Chapter | null>(null)

  const play = (chapter: Chapter): void => {
    if (chapter.scenario === null) return
    begin({
      institution: 'ecb',
      difficulty: 'medium',
      seed: randomSeed(),
      scenario: chapter.scenario,
      architecture: save.architecture,
    })
    navigate('/play/briefing')
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-12 text-onwood">
      <h1 className="font-display text-3xl font-bold text-onwood">The euro area</h1>
      <p className="mt-3 text-base text-onwood-soft">
        One rate for many economies. Between chapters you build the union
        around it — and every insurance costs sovereignty.
      </p>

      <Ladder architecture={save.architecture} />

      <ol className="mt-8 space-y-3">
        {CHAPTERS.map((chapter) => {
          const record = save.chapters[chapter.id]
          const playable = chapter.scenario !== null
          return (
            <li key={chapter.id} data-chapter={chapter.id} className="border-l-2 border-edge-room pl-3">
              <p className="text-2xs uppercase tracking-[0.14em] text-onwood-faint">{chapter.years}</p>
              <p className="text-sm font-medium text-onwood">{chapter.title}</p>
              <p className="text-xs text-onwood-soft">{chapter.ask}</p>
              {record !== undefined && (
                <p data-chapter-record className="mt-1 text-xs text-onwood">
                  Played: {record.figures.strained} member
                  {record.figures.strained === 1 ? '' : 's'} under strain, sovereignty{' '}
                  {record.figures.sovereignty / 10}.
                </p>
              )}
              {playable ? (
                <button
                  type="button"
                  data-convene={chapter.id}
                  onClick={() => setOpen(chapter)}
                  className="mt-2 text-sm font-semibold text-accent-onwood underline underline-offset-2"
                >
                  Convene the treaty table
                </button>
              ) : (
                <p className="mt-1 text-xs text-onwood-faint">Being built.</p>
              )}
            </li>
          )
        })}
      </ol>

      {open !== null && (
        <TreatyTable
          key={open.id}
          chapter={open}
          adopted={save.architecture}
          onAdopt={(architecture) => setSave(adoptArchitecture(architecture))}
          onPlay={() => play(open)}
        />
      )}

      <nav className="mt-10 flex gap-4 text-sm text-onwood-soft">
        <Link to="/" className="underline underline-offset-2">
          Home
        </Link>
        <button
          type="button"
          onClick={() => {
            setSave(resetCampaign())
            setOpen(null)
          }}
          className="underline underline-offset-2"
        >
          Start the campaign again
        </button>
      </nav>
    </main>
  )
}
