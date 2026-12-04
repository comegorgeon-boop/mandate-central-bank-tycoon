import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  STRAIN_SPREAD,
  bankedTotal,
  campaignFigures,
  chapterOfScenario,
  encodeArchitecture,
  rungOf,
  type RunSession,
} from '../../simulation/index.ts'
import { recordChapter } from './storage.ts'

/**
 * A campaign chapter's result: the three figures the campaign is judged on —
 * what was banked, how many members came under strain, and the sovereignty
 * the architecture cost — and the chapter written back to the campaign.
 * Renders nothing for a run outside the campaign.
 */
export function CampaignResult({ session }: { readonly session: RunSession }) {
  const { config } = session.state
  const architecture = config.architecture
  const chapter = chapterOfScenario(config.scenario)
  const figures = architecture === undefined ? null : campaignFigures(session.state, architecture)
  const score = bankedTotal(session.state).total

  useEffect(() => {
    if (architecture === undefined || chapter === null || figures === null) return
    recordChapter(chapter.id, {
      figures,
      score,
      architecture: encodeArchitecture(architecture),
    })
    // Recorded once per finished run: the session does not change under us.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session])

  if (architecture === undefined || chapter === null || figures === null) return null

  return (
    <section data-campaign-result className="mt-4 rounded-lg border-l-4 border-edge-accent bg-inset p-4">
      <h2 className="text-2xs font-semibold uppercase tracking-[0.14em] text-onwood-faint">
        The euro area · {chapter.title}
      </h2>
      <dl className="mt-2 grid grid-cols-3 gap-2 font-mono text-sm">
        <div>
          <dt className="text-2xs uppercase text-onwood-faint">Banked</dt>
          <dd className="tabular-nums text-onwood">{Math.round(score)}</dd>
        </div>
        <div>
          <dt className="text-2xs uppercase text-onwood-faint">Under strain</dt>
          <dd data-strained className="tabular-nums text-onwood">
            {figures.strained}
          </dd>
        </div>
        <div>
          <dt className="text-2xs uppercase text-onwood-faint">Sovereignty</dt>
          <dd className="tabular-nums text-onwood">{figures.sovereignty / 10}</dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-onwood-soft">
        Under strain: a member whose spread reached {STRAIN_SPREAD} bp. Built: {rungOf(architecture)}.
      </p>
      <Link
        to="/campaign"
        data-back-to-campaign
        className="mt-2 inline-block text-sm font-semibold text-accent-onwood underline underline-offset-2"
      >
        Back to the treaty table
      </Link>
    </section>
  )
}
