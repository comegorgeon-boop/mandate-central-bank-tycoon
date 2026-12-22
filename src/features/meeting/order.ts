import {
  inflationTargetFor,
  unemploymentGap,
  type RunSession,
  publishedView,
  hasArrived,
  type TutorAdvice,
  type PolicyPackage,
  remedyFor,
  projectSeries,
  forecastDrift,
  MEETINGS_PER_YEAR,
} from '../../simulation/index.ts'
import { HORIZON } from './cockpit/readings.ts'

/**
 * How far ahead the order looks, in meetings: half a year, chosen before
 * measuring (#62). A rate move lands hardest four to eight meetings out; the
 * order has to see at least the near half of that, or it reads a recovery
 * already under way as slack to fill and a slump already under way as calm.
 */
const AHEAD = 4

/** Where a hold takes core inflation and unemployment, as changes from today. */
function holdingDrift(session: RunSession): { readonly core: number; readonly jobs: number } {
  const series = projectSeries(session.state, { actions: [], communication: null }, ['core_inflation', 'unemployment'], AHEAD)
  const core = series?.find((entry) => entry.seriesId === 'core_inflation')
  const jobs = series?.find((entry) => entry.seriesId === 'unemployment')
  // With the events' mean drift, as the cockpit's forecast draws it (QUESTIONS #70).
  const { difficulty, scenario } = session.state.config
  const drift = (series: 'core' | 'jobs') => forecastDrift(difficulty, series, AHEAD, scenario !== null)
  return {
    core: core === undefined ? 0 : core.holding - core.now + drift('core'),
    jobs: jobs === undefined ? 0 : jobs.holding - jobs.now + drift('jobs'),
  }
}

/**
 * The order: what to do at this meeting, in the imperative, with a number.
 *
 * ## What this replaces, and why a description is not enough
 *
 * > "LA LIGNE DU HAUT DEVIENT UN ORDRE. À l'impératif, propre à CETTE réunion,
 * > avec la distance et le coût de l'inaction : « Faites redescendre
 * > l'inflation. Sans resserrement, deux points de plus d'ici trois
 * > réunions. » Plus jamais « 1 going right »."
 *
 * The diagnosis behind it is the sharpest thing anyone has said about this
 * game: **a PDF describes, a game commands.** The screen was handing the
 * player a *state* — one going right, two going wrong, inflation 4.8 — when
 * what a person sitting down to a decision needs is a *diagnosis* and an
 * instruction. "1 going right" is not even a description. It is a tally of
 * descriptions.
 *
 * So every meeting now opens with a sentence that has three parts, and the
 * test beside this file asserts all three on every meeting of every mandate:
 *
 *  1. **A verb addressed to the player.** Imperative, second person, an action
 *     they can take at this meeting.
 *  2. **A number to close.** The distance, stated.
 *  3. **The cost of doing nothing**, where the engine can see one.
 *
 * ## Why it can be this definite
 *
 * Because the engine knows. `explainInflation` reads the Phillips and headline
 * equations back term by term, so the order can name the leg that is actually
 * driving the miss and say whether the rate reaches it. That is the difference
 * between "inflation is 4.8 %" and "two of those points are energy, and the
 * rate cannot touch them."
 *
 * ## What it must never become
 *
 * A recommendation of a specific move. The order names the *objective* and the
 * distance; choosing the instrument and the size is the game, and a line that
 * said "raise 50 bp" would be playing it for the player. On easy the staff are
 * allowed to go further — that is what `meetingLine.ts` is for — and this stays
 * on the objective at every difficulty.
 */

export interface MeetingOrder {
  /** The imperative sentence. Always begins with a verb. */
  readonly command: string
  /** The distance and, where there is one, the cost of inaction. */
  readonly detail: string
  /** How loud the banner is. */
  readonly severity: 'calm' | 'watch' | 'urgent'
  /**
   * Why the order reads against the forecast under it, in one sentence: shown
   * even on the compact banner, which drops the detail for the goal (tester
   * round 10: "Raise the rate by 25 bp" over "further" on both lines, "No
   * reason was given anywhere" — the reason was in the hidden detail).
   */
  readonly why?: string
}

/** Percentage points of miss above which an objective is "the" problem. */
const MATERIAL = 0.5

