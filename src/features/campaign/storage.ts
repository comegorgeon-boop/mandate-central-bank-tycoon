import {
  LAUNCH_ARCHITECTURE,
  decodeArchitecture,
  encodeArchitecture,
  signable,
  type Architecture,
  type CampaignFigures,
  type ChapterId,
  type Difficulty,
  type TableDecision,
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

/** The construction campaign: one decision per treaty table, in order. */
const CONSTRUCTION_KEY = 'mandate.construction.v1'

export function loadConstruction(): readonly TableDecision[] {
  try {
    const raw = globalThis.localStorage?.getItem(CONSTRUCTION_KEY)
    if (raw === null || raw === undefined) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const decisions: TableDecision[] = []
    for (const entry of parsed as Array<{ a?: unknown; admitted?: unknown }>) {
      const architecture = typeof entry.a === 'string' ? decodeArchitecture(entry.a) : null
      if (architecture === null) break
      // A construction saved before institutions waited for their crisis
      // (BRIEF, PHASE 2bis, point 8) stops at the first table it could no
      // longer sign: the rest of it is a history that cannot happen now.
      const previous = decisions[decisions.length - 1]?.architecture ?? LAUNCH_ARCHITECTURE
      if (!signable(previous, architecture, decisions.length)) break
      decisions.push({
        architecture,
        ...(typeof entry.admitted === 'boolean' ? { admitted: entry.admitted } : {}),
      })
    }
    return decisions
  } catch {
    return []
  }
}

export function saveConstruction(decisions: readonly TableDecision[]): void {
  try {
    globalThis.localStorage?.setItem(
      CONSTRUCTION_KEY,
      JSON.stringify(
        decisions.map((d) => ({
          a: encodeArchitecture(d.architecture),
          ...(d.admitted === undefined ? {} : { admitted: d.admitted }),
        })),
      ),
    )
  } catch {
    // Not remembered; the campaign continues in this tab.
  }
}

const DIFFICULTY_KEY = 'mandate.campaign.difficulty'

/**
 * The campaign's difficulty, the same scale as the rate game (BRIEF, PHASE
 * 2bis, point 8): what the treaty table tells you, and the chair you take.
 */
/** Whether a difficulty was ever chosen for the campaign (storyboard, screen 0). */
export function campaignDifficultyChosen(): boolean {
  try {
    return globalThis.localStorage?.getItem(DIFFICULTY_KEY) != null
  } catch {
    return false
  }
}

export function loadCampaignDifficulty(): Difficulty {
  try {
    const raw = globalThis.localStorage?.getItem(DIFFICULTY_KEY)
    // A newcomer starts on easy, as in the rate game's setup: the adviser
    // names the package, which answers "where do I go" at the first table
    // (phase 5). Medium used to be the default because it predates the
    // difficulty choice. A stored choice is kept.
    return raw === 'medium' || raw === 'hard' ? raw : 'easy'
  } catch {
    return 'easy'
  }
}

export function saveCampaignDifficulty(difficulty: Difficulty): void {
  try {
    globalThis.localStorage?.setItem(DIFFICULTY_KEY, difficulty)
  } catch {
    // A browser that refuses storage plays at the default next time.
  }
}
