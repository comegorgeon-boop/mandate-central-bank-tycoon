import { seenAtMeeting } from './eventMeeting.ts'
import {
  settlePledge,
  type Pledge,
  type SettledPledge,
  getInstitution,
  isMajorEvent,
  isScheduledMajor,
  type EndConditionResult,
  type Institution,
  type ResolvedEventRecord,
  type ScoreBreakdown,
  type ScoreComponent,
  type SimulationState,
  mandateSummaryFor,
} from '../../simulation/index.ts'

/**
 * The written mandate postmortem.
 *
 * What happened, what the player did well, what they got wrong, and why they
 * have the score they have — numbers in support, never as the headline. Every
 * sentence here is assembled deterministically from data the finished session
 * already carries: `eventLog` for the story, `score.components` (whose
 * `explanation` fields are already written as prose) for the verdict,
 * `guidance` for the promise ledger, `outcome` for how the mandate ended. No
 * randomness, no model — the same finished session always produces the same
 * report, exactly like `features/meeting/brief.ts`.
 */

export interface MandateReport {
  readonly whatHappened: readonly string[]
  readonly whatWentWell: readonly string[]
  readonly whatWentWrong: readonly string[]
  readonly whyThisScore: readonly string[]
}

/** Components a mandate is judged well on: comfortably above the median. */
const WELL_THRESHOLD = 0.62
/** Components a mandate is judged poorly on. */
const WRONG_THRESHOLD = 0.55
const MAX_HIGHLIGHTED = 2


/**
 * The majors a mandate had to answer, procedural and scripted alike.
 *
 * `isMajorEvent` only knows the procedural catalogue, so a historical mandate
 * — whose crises are *all* scripted — came out of this with none. The written
 * report of the euro-area scenario opened with "served 24 of 24 scheduled
 * meetings without a single major crisis to answer", over a mandate containing
 * the Greek programme, the Irish banking collapse, the Italian spread, the
 * three-year refinancing operations and the announcement of September 2012.
 */
/** The meeting whose desk first carried the event (`eventMeeting.ts`). */
function seenLabel(state: SimulationState, record: ResolvedEventRecord): string {
  return `meeting ${seenAtMeeting(state, record)}`
}

function majorEventsIn(state: SimulationState): ResolvedEventRecord[] {
  return state.eventLog
    .filter(
      (record) =>
        isMajorEvent(record.eventId) || isScheduledMajor(state, record.eventId),
    )
    .slice()
}

function describeWhatHappened(
  state: SimulationState,
  outcome: EndConditionResult,
  institution: Institution,
): readonly string[] {
  const paragraphs: string[] = []
  const name = getInstitution(institution).name
  const majors = majorEventsIn(state)
  const minorCount = state.eventLog.length - majors.length
  const meetingsServed = state.meetingIndex

  if (majors.length === 0) {
    paragraphs.push(
      // Not "of N scheduled meetings": `meetingCount` on a fictional run is
      // the tenure horizon, which is the longest anybody *could* serve and is
      // not a schedule. A report that said "served 15 of 64 scheduled" read as
      // a mandate that had skipped forty-nine appointments.
      `${name} served ${meetingsServed} meeting${meetingsServed === 1 ? '' : 's'}` +
        (outcome.status === 'completed'
          ? ' without a single major crisis to answer.'
          : ', before the mandate ended early.') +
        (minorCount > 0
          ? ` ${minorCount} smaller development${minorCount === 1 ? '' : 's'} shaped the path ` +
            'along the way, none of them mandate-defining.'
          : ' The path was unusually quiet throughout.'),
    )
  } else {
    const [first, ...rest] = majors
    paragraphs.push(
      // Titles are present-tense headlines ("A major regional lender
      // collapses overnight"): set after a colon, never inside a clause,
      // where they read "at the first meeting, A major…" and "…seize up
      // nationwide followed." The newswire repeated the title; it is gone.
      seenAtMeeting(state, first) === 1
        ? `The mandate opened already in motion. The first meeting: ${stop(first.title)}`
        : `${capital(seenLabel(state, first))}: ${stop(first.title)}`,
    )
    if (rest.length > 0) {
      paragraphs.push(
        rest.map((record) => `${capital(seenLabel(state, record))}: ${stop(record.title)}`).join(' '),
      )
    }
  }

  if (outcome.status === 'failed' && outcome.summary !== null) {
    // The causes are listed, weighted, under "How it ended" just below: the
    // leading one repeated here printed "spreads reached 383 basis points" twice.
    paragraphs.push(outcome.summary)
  } else if (outcome.status === 'completed' && outcome.triggered !== 'objective_met') {
    // An easy mandate that ends on its objective ends early: the header says
    // "repaired and held in 19 meetings", and this line contradicted it.
    paragraphs.push('The full mandate was served to its scheduled end.')
  }

  return paragraphs
}