/**
 * Where a print sits against its zone, judged as the gauge's chip judges it
 * (`verdictOf`): on the figure as printed, one decimal, the edges inclusive.
 * +1 above the zone, −1 below, 0 inside (QUESTIONS #68). The order read the
 * unrounded miss against 0.5 and the chip the printed figure against the
 * printed zone, so 2.54 % read "Bring inflation back down." over a chip
 * saying "on target" (tester round 8).
 */
export function zoneSide(value: number, objective: number, tolerance = MATERIAL): -1 | 0 | 1 {
  const printed = (x: number) => Math.round(x * 10) / 10
  const v = printed(value)
  if (v > printed(objective + tolerance)) return 1
  if (v < printed(objective - tolerance)) return -1
  return 0
}

/**
 * How far inside its zone a price order still stands once it was given
 * (QUESTIONS #68): the order's hysteresis. A print flickering about the
 * zone's edge — 2.6, 2.4, 2.6 — flipped the order at every meeting between
 * "Bring inflation back down." and something else (tester round 8: "the
 * order line flips almost every meeting"). The order now leaves a price
 * objective only once the print is back inside by more than this, or has
 * been inside for two prints running.
 */
const STICKY = 0.3

/**
 * Easy's order: the tutor's instruction, exactly (BRIEF, PHASE 2bis, point
 * 3 — "un conseiller me dit absolument tout ce qu'il faut faire"). The
 * command is the move; the detail says what it buys, in meetings.
 */
/** The cockpit forecast's horizon in words, from its own constant: "Two years out". */
const FORECAST_OUT = (() => {
  const years = HORIZON / MEETINGS_PER_YEAR
  const word = ['No', 'One', 'Two', 'Three', 'Four'][years] ?? String(years)
  return `${word} ${years === 1 ? 'year' : 'years'} out`
})()

export function tutorOrder(advice: TutorAdvice): MeetingOrder {
  const bp = advice.basisPoints
  const command =
    bp === 0 ? 'Hold the rate.' : `${bp > 0 ? 'Raise' : 'Cut'} the rate by ${Math.abs(bp)} bp.`
  const goal = `inflation without energy under ${advice.goal.inflationBelow.toFixed(1)} %, unemployment under ${advice.goal.unemploymentBelow.toFixed(1)} %`
  // Sooner, not nearer (QUESTIONS #70): where the move reads "further" on
  // both lines of the two-year forecast, the order says why in place of the
  // goal's bars (they are on the goal line above). The tutor and the forecast
  // read the same road; they answer different questions.
  const against = bp !== 0 && advice.twoYears.core <= 0 && advice.twoYears.jobs <= 0
  if (against) {
    const reach = advice.meetingsToGoal
    const held = advice.holdMeetingsToGoal
    const sooner =
      reach === null
        ? 'It ends nearest the goal'
        : held === null
          ? `It reaches the goal in ${reach} ${reach === 1 ? 'meeting' : 'meetings'}; holding does not`
          : held > reach
            ? `Goal in ${reach} ${reach === 1 ? 'meeting' : 'meetings'}, not ${held} if you hold`
            : `Goal in ${reach} ${reach === 1 ? 'meeting' : 'meetings'} either way; this is the staff's own move`
    const after = reach === null ? '' : ', but reaching the goal ends the mandate first'
    return { command, detail: `${sooner}. ${FORECAST_OUT} holding lands nearer target${after}.`, severity: 'watch', why: `${sooner}.` }
  }
  const when =
    advice.meetingsToGoal === null
      ? `It is the shortest road to the goal: ${goal}.`
      : advice.meetingsToGoal <= 1
        ? `Do it and you reach the goal: ${goal}.`
        : `Do it and the goal is ${advice.meetingsToGoal} meetings away: ${goal}.`
  return { command, detail: when, severity: 'watch' }
}

