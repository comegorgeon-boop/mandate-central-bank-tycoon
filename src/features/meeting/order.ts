import {
  explainInflation,
  inflationTargetFor,
  unemploymentGap,
  type RunSession,
  publishedView,
  getDifficulty,
  hasArrived,
  type TutorAdvice,
  type PolicyPackage,
  remedyFor,
} from '../../simulation/index.ts'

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
}

/** Percentage points of miss above which an objective is "the" problem. */
const MATERIAL = 0.5

/**
 * Easy's order: the tutor's instruction, exactly (BRIEF, PHASE 2bis, point
 * 3 — "un conseiller me dit absolument tout ce qu'il faut faire"). The
 * command is the move; the detail says what it buys, in meetings.
 */
export function tutorOrder(advice: TutorAdvice): MeetingOrder {
  const bp = advice.basisPoints
  const command =
    bp === 0 ? 'Hold the rate.' : `${bp > 0 ? 'Raise' : 'Cut'} the rate by ${Math.abs(bp)} bp.`
  const goal = `inflation under ${advice.goal.inflationBelow.toFixed(1)} %, unemployment under ${advice.goal.unemploymentBelow.toFixed(1)} %`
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
  const inflation = explainInflation(latent, config)
  const jobsGap = unemploymentGap(latent)

  const priceMiss = inflation.gap
  const absPrice = Math.abs(priceMiss)
  const absJobs = Math.abs(jobsGap)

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

  /* ── Inflation is the problem ─────────────────────────────────────────── */
  if (priceUrgency >= jobsUrgency && absPrice > MATERIAL) {
    const rising = priceMiss > 0
    const leg = inflation.leading
    const outOfReach = Math.abs(priceMiss - inflation.reachable)

    const command = rising
      ? 'Bring inflation back down.'
      : 'Get inflation back up to target.'

    /*
     * **The unreachable share goes in the first sentence, not the second.**
     *
     * This was the other way round, and `dev/orderOnly.ts` found it: a reader
     * that sees only the order line kept tightening into a cost-push shock
     * the rate could not touch, and nine of forty easy mandates ended in a
     * banking crisis of the reader's own making. The clause that prevents
     * exactly that — *"1.2 of those points will not answer to you"* — was in
     * the second sentence, which the quick surface drops to stay inside its
     * word budget.
     *
     * So the one screen that shows a single sentence was showing the single
     * sentence that does not contain the warning. Distance and reachability
     * now travel together, because a distance you cannot close is a
     * different instruction from a distance you can.
     */
    // Only where the difficulty shows shock evidence: the split is computed
    // from the true drivers, and at hard the diagnosis is withheld on purpose
    // (`showsShockEvidence`, QUESTIONS #30).
    const diagnosed = getDifficulty(config.difficulty).showsShockEvidence
    // And only when the unreachable part is *of* the miss: same direction, no
    // larger. Inflation 0.9 below target with energy still pushing up printed
    // "0.9 points below … and 2.4 of them energy" — found playing ECB medium.
    const ofTheMiss =
      Math.sign(priceMiss - inflation.reachable) === Math.sign(priceMiss) &&
      outOfReach <= absPrice + 1e-9
    const unreachable =
      diagnosed && ofTheMiss && leg !== null && leg.answersToRates === 'no' && leg.share > 0.3
    const parts: string[] = [
      unreachable
        ? `${absPrice.toFixed(1)} points ${rising ? 'above' : 'below'} the ${target.toFixed(1)} % objective, and ${outOfReach.toFixed(1)} of them ${leg.label}: the rate can slow those, not remove them.`
        : `${absPrice.toFixed(1)} points ${rising ? 'above' : 'below'} the ${target.toFixed(1)} % objective.`,
    ]

    if (diagnosed && leg !== null && leg.share > 0.3 && !unreachable) {
      parts.push(`Mostly ${leg.label}.`)
    }

    // The cost of inaction, from the engine's own persistence: an unanchored
    // anchor is what turns a miss into a spiral, so that is what is quoted.
    const drift = Math.abs(latent.expectedInflationLong - target)
    if (drift > 0.3) {
      parts.push(
        `Expectations are already ${drift.toFixed(1)} off. Left alone, that is where the next meetings start from.`,
      )
    } else if (rising && absPrice > 1.5) {
      parts.push('Left alone, this is the meeting the anchor starts to move.')
    }

    return { command, detail: parts.join(' '), severity }
  }

  /* ── Unemployment is the problem ──────────────────────────────────────── */
  if (jobsSeen && absJobs > MATERIAL) {
    const slack = jobsGap > 0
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

  /* ── Nothing is far out: the order is to hold, and to say why ─────────── */
  const fragility = latent.fragility
  return {
    command: 'Hold the line.',
    detail:
      (jobsSeen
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
        return { ...found, detail }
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