/** Ranks components by performance, filtered to a threshold, best/worst first. */
function rankedComponents(
  components: readonly ScoreComponent[],
  threshold: number,
  direction: 'best' | 'worst',
): readonly ScoreComponent[] {
  const filtered = components.filter((component) =>
    direction === 'best' ? component.raw >= threshold : component.raw <= threshold,
  )
  const sorted = [...filtered].sort((a, b) =>
    direction === 'best' ? b.raw - a.raw : a.raw - b.raw,
  )
  return sorted.slice(0, MAX_HIGHLIGHTED)
}

function describeWhatWentWell(state: SimulationState, score: ScoreBreakdown): readonly string[] {
  const paragraphs: string[] = []
  // Market prosperity scores how far valuations sat from what the economy
  // supported: full marks mean nothing was charged, not that anything was
  // achieved. It led "What went well" on a mandate whose equity index sat 53 %
  // below neutral (JOURNAL 38). It stays in the table, where it is a figure.
  const best = rankedComponents(
    score.components.filter((component) => component.id !== 'market_prosperity'),
    WELL_THRESHOLD,
    'best',
  )

  if (best.length > 0) {
    paragraphs.push(best.map((component) => component.explanation).join(' '))
  } else {
    paragraphs.push(
      'Nothing on the record stood out as a genuine strength — this was a mandate ' +
        'that survived rather than one that was steered well.',
    )
  }

  if (state.guidance.brokenPromises === 0 && state.guidance.keptPromises > 0) {
    paragraphs.push(
      // Plurals said, not "(s)", and named as the rate path, so the dated
      // pledge on inflation further down is not read as the same promise
      // (tester round 7, QUESTIONS #66).
      `Every rate path you published was delivered: ${state.guidance.keptPromises === 1 ? 'one kept' : `${state.guidance.keptPromises} kept`}, ` +
        'none broken. Markets learned this institution meant what it said.',
    )
  }

  return paragraphs
}

function describeWhatWentWrong(state: SimulationState, score: ScoreBreakdown): readonly string[] {
  const paragraphs: string[] = []
  const worst = rankedComponents(score.components, WRONG_THRESHOLD, 'worst')

  if (worst.length > 0) {
    paragraphs.push(worst.map((component) => component.explanation).join(' '))
  } else {
    // Nothing crossed the "genuinely weak" bar — but something is always the
    // relative weakest, and "why this score" below names it as the largest
    // gap regardless. Naming it here too, with softer language, keeps the
    // two sections from reading as contradictory.
    const weakest = [...score.components].sort((a, b) => a.raw - b.raw)[0]
    paragraphs.push(
      `Nothing here was genuinely weak, but if anything held the mandate back ` +
        `it was ${weakest.label.toLowerCase()}: ${weakest.explanation}`,
    )
  }

  if (state.guidance.brokenPromises > 0) {
    paragraphs.push(
      `${state.guidance.brokenPromises === 1 ? 'One published rate path was' : `${state.guidance.brokenPromises} published rate paths were`} broken — moved against, ` +
        'walked back with words, or left undelivered at maturity. Every future statement from ' +
        'this institution is discounted for it.',
    )
  }

  return paragraphs
}