export function readOrder(session: RunSession): MeetingOrder {
  const { state } = session
  const { config } = state
  // The published economy, as on every other screen: the order is the line
  // the player is told is the only one to read, so it cannot be the one line
  // that reads the truth. `explain/published.ts`.
  const latent = publishedView(state, session.observation)
  const target = inflationTargetFor(config)
  const jobsGap = unemploymentGap(latent)

  // On the board's figure, inflation without energy (QUESTIONS #52). Energy
  // has its own line under the gauge, said once, as out of reach.
  const priceMiss = latent.inflationCore - target
  const absPrice = Math.abs(priceMiss)
  const absJobs = Math.abs(jobsGap)
  // Where the chips stand (QUESTIONS #68): the order never commands against
  // what the gauge's own word says.
  const priceSide = zoneSide(latent.inflationCore, target)
  const jobsSide = zoneSide(latent.unemployment, latent.naturalUnemployment)
  // The order's hysteresis: last meeting's print, on the same side, keeps a
  // price order standing a little inside the zone (`STICKY`).
  const before = session.previousObservation === null ? null : publishedView(state, session.previousObservation)
  const priceSideBefore = before === null ? 0 : zoneSide(before.inflationCore, target)
  const sticky = priceSide === 0 && priceSideBefore !== 0 && Math.sign(priceMiss) === priceSideBefore && absPrice > STICKY

  // Which objective is further out, in its own units. Unemployment is scaled
  // because a point of unemployment gap and a point of inflation miss are not
  // the same amount of trouble — the engine's own score weights say so, and
  // this is the same judgement in one number.
  //
  // Before employment has arrived (`opening/opening.ts`) the order speaks of
  // inflation only: a first-meeting player shown one figure must not be
  // commanded about a second one they cannot see.
  const jobsSeen = hasArrived('employment', config, state.meetingIndex)
  const priceUrgency = absPrice
  const jobsUrgency = jobsSeen ? absJobs * 0.8 : 0

  const severity: MeetingOrder['severity'] =
    Math.max(priceUrgency, jobsUrgency) > 2
      ? 'urgent'
      : Math.max(priceUrgency, jobsUrgency) > MATERIAL
        ? 'watch'
        : 'calm'

  // Where a hold takes both, half a year out (#62). Round 5 was told "Put
  // people back to work." at a 0 % rate with growth at 8.7 %, and "Hold the
  // line." at 14 % with growth at −16.7 %: the order read today's gap and
  // nothing about where it was going.
  const drift = holdingDrift(session)
  const priceAhead = priceMiss + drift.core
  const jobsAhead = jobsGap + drift.jobs
  // The ECB's mandate is price stability first (Treaty, Art. 127): it is
  // told about jobs only when prices are within the zone (round 5: "Put
  // people back to work." with core inflation rising).
  const ecb = config.institution === 'ecb'

  /* ── Inflation is the problem ─────────────────────────────────────────── */
  if ((priceUrgency >= jobsUrgency || ecb || sticky) && (priceSide !== 0 || sticky)) {
    const rising = priceMiss > 0
    // Inside the zone the chip reads "on target": the order keeps its
    // direction without saying the figure is off it.
    if (sticky) {
      return {
        command: rising ? 'Keep inflation coming down.' : 'Keep inflation coming up.',
        detail: `Without energy, ${absPrice.toFixed(1)} points ${rising ? 'above' : 'below'} the ${target.toFixed(1)} % objective: back inside its zone, not yet on it.`,
        severity: 'calm',
      }
    }
    // A hold already carries it past the objective within half a year
    // (QUESTIONS #73): "Bring inflation back down." beside "0.9 % = if you
    // hold" told the player to tighten into an undershoot (tester round 10).
    if (rising ? priceAhead <= 0 : priceAhead >= 0) {
      return {
        command: rising ? 'Let inflation come down on its own.' : 'Let inflation come back up on its own.',
        detail: `Without energy, ${absPrice.toFixed(1)} points ${rising ? 'above' : 'below'} the ${target.toFixed(1)} % objective; ${Math.abs(priceAhead).toFixed(1)} ${priceAhead > 0 ? 'above' : 'below'} in half a year if you hold.`,
        severity: 'calm',
      }
    }
    const command = rising
      ? 'Bring inflation back down.'
      : 'Get inflation back up to target.'

    /*
     * The miss is now inflation without energy (QUESTIONS #52), so it no
     * longer needs the clause that once kept an order-only reader from
     * tightening into energy (`dev/orderOnly.ts`, nine of forty easy mandates
     * lost to a banking crisis): the energy is not in the number. It has its
     * own line under the gauge, said once, as out of reach.
     */
    const parts: string[] = [
      `Without energy, ${absPrice.toFixed(1)} points ${rising ? 'above' : 'below'} the ${target.toFixed(1)} % objective.`,
    ]

    // The cost of inaction, from the engine's own persistence: an unanchored
    // anchor is what turns a miss into a spiral, so that is what is quoted.
    const anchorDrift = Math.abs(latent.expectedInflationLong - target)
    if (anchorDrift > 0.3) {
      parts.push(
        `Expectations are already ${anchorDrift.toFixed(1)} off. Left alone, that is where the next meetings start from.`,
      )
    } else if (rising && absPrice > 1.5) {
      parts.push('Left alone, this is the meeting the anchor starts to move.')
    }

    return { command, detail: parts.join(' '), severity }
  }

  /* ── Unemployment is the problem ──────────────────────────────────────── */
  // Only while a hold leaves it a problem half a year out, and never toward
  // easing while inflation is heading above target: that is the order asking
  // for the thing that makes the next one.
  const slackNow = jobsGap > 0
  const stillThere = Math.abs(jobsAhead) > MATERIAL && jobsAhead > 0 === slackNow
  const easingIntoInflation = slackNow && priceAhead > MATERIAL
  if (jobsSeen && jobsSide !== 0 && stillThere && !easingIntoInflation) {
    const slack = slackNow
    return {
      command: slack
        ? 'Put people back to work.'
        : 'Take the heat out of the labour market.',
      detail:
        `${absJobs.toFixed(1)} points ${slack ? 'above' : 'below'} the sustainable rate. ` +
        (slack
          ? 'Every meeting it stays there is a cohort that does not get hired back.'
          : 'Pay is being bid up, and that arrives in prices a few meetings later.'),
      severity,
    }
  }

  /* ── Far out ahead, if not yet today ──────────────────────────────────── */
  // A hold that walks into a miss is not "Hold the line": today's figure,
  // then where a hold takes it.
  const priceAheadUrgency = Math.abs(priceAhead)
  const jobsAheadUrgency = jobsSeen ? Math.abs(jobsAhead) * 0.8 : 0
  if (priceAheadUrgency > MATERIAL && (priceAheadUrgency >= jobsAheadUrgency || ecb)) {
    const rising = priceAhead > 0
    // Today's print inside its zone reads "on target" on the chip: the order
    // says where a hold is taking it, not that it is off target now.
    const offNow = priceSide !== 0 && priceSide === (rising ? 1 : -1)
    return {
      command: offNow
        ? rising ? 'Bring inflation back down.' : 'Get inflation back up to target.'
        : rising ? 'Keep inflation from rising.' : 'Keep inflation from falling.',
      detail: `Without energy, ${absPrice.toFixed(1)} points ${priceMiss > 0 ? 'above' : 'below'} the ${target.toFixed(1)} % objective; ${priceAheadUrgency.toFixed(1)} ${rising ? 'above' : 'below'} in half a year if you hold.`,
      severity: 'watch',
    }
  }
  if (jobsAheadUrgency > MATERIAL && !(jobsAhead > 0 && priceAhead > MATERIAL)) {
    const slack = jobsAhead > 0
    const offNow = jobsSide !== 0 && jobsSide === (slack ? 1 : -1)
    return {
      command: offNow
        ? slack ? 'Put people back to work.' : 'Take the heat out of the labour market.'
        : slack ? 'Keep unemployment from rising.' : 'Keep the labour market from overheating.',
      detail: `${absJobs.toFixed(1)} points ${jobsGap > 0 ? 'above' : 'below'} the sustainable rate; ${Math.abs(jobsAhead).toFixed(1)} ${slack ? 'above' : 'below'} in half a year if you hold.`,
      severity: 'watch',
    }
  }

  /* ── Nothing is far out: the order is to hold, and to say why ─────────── */
  const fragility = latent.fragility
  return {
    command: 'Hold the line.',
    detail:
      (jobsSeen && absJobs > MATERIAL
        ? `Unemployment ${absJobs.toFixed(1)} from sustainable, and closing on its own at this rate. `
        : jobsSeen
        ? `Inflation ${absPrice.toFixed(1)} from target, unemployment ${absJobs.toFixed(1)} from sustainable. `
        : `Inflation ${absPrice.toFixed(1)} from target — inside the zone. `) +
      (fragility > 45
        ? 'Calm is where the next crisis is being built — the longer this lasts the larger it lands.'
        : 'Nothing needs fixing. The job is not to break it.'),
    severity,
  }
}

