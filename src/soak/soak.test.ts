// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { EndConditionId } from '../simulation/types/scoring.ts'
import type { BulletinKind } from '../simulation/explain/bulletin.ts'
import type { CheerKind } from '../simulation/explain/cheers.ts'
import { SCENARIOS } from '../simulation/scenarios/scenarios.ts'
import { CATALOG_IDS, report } from './report.ts'
import { soak } from './soak.ts'

/**
 * **Everything the game contains must be something the game can produce, and
 * nothing it produces may be broken.**
 *
 * `scoring/reachable.test.ts` was written for endings after `council_lost`
 * turned out to be dead; BRIEF (winter 2026) asked for the same guarantee over
 * *everything*: every event, every adviser, every bulletin, every ending,
 * every achievement — and, on every meeting of every mandate played, no
 * `undefined`, `NaN`, `Infinity`, `[object …]` or blank string in anything a
 * screen is built from, and no non-finite number in the economy.
 *
 * It plays every bucket — six fictional, every scenario — under eight chairs,
 * from competent to wrecker, and audits the order line, the brief's inputs,
 * the consequences of three moves, the press, the bulletin, the vote, the
 * debate, the dispatches, the mandate board, the report, the score.
 *
 * Its first run found a press headline reading "Broad equity index gains
 * Infinity % on the quarter" in 1929, and four endings nothing could reach.
 *
 * The full soak is `npx tsx src/soak/run.ts 30` (about two thousand mandates);
 * this sample is the size that still proves reachability on every run.
 */

const tally = soak({ seeds: 5, seedPrefix: 'test' })
const summary = report(tally, CATALOG_IDS)

/**
 * Endings this sample does not have to reach, each with its reason. An
 * exclusion without one is how a dead condition hides in a green test.
 */
const NOT_REQUIRED: Readonly<Partial<Record<EndConditionId, string>>> = {
  loss_of_monetary_control:
    'a warning, not an ending, since winter 2026 (`warnsOnly`, QUESTIONS #29)',
  reappointed: 'not an ending: the hearing passed and the mandate continues',
  deflation_spiral:
    'reachable in 1929 only (7 % of neglectful mandates, dev/endingCandidates.ts) — too rare for this sample; the long soak reaches it',
  depression:
    'reachable in 1929 only (7-10 % of neglectful mandates) — too rare for this sample; the long soak reaches it',
  fragmentation_crisis:
    'ECB wreckers only (13 % fictional, 70-77 % in 2010) — reached by the long soak; asserted below on its own bucket',
}

const ALL_ENDINGS: readonly EndConditionId[] = [
  'mandate_completed',
  'objective_met',
  'objective_missed',
  'inflation_spiral',
  'deflation_spiral',
  'depression',
  'banking_crisis',
  'fragmentation_crisis',
  'currency_dysfunction',
  'loss_of_monetary_control',
  'dismissed',
  'gave_in',
  'not_reappointed',
  'reappointed',
  'council_lost',
]

const BULLETINS: readonly BulletinKind[] = ['post_at_risk', 'guard_broken', 'target_adrift', 'major_event']

/** Achievements this sample cannot earn, with why. */
const ACHIEVEMENTS_NOT_REQUIRED: Readonly<Record<string, string>> = {
  kept_every_word: 'needs the keeper chair to survive to maturity: asserted on its own bucket below',
  every_period:
    'needs every scenario completed on one device; the harness accumulates completions in a set and does earn it in the long soak',
  full_marks: 'a full Fed term at full pace: rare by design, earned in the long soak',
}

describe('the soak: everything reachable, nothing broken', () => {
  it('never crashes', () => {
    expect(tally.crashes, summary).toEqual([])
  })

  it('never puts undefined, NaN, Infinity or a blank on a screen', () => {
    expect(tally.defects.slice(0, 10), summary).toEqual([])
  })

  it('fires every event in the catalogue', () => {
    expect(CATALOG_IDS.events.filter((id) => !tally.events.has(id)), summary).toEqual([])
  })

  it('fires every dated event of every scenario', () => {
    const dated = SCENARIOS.flatMap((scenario) => scenario.events.map((event) => event.id))
    expect(dated.filter((id) => !tally.events.has(id)), summary).toEqual([])
  })

  it('calls every adviser to the table', () => {
    expect(CATALOG_IDS.speakers.filter((id) => !tally.speakers.has(id)), summary).toEqual([])
  })

  it('cheers every kind of success', () => {
    const kinds: readonly CheerKind[] = ['into_zone', 'held_zone', 'closing_streak']
    expect(kinds.filter((kind) => !tally.cheers.has(kind)), summary).toEqual([])
  })

  it('shows every kind of bulletin', () => {
    expect(BULLETINS.filter((kind) => !tally.bulletins.has(kind)), summary).toEqual([])
  })

  it('reaches every ending it does not explicitly excuse', () => {
    const missing = ALL_ENDINGS.filter((id) => !(id in NOT_REQUIRED) && !tally.endings.has(id))
    expect(missing, summary).toEqual([])
  })

  it('reaches the ECB catastrophe on the bucket built around it', () => {
    const euro = soak({
      buckets: [{ institution: 'ecb', difficulty: 'hard', scenario: 'euro_crisis_2010' }],
      policies: ['stubborn', 'max_tight'],
      // 4 until QUESTIONS #52: with energy reaching core only through the anchor,
      // a banking crisis now ends most of these chairs first (19 of 24 at 12
      // seeds), and the spread blows out on 1 of 24 rather than 1 in 8.
      seeds: 12,
      seedPrefix: 'frag',
      auditEveryMeeting: false,
    })
    expect(euro.endings.get('fragmentation_crisis') ?? 0).toBeGreaterThan(0)
  })

  it('can keep every word, on the bucket where a keeper survives', () => {
    // A promise kept needs a chair who publishes a binding path and walks it,
    // and a mandate that lasts long enough to come due: the `keeper` chair in
    // 2021, measured at 5 of 20 (dev probe in JOURNAL 28).
    const kept = soak({
      buckets: [{ institution: 'fed', difficulty: 'medium', scenario: 'transitory_fed_2021' }],
      policies: ['keeper'],
      seeds: 12,
      seedPrefix: 'soak',
      auditEveryMeeting: false,
    })
    expect(kept.achievements.get('kept_every_word') ?? 0).toBeGreaterThan(0)
  })

  it('earns every achievement it does not explicitly excuse', () => {
    const missing = CATALOG_IDS.achievements.filter(
      (id) => !(id in ACHIEVEMENTS_NOT_REQUIRED) && !tally.achievements.has(id),
    )
    expect(missing, summary).toEqual([])
  })
})