/** Below this, the conduct gate is treated as the dominant story, not a footnote. */
const CONDUCT_GATE_DOMINANT = 0.5

/**
 * Above this share of the mandate under cost-push pressure, the moved objective
 * is worth a paragraph.
 *
 * A brush with a supply shock at one meeting out of thirty-two does not change
 * what the mandate was about, and saying so would be noise. A tenth of the
 * mandate does.
 */
const SUPPLY_REGIME_WORTH_SAYING = 0.1

function describeWhyThisScore(
  state: SimulationState,
  score: ScoreBreakdown,
  institution: Institution,
): readonly string[] {
  const inst = getInstitution(institution)
  const paragraphs: string[] = []

  // A conduct gate this severe explains the score on its own — component
  // percentages that still look reasonable would otherwise read as
  // contradicting a score this low, when the two are actually independent.
  if (score.conductGate < CONDUCT_GATE_DOMINANT) {
    const reasons: string[] = []
    if (state.reversalCount > 0) {
      reasons.push(`the rate reversed direction ${state.reversalCount} time(s)`)
    }
    if (state.contradictionCost > 0) {
      reasons.push('the statement repeatedly contradicted the decision')
    }
    if (state.guidance.brokenPromises > 0) {
      reasons.push(state.guidance.brokenPromises === 1 ? 'a published rate path was broken' : `${state.guidance.brokenPromises} published rate paths were broken`)
    }
    // The gate's third term, churn, has no counter on the state: when it was
    // the cause the list came out empty ("…to the economy: . Erratic…",
    // round 5).
    if (reasons.length === 0) {
      reasons.push('the rate was moved further and more often than the economy called for')
    }
    paragraphs.push(
      `Most of what this mandate lost went to conduct rather than to the economy: ` +
        `${reasons.join(', ')}. Erratic, self-contradictory policy is judged independently ` +
        `of how the economy happened to absorb it, and it scaled what the objectives below ` +
        `were worth by a further ×${score.conductGate.toFixed(2)}.`,
    )
  }

  // Said before the components are ranked, because it changes what the ranking
  // means: under a cost-push regime the mandate was not judged on the standing
  // objective at all, and a player who is told that only implicitly — by
  // noticing price stability carries less weight than they expected — has been
  // judged by a rule nobody stated.
  if (score.supplyRegimeShare > SUPPLY_REGIME_WORTH_SAYING) {
    paragraphs.push(
      `Costs were being pushed up from outside domestic demand for much of this mandate, ` +
        `so getting inflation all the way to ${inst.inflationTarget.toFixed(1)} % quickly was a ` +
        `choice of pace with a price in output: the rate slows a cost shock, it does not ` +
        `remove it. The mandate was ` +
        `therefore judged on the objective that regime actually sets — holding the ` +
        `expectations anchor, and keeping the total damage down — with ` +
        `${(score.supplyRegimeShare * 100).toFixed(0)} % of the shift applied. Price stability ` +
        `still counts; it counts for less than it would have in ordinary weather.`,
    )
  }

  const biggestGap = [...score.components].sort(
    (a, b) => b.weight * (1 - b.raw) - a.weight * (1 - a.raw),
  )[0]

  paragraphs.push(
    `${score.conductGate < CONDUCT_GATE_DOMINANT ? 'Among the components, the' : 'The'} largest ` +
      // The gist, not the paragraph again: "what went wrong" and the table
      // already carry it, and the same sentence printed three times was the
      // result page's loudest complaint (tester round 7, QUESTIONS #66).
      `single gap between this mandate and a perfect one was ${biggestGap.label.toLowerCase()} ` +
      `(${biggestGap.gist}).`
  )

  // The currency area's own line, and only where there is one.
  //
  // A single policy rate for members whose inflation, unemployment and
  // borrowing costs differ is the ECB's problem and nobody else's, so a
  // mandate that held the area together should be told it did — and one that
  // let it come apart should be told that the aggregate it was steering by had
  // stopped describing anything. Neither is visible from the area-wide numbers,
  // which is the whole difficulty.
  const cohesion = score.components.find((component) => component.id === 'cohesion')
  if (cohesion !== undefined) {
    paragraphs.push(
      cohesion.raw >= 0.7
        ? `The area held together: ${(cohesion.raw * 100).toFixed(0)} % on cohesion, ` +
            `carrying ${(cohesion.weight * 100).toFixed(0)} % of the scorecard. ` +
            `${cohesion.explanation} A single rate is only a coherent instrument ` +
            `while that stays true.`
        : `The area came apart under this mandate: ${(cohesion.raw * 100).toFixed(0)} % ` +
            `on cohesion, carrying ${(cohesion.weight * 100).toFixed(0)} % of the ` +
            `scorecard. ${cohesion.explanation} The area-wide figures this desk ` +
            `steered by were averages of members living very different economies, ` +
            `and an average is exactly the statistic that hides that.`,
    )
  }

  // Said explicitly, always, whichever way it went. The player who asked for
  // this watched the equity index halve and could not tell whether it had
  // counted — and it had not, so a component that is *sometimes* mentioned
  // when it happens to rank badly would leave the same question open on every
  // mandate where it did not.
  const prosperity = score.components.find(
    (component) => component.id === 'market_prosperity',
  )
  if (prosperity !== undefined) {
    const share = (prosperity.weight * 100).toFixed(0)
    paragraphs.push(
      `Financial markets counted, and here is exactly how much: ` +
        `${(prosperity.raw * 100).toFixed(0)} % on market prosperity, carrying ` +
        `${share} % of the scorecard — below both halves of the mandate, on ` +
        `purpose, because a central bank that maximised asset prices would be ` +
        // The component's own sentence is in the table below and, when it
        // ranks, under "What went well": said a third time here, it was.
        `doing the wrong job.`,
    )
  }

  paragraphs.push(mandateSummaryFor(state.config))

  if (score.priceStabilityGate < 1) {
    paragraphs.push(
      `Price stability fell far enough short to trigger the mandate's own safeguard: the whole ` +
        `score was scaled by a further ×${score.priceStabilityGate.toFixed(2)} because a ` +
        'persistent miss on the primary objective cannot be bought back with strength elsewhere.',
    )
  }

  return paragraphs
}