/**
 * The order the banner leads with, and the package "Do it" submits.
 *
 * Easy: the tutor's exact move. Elsewhere, **an alarm comes with its remedy**
 * (BRIEF, PHASE 2bis, point 6): a severe warning that has one takes the order
 * line, and "Do it" carries it out. Found by playing ECB medium to the end:
 * "Mandate at risk" sat under "Hold the line. Nothing needs fixing." for the
 * one meeting the player had, and the mandate died of a market a tool on the
 * desk could have calmed. Otherwise the reading of the board, with no button.
 */
/**
 * What winning back the Council costs on prices at the ECB (QUESTIONS #70):
 * "Win back the Council: cut by 25 bp" with inflation at 3.8 % and rising,
 * under a mandate that says prices win (tester round 9). Empty when the
 * room's move does not work against the price objective.
 */
export function councilPrice(session: RunSession, id: string, pkg: PolicyPackage): string {
  if (id !== 'council_lost' || session.state.config.institution !== 'ecb') return ''
  const move = pkg.actions.find((action) => action.instrument === 'policy_rate')?.magnitude ?? 0
  const core = publishedView(session.state, session.observation).inflationCore
  const side = zoneSide(core, inflationTargetFor(session.state.config))
  if ((move < 0 && side > 0) || (move > 0 && side < 0)) {
    return ` It costs on prices: inflation without energy is ${side > 0 ? 'above' : 'below'} its zone, and at the ECB prices come first.`
  }
  return ''
}

