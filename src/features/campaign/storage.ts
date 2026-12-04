import {
  LAUNCH_ARCHITECTURE,
  decodeArchitecture,
  encodeArchitecture,
  type Architecture,
  type CampaignFigures,
  type ChapterId,
} from '../../simulation/index.ts'

/**
 * The euro-area campaign, remembered in this browser and nowhere else: the
 * architecture the Council has adopted, and what each chapter came to.
 */
const CAMPAIGN_KEY = 'mandate.campaign.v1'

export interface ChapterRecord {
  readonly figures: CampaignFigures
  readonly score: number
  /** The architecture it was played on, four digits. */
  readonly architecture: string
}

export interface CampaignSave {
  readonly architecture: Architecture
  readonly chapters: Readonly<Partial<Record<ChapterId, ChapterRecord>>>
}

const FRESH: CampaignSave = { architecture: LAUNCH_ARCHITECTURE, chapters: {} }

export function loadCampaign(): CampaignSave {
  try {
    const raw = globalThis.localStorage?.getItem(CAMPAIGN_KEY)
    if (raw === null || raw === undefined) return FRESH
    const parsed = JSON.parse(raw) as { architecture?: unknown; chapters?: unknown }
    const architecture =
      typeof parsed.architecture === 'string' ? decodeArchitecture(parsed.architecture) : null
    const chapters =
      typeof parsed.chapters === 'object' && parsed.chapters !== null
        ? (parsed.chapters as CampaignSave['chapters'])
        : {}
    return { architecture: architecture ?? LAUNCH_ARCHITECTURE, chapters }
  } catch {
    return FRESH
  }
}

function write(save: CampaignSave): void {
  try {
    globalThis.localStorage?.setItem(
      CAMPAIGN_KEY,
      JSON.stringify({
        architecture: encodeArchitecture(save.architecture),
        chapters: save.chapters,
      }),
    )
  } catch {
    // Not remembered; the campaign continues in this tab.
  }
}

export function adoptArchitecture(architecture: Architecture): CampaignSave {
  const next = { ...loadCampaign(), architecture }
  write(next)
  return next
}

export function recordChapter(chapter: ChapterId, record: ChapterRecord): void {
  const current = loadCampaign()
  write({ ...current, chapters: { ...current.chapters, [chapter]: record } })
}

export function resetCampaign(): CampaignSave {
  write(FRESH)
  return FRESH
}