export function buildMandateReport(
  state: SimulationState,
  outcome: EndConditionResult,
  score: ScoreBreakdown,
  pledge: Pledge | null = null,
): MandateReport {
  const institution = state.config.institution
  const kept = pledge === null ? null : settlePledge(state, pledge)
  const well = describeWhatWentWell(state, score)
  const wrong = describeWhatWentWrong(state, score)
  return {
    whatHappened: describeWhatHappened(state, outcome, institution),
    // The dated objective, judged in the open (`scoring/pledge.ts`): first in
    // its column, because it is the one line the player wrote themselves.
    whatWentWell:
      kept?.verdict === 'met' ? [pledgeLine(kept), ...well] : well,
    whatWentWrong:
      kept?.verdict === 'missed' ? [pledgeLine(kept), ...wrong] : wrong,
    whyThisScore: describeWhyThisScore(state, score, institution),
  }
}

/** The dated objective, in one sentence. Meeting numbers as the player saw them. */
export function pledgeLine(kept: SettledPledge): string {
  if (kept.verdict === 'met') {
    return `You named a date and kept it: inflation was halfway back at meeting ${(kept.metAt ?? kept.by) + 1}, inside the ${kept.by + 1} you promised.`
  }
  if (kept.verdict === 'missed') {
    return `You named a date for inflation, a pledge apart from any rate path, and missed it: inflation was not halfway back by meeting ${kept.by + 1}.`
  }
  return `You named a date, meeting ${kept.by + 1}, that the mandate did not reach.`
}

function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** A headline as a sentence: ends with a full stop unless it already ends with punctuation. */
function stop(title: string): string {
  return /[.!?]$/.test(title) ? title : `${title}.`
}