export function leadingOrder(
  session: RunSession,
  tutor: TutorAdvice | null,
): {
  readonly order: MeetingOrder
  readonly follow: PolicyPackage | null
  /**
   * Early notice of the fast endings — banks, spreads, markets, each over in
   * two meetings — while they are only being watched: the warning and its
   * remedy in one line, under the order rather than in place of it. Three
   * hand-played ECB games each ended on one of them with a single meeting of
   * notice; the watch stage before it sat folded under "Watching: N things".
   * Measured under competent play, these are watched on 15–21 % of meetings,
   * against 70–81 % for the slow ones, so the line is news, not wallpaper.
   */
  readonly early: readonly { readonly line: string; readonly pkg: PolicyPackage }[]
} {
  const institution = session.state.config.institution
  const room = { observation: session.observation, difficulty: session.state.config.difficulty }
  const early = [...session.outcome.warnings]
    .sort((a, b) => b.meetingsHeld - a.meetingsHeld)
    .filter((warning) => warning.severity === 'watch' && warning.meetingsToTrigger !== null && warning.meetingsToTrigger <= 2)
    .map((warning) => {
      const remedy = remedyFor(warning.id, institution, room)
      return remedy === null
        ? null
        : { line: `Risk: ${warning.label.toLowerCase()}. ${remedy.command}`, pkg: remedy.pkg }
    })
    .filter((entry): entry is { line: string; pkg: PolicyPackage } => entry !== null)
    // One line, the most advanced: a played ECB room showed banks, spreads and
    // markets watched at once — three lines, thirty-six words on a surface
    // budgeted at sixty-five, for remedies that are mostly the same liquidity.
    .slice(0, 1)
  if (tutor !== null) return { order: tutorOrder(tutor), follow: tutor.pkg, early }
  const remedy =
    session.outcome.warnings
      // Severe, or within two meetings of ending the mandate. The Council's
      // strain sat folded under "Watching: 4 things" for three meetings and
      // turned severe with one left — found by losing a hand-played game to it.
      .filter(
        (warning) =>
          warning.severity === 'severe' ||
          (warning.meetingsToTrigger !== null &&
            warning.meetingsHeld > 0 &&
            warning.meetingsToTrigger - warning.meetingsHeld <= 2),
      )
      .map((warning) => {
        const found = remedyFor(warning.id, institution, room)
        if (found === null) return null
        // Before it is severe the warning's own sentence is nowhere on the
        // screen, so the banner carries it — "cut by 50 bp, as the room
        // wants" with no word of how long the room has been against you was
        // a command without its reason (hand-played ECB game 5).
        const detail = warning.severity === 'severe' ? found.detail : `${warning.message} ${found.detail}`
        return { ...found, detail: `${detail}${councilPrice(session, warning.id, found.pkg)}` }
      })
      .find((found) => found !== null) ?? null
  const reading = readOrder(session)
  if (remedy === null) return { order: reading, follow: null, early }
  return {
    order: { ...reading, command: remedy.command, detail: remedy.detail, severity: 'watch' },
    follow: remedy.pkg,
    early: [],
  }
}
