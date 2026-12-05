import type { Difficulty } from '../types/core.ts'
import type { ShockCharacter } from '../types/events.ts'
import { MEETING_COUNT } from './time.ts'

/**
 * Difficulty changes the decision problem, not just the damage multiplier.
 *
 * Easy gives the player a mostly visible state with short, legible lags.
 * Hard forces inference: noisier and later data, larger revisions, occasional
 * missing releases, longer and more dispersed transmission lags, bigger and
 * more frequent shocks, and a stricter credibility system.
 *
 * The axis added last is the most important one, and it is about *what problem
 * is set* rather than how well it can be seen. Before it existed, the six
 * mandate-opening crises were drawn uniformly and two of them were pure
 * cost-push, so a third of easy mandates opened on stagflation — the hardest
 * problem in monetary policy, served in the tutorial. Measured over 200 seeds
 * of competent play, the *draw* decided more than half the final score before
 * the player's first decision: on ecb/easy a supply opener scored 3117 against
 * 7039 for a political one, and beat doing nothing by only 300 points, because
 * under a cost-push shock there is genuinely almost nothing policy can do.
 * `shockMix`, `costPushCeiling` and `openingCrisisCharacters` below are what
 * make the *kind* of shock a property of the difficulty rather than of luck.
 */
export interface DifficultyConfig {
  readonly id: Difficulty
  readonly meetingCount: number
  /** Multiplier on every stochastic shock innovation. */
  readonly shockScale: number
  /** Multiplier on observation measurement noise. */
  readonly observationNoiseScale: number
  /** Multiplier on the size of data revisions. */
  readonly revisionScale: number
  /** Probability that a lagged statistical release is simply missing. */
  readonly missingObservationProbability: number
  /** Multiplier on the width of forecast fan charts. */
  readonly forecastUncertaintyScale: number
  /** Meetings subtracted from every publication lag. Never below zero. */
  readonly publicationLagRelief: number
  /** Probability that an event fires in a given inter-meeting interval. */
  readonly eventProbability: number
  /** Multiplier on event effect sizes. */
  readonly eventSeverityScale: number
  /**
   * Multiplier on the selection weight of each kind of shock.
   *
   * Zero silences a character outright; one leaves the catalog's own weights
   * alone. This is the difficulty's answer to "what am I being asked to
   * solve", and it is deliberately a weight rather than a filter, so a rare
   * supply shock on easy is still possible — it is the *diet* of them that
   * changes, not their existence.
   */
  readonly shockMix: Readonly<Record<ShockCharacter, number>>
  /**
   * Outstanding cost-push pressure above which no further *adverse* supply
   * event may fire, in units of `latent.supplyShock`.
   *
   * The player's report was "massive energy inflation, then a simultaneous
   * supply shock, unemployment gone, no playable move". Measured, 35-38 % of
   * easy runs fired two cost-push events within two meetings — so simultaneity
   * was the modal outcome of an unconstrained draw, not bad luck. This is the
   * guard, and it is stated against the *economy* rather than against the
   * event log for the same reason every other eligibility rule is: whether an
   * event can happen must be a pure function of the state, so the same economy
   * always presents the same menu. It clears itself as the shock decays, and
   * it never blocks *relieving* supply news — good news that needs permission
   * to happen is not good news the player will ever meet.
   *
   * `Infinity` removes the guard, which is what hard mode wants: shocks that
   * pile onto one another are its whole subject.
   */
  readonly costPushCeiling: number
  /**
   * Added to the weight long-run expectations put on the objective itself.
   *
   * Above zero on easy only (BRIEF, PHASE 2bis, point 3: follow the tutor and
   * you win). Measured before it, the binding constraint on easy was the
   * anchor, and it was circular: long-run expectations took most of their
   * cue from short-run ones, which took theirs from long-run ones, so an
   * anchor inherited at 2.9 % stayed there however hard the rate worked, core
   * converged on it, and a 2.5 % bar was out of reach in many seeds whatever
   * the policy — a tutor with perfect foresight lost three in ten, a bot
   * holding unemployment at the bar did no better. A tutorial's public
   * believes the objective sooner.
   */
  readonly targetPull: number
  /**
   * Scales the ambient cost-push drift (the supply process in
   * `config/shocks.ts`), on top of `shockScale`.
   *
   * Easy's is zero (BRIEF, PHASE 2bis, point 3: follow the tutor and you
   * win): energy shocks reach a tutorial only as named events. Measured before it: the drift alone carried headline from 3.4 % to
   * 7 % over fifteen meetings on easy seeds, with core near 3.5 % and no
   * event at all — energy inflation the rate barely touches, in the mode that
   * promises problems with a right answer, and the reason a tutor with
   * perfect foresight still lost three seeds in ten.
   */
  readonly ambientSupplyScale: number
  /**
   * How fast the real economy answers: scales the output gap's motion, core
   * inflation's adjustment and unemployment's, never the shocks.
   *
   * Three on easy and medium, one on hard (BRIEF, PHASE 2bis, point 5). The
   * transmission kernel was shortened to peak a meeting after the decision,
   * and measured, it changed almost nothing a player could see: a 100 bp rise
   * moved inflation by 0.08 and unemployment by 0.02 four meetings later,
   * because the output gap is an integrator — a real-rate gap shifts it by a
   * few hundredths a meeting — and prices and jobs follow the gap slowly in
   * turn. The delay the player complained of lived there, not in the kernel.
   * Hard keeps the realistic tempo, and Friedman's lesson with it.
   */
  readonly economyTempo: number
  /**
   * How much faster the policy impulse reaches demand (the output gap): 1.5
   * on easy and medium, 1 on hard. Separate from `economyTempo`, which speeds
   * prices and jobs, because growth is the gap's rate of change: at three
   * times the impulse, a loose start printed double-digit growth. Measured
   * with competent play, 1.5 keeps easy and medium growth inside 3.4 % and
   * 8.3 %, against 3.6 % and 7.1 % at 1, and +100 bp moves unemployment by
   * 0.1 four meetings out.
   */
  readonly demandTempo: number
  /**
   * Which kinds of crisis may open the mandate, or null for no scripted
   * opener.
   *
   * Easy opens on a healthy economy broken by a named event (see
   * `events/openingCrisis.ts`) so the player sees the baseline, sees the
   * cause, and knows what to repair — but only from the characters where a
   * repair exists. The two supply majors are excluded here rather than
   * removed from the catalog: they can still be drawn later in an easy
   * mandate, once the player has had meetings to learn the instrument on a
   * problem it can actually solve.
   */
  readonly openingCrisisCharacters: readonly ShockCharacter[] | null
  /**
   * The goal that ends this mode, for a mode that ends on a goal rather than a
   * clock. Null everywhere but easy.
   *
   * A tutorial does not have a duration, it has a purpose. Easy ran twelve
   * meetings because that was the number the transmission calibration needed
   * to make a rate move legible — a good reason for a *mandate* and no reason
   * at all for a lesson. Measured in play: the player fixed inflation by the
   * third meeting and then had nothing to do until the twelfth. Eight meetings
   * of a tutorial teaching that there is nothing to teach.
   *
   * So easy now opens on an economy that is visibly broken, states what
   * winning looks like in two numbers, and stops the moment those two numbers
   * have been held for `heldForMeetings` — which is what makes the ending an
   * achievement rather than an expiry.
   */
  readonly tutorialGoal: {
    /**
     * Headline inflation must be strictly below the objective plus this.
     *
     * An *offset*, not a level, because the two institutions do not share a
     * sustainable unemployment rate and one of them cannot reach an absolute
     * bar. "Below 2 % and below 5 %" is the Fed's version of this goal and it
     * is exactly what these offsets produce there; the euro area's sustainable
     * rate is 6.6 %, so an absolute 5 % would have asked the player to hold
     * unemployment 1.6 points *below* full employment for three consecutive
     * meetings — not difficult, impossible, and impossible in a way the player
     * could only discover by failing at it repeatedly.
     */
    readonly inflationAboveTargetBy: number
    /** Unemployment must be strictly below its sustainable rate plus this. */
    readonly unemploymentAboveNaturalBy: number
    /**
     * Consecutive meetings both must hold before the tutorial is passed.
     *
     * More than one, because hitting a target for a single print is luck: the
     * published series carry measurement error, and a lesson that can be
     * passed by a noisy quarter teaches the player to wait for a lucky number
     * rather than to steer.
     */
    readonly heldForMeetings: number
    /**
     * The point at which the tutorial ends anyway, unfinished.
     *
     * A safety net rather than a deadline. An economy that neither recovers
     * nor collapses would otherwise run forever, and "you did not get there"
     * is a legitimate outcome that has to be reachable in finite time.
     */
    readonly maxMeetings: number
  } | null
  /**
   * Share of the total event probability mass an upcoming risk must carry
   * before its warning clue is published. Lower means more warnings.
   */
  readonly clueThreshold: number
  /** Multiplier on credibility and trust penalties. */
  readonly credibilitySensitivity: number
  /**
   * Multiplier on failure thresholds. Above 1 means catastrophes need a more
   * extreme economy before they trigger, so easy mode is forgiving.
   *
   * Medium's 1.0 is the reference, and hard sits there too. It used to sit at
   * 0.82, which said that at hard a *smaller* crisis counts as a crisis — and
   * that is difficulty counted twice, since hard already throws shocks 1.45x
   * larger, 1.35x more severe, more often, at 1.7x the observation noise, over
   * a mandate four times as long. A banking crisis is a banking crisis whatever
   * mode was selected; moving the definition of catastrophe in as well is
   * arbitrary rather than demanding, and it was measurably fatal. Over 100 hard
   * mandates played with the whole toolkit, competent policy completed 26 % at
   * 0.82 against 51 % at 1.0 on the Fed, and 18 % against 34 % on the ECB —
   * with the same shocks, the same noise, the same everything else.
   */
  readonly thresholdLeniency: number
  /** Extra consecutive meetings a breach must hold before ending the run. */
  readonly breachPatience: number
  /** Modest score multiplier. */
  readonly scoreMultiplier: number
  /** Whether estimated direction-of-effect hints are shown during the run. */
  readonly showsPolicyHints: boolean
  /**
   * Whether the shock in progress is named outright.
   *
   * The name is the first thing withdrawn as difficulty rises, and the
   * evidence outlives it by a rung — see `showsShockEvidence`. That ordering
   * is deliberate and it is the reverse of the obvious one: a player who
   * learned the name without the evidence would have learned nothing
   * transferable.
   */
  readonly namesShocks: boolean
  /**
   * Whether the tells that identify the shock are assembled and put in front
   * of the player, quoting the published series that show them.
   *
   * Separate from `namesShocks`, and one rung further down the ladder, because
   * the evidence is the transferable half. This flag used not to exist and the
   * panel was gated on `namesShocks` alone, so medium got neither the name nor
   * the evidence — contradicting the ladder docs/BALANCE.md had recorded as
   * settled since phase 3.
   *
   * False at hard does not mean the evidence is gone: every series it quotes
   * is still published on the indicator panels. What goes is having it read
   * for you.
   */
  readonly showsShockEvidence: boolean
  /**
   * Whether the staff put a recommendation to the committee before it decides.
   *
   * At easy the rule is reliable. At medium it is the same rule on the same
   * noisy published data the player has — a fallible colleague rather than an
   * oracle, which needs no new mechanism: `policy/staffRule.ts` reads the
   * observation set, so at medium's noise it is wrong for the same reasons the
   * player is wrong. At hard there is no single recommendation at all; see
   * `splitsCommittee`.
   */
  readonly showsStaffRecommendation: boolean
  /**
   * Whether the committee is shown as divided: several recommendations from
   * the same rule at different inflation weights, put without a resolution.
   *
   * The alternative to withdrawing advice outright at hard, and the better
   * one: silence teaches nothing, while a split committee is what a real
   * governing council actually looks like when the data are ambiguous. The
   * player has to decide which of the colleagues in front of them is right,
   * which is the skill the mode is about.
   */
  readonly splitsCommittee: boolean
  /**
   * Whether the committee may choose the tone of its statement freely, instead
   * of having it derived from the decision it just took.
   *
   * False everywhere but hard, and that is the difference between a game in
   * which communication is an instrument and one in which bluffing is a move.
   * With the tone derived, the words cannot contradict the deed: a hawkish
   * decision produces a hawkish statement by construction, so
   * `detectContradictions` has nothing to detect and the whole
   * saying-one-thing-doing-another axis is unreachable. Opening it at hard is
   * what makes the free-tone mode the player asked for possible — and it is
   * already priced, by `detectContradictions` and by the conduct gate, so
   * nothing new has to be built to punish it.
   */
  readonly choosesTone: boolean
  /** Whether a communication package is required at each meeting. */
  readonly requiresCommunication: boolean
}

/**
 * Larger than any series' publication lag: every figure is published for the
 * meeting it describes. The omniscient rungs' setting.
 */
export const OMNISCIENT_LAG_RELIEF = 99

/** See `DifficultyConfig.economyTempo`. Measured at 2 and 3; 3 kept. */
const FAST_ECONOMY = 3
/** See `DifficultyConfig.demandTempo`. */
const FAST_DEMAND = 1.5

export const DIFFICULTIES: Readonly<Record<Difficulty, DifficultyConfig>> = {
  easy: {
    id: 'easy',
    meetingCount: MEETING_COUNT.easy,
    shockScale: 0.6,
    // Omniscient, like medium (BRIEF, PHASE 2bis, point 3): the tutorial's
    // adviser and the player read the true economy, so following the adviser
    // to the letter wins.
    observationNoiseScale: 0,
    revisionScale: 0,
    missingObservationProbability: 0,
    forecastUncertaintyScale: 0.6,
    publicationLagRelief: OMNISCIENT_LAG_RELIEF,
    eventProbability: 0.35,
    /**
     * Scaled down to pay for the cadence.
     *
     * The event rate roughly tripled when calm stopped being quiet — a
     * guaranteed event every third meeting at the latest, and three majors a
     * mandate instead of half of one. At the old severity that produced a
     * game that ended in a banking crisis 97 times in 150 and completed
     * twice. *More things happening must not mean more damage per mandate*;
     * the player asked for cadence, not lethality. See `dev/cadence.ts` and
     * `dev/skillCheck.ts`, which are the two measurements this is set
     * against.
     */
    eventSeverityScale: 0.42,
    // The mode where you learn that the instrument works. Demand shocks in a
    // large majority, because they are the ones a rate move addresses whole:
    // prices and activity move together, so there is a right answer and the
    // player can see it arrive. Supply is not removed — meeting one eventually
    // is the point of the ladder — but at a quarter weight it is a rare,
    // isolated visitor rather than the mandate's subject.
    shockMix: { demand: 1.6, supply: 0.25, financial: 1, institutional: 1 },
    // Roughly two thirds of a single minor energy spike's opening move (1.6):
    // one cost-push shock may be outstanding, a second may not land on top.
    costPushCeiling: 1.0,
    targetPull: 0.6,
    ambientSupplyScale: 0,
    economyTempo: FAST_ECONOMY,
    demandTempo: FAST_DEMAND,
    openingCrisisCharacters: ['demand', 'financial'],
    // Thresholds and hold length are measured, not chosen — see
    // `simulation/scoring/tutorial.test.ts` and docs/BALANCE.md.
    tutorialGoal: {
      // On the Fed, whose objective is 2.0 % and whose sustainable rate is
      // 4.2 %, these resolve to "inflation below 3 % and unemployment below
      // 5.4 %", and the ECB gets its own honest equivalent.
      //
      // **Widened from 0.5 in December 2026** (BRIEF, PHASE 2bis, point 3:
      // follow the tutor and you win, every time). At 2.5 % a tutor with
      // perfect foresight still lost seeds: the last half point of headline
      // was imported prices and the opening's energy shock fading, which no
      // rate removes in 28 meetings. At 3 %, with the ambient energy drift off
      // and a firmer anchor (`targetPull`), the tutor wins 40 of 40 on both
      // institutions (`dev/tutorHold.ts`).
      inflationAboveTargetBy: 1.0,
      /*
       * Widened from 0.8 when the opening became a real wreck.
       *
       * The tutorial used to open with unemployment *below* its sustainable
       * rate — the employment half was met on the first meeting and the job
       * was to keep it while bringing inflation down. It now opens 2.8 points
       * above it, which is the brief, and asking the player to close that to
       * 0.8 while also closing three points of inflation sets two objectives
       * that pull against each other hard enough to be nearly incompatible.
       *
       * Re-measured once the easy opening went back to **one** broken
       * reading — employment now starts at its sustainable rate, so the bar
       * is about not *losing* it rather than about repairing it. Over 30
       * seeds, competent against passive:
       *
       *   0.8   fed 14/30 vs  8    ecb 19/30 vs 10
       *   1.2   fed 19/30 vs  8    ecb 22/30 vs 10
       *   1.6   fed 19/30 vs  8    ecb 22/30 vs 10
       *
       * 1.2 is where it stops improving, so it is the tightest setting that
       * costs nothing — a looser one would only forgive more. Note what the
       * one-problem opening did to the gradient: passive play fell from 16 of
       * 30 to 8, because an economy broken on both halves heals itself and an
       * economy broken on one does not. See `dev/tutorialFit.ts`.
       */
      unemploymentAboveNaturalBy: 1.2,
      heldForMeetings: 2,
      // 28 until December 2026. Raised because on some seeds energy events
      // keep headline above any reachable bar for the first dozen meetings
      // whatever the rate — measured with constant rates from 4 % to 9 % —
      // and the goal only comes within reach near meeting thirty. The
      // backstop is a safety net, not a deadline (BRIEF, PHASE 2bis, point
      // 3: follow the tutor and you win, every time).
      maxMeetings: 36,
    },
    clueThreshold: 0.1,
    credibilitySensitivity: 0.7,
    thresholdLeniency: 1.45,
    breachPatience: 1,
    scoreMultiplier: 0.85,
    showsPolicyHints: true,
    namesShocks: true,
    showsShockEvidence: true,
    showsStaffRecommendation: true,
    splitsCommittee: false,
    choosesTone: false,
    requiresCommunication: false,
  },
  medium: {
    id: 'medium',
    meetingCount: MEETING_COUNT.medium,
    shockScale: 1.0,
    // **Omniscient** (BRIEF, PHASE 2bis, point 3): the true economy in real
    // time — no measurement noise, no publication lag, no revision, nothing
    // missing. Difficulty is information now, and medium is the rung where
    // playing well is enough. Noise, lags and revisions are hard's.
    observationNoiseScale: 0,
    revisionScale: 0,
    missingObservationProbability: 0,
    forecastUncertaintyScale: 0.8,
    publicationLagRelief: OMNISCIENT_LAG_RELIEF,
    eventProbability: 0.55,
    eventSeverityScale: 0.58,
    // The mode where you discover the trade-off. The catalog's own weights,
    // untouched, so the first real supply shock arrives here and the two
    // halves of the mandate pull against each other for the first time.
    shockMix: { demand: 1, supply: 1, financial: 1, institutional: 1 },
    // Well above a single spike, so a second cost-push shock can land while
    // the first is still working through — but not while the economy is
    // already carrying two. Stagflation is medium's lesson, not its diet.
    costPushCeiling: 3.0,
    targetPull: 0,
    ambientSupplyScale: 1,
    economyTempo: FAST_ECONOMY,
    demandTempo: FAST_DEMAND,
    openingCrisisCharacters: null,
    tutorialGoal: null,
    clueThreshold: 0.15,
    credibilitySensitivity: 1.0,
    thresholdLeniency: 1.0,
    breachPatience: 0,
    scoreMultiplier: 1.0,
    showsPolicyHints: false,
    // Omniscient: what hit the economy is information, and medium has all of
    // it. What to do about it is guidance, and that is easy's.
    namesShocks: true,
    showsShockEvidence: true,
    showsStaffRecommendation: true,
    splitsCommittee: false,
    choosesTone: false,
    requiresCommunication: true,
  },
  hard: {
    id: 'hard',
    meetingCount: MEETING_COUNT.hard,
    shockScale: 1.45,
    observationNoiseScale: 1.7,
    revisionScale: 1.8,
    missingObservationProbability: 0.1,
    forecastUncertaintyScale: 1.5,
    publicationLagRelief: 0,
    // Hard's term was cut from 32 scheduled meetings to 24 — see
    // `HARD_MANDATE_MEETINGS` — and length is most of what made hard hard: a
    // longer mandate is more chances to meet a catastrophe. These two numbers
    // are the compensation that makes it "shorter and as hard" rather than
    // simply shorter, and they are measured rather than guessed. At 24 meetings
    // with the old 0.7 and 1.35 the fed completed 69 % and the ecb 74 %; at
    // 0.8 and 1.55 they complete 63 % and 62 %, against 57 % and 61 % over the
    // old four years. Re-measure with `dev/hardLength.ts`.
    //
    // Deliberately the *events* and not `shockScale`: a shorter mandate with
    // more named crises in it is a denser game, while the same mandate with
    // more ambient variance is only a noisier one.
    eventProbability: 0.8,
    eventSeverityScale: 0.88,
    // The real job. Supply weighted above everything else and no ceiling on
    // how much cost-push can be outstanding at once, so shocks pile onto one
    // another and the mandate is decided on how the expectations anchor is
    // defended rather than on whether inflation was returned to target.
    shockMix: { demand: 1, supply: 1.5, financial: 1.2, institutional: 1.2 },
    costPushCeiling: Number.POSITIVE_INFINITY,
    targetPull: 0,
    ambientSupplyScale: 1,
    economyTempo: 1,
    demandTempo: 1,
    openingCrisisCharacters: null,
    tutorialGoal: null,
    clueThreshold: 0.22,
    credibilitySensitivity: 1.35,
    // The same bar as medium. Hard's difficulty is the shocks, the noise, the
    // lag and the length — not a narrower definition of catastrophe.
    thresholdLeniency: 1.0,
    breachPatience: 0,
    scoreMultiplier: 1.15,
    showsPolicyHints: false,
    namesShocks: false,
    // Nothing is read for you. Every series the evidence would have quoted is
    // still published; assembling them into a case is the player's job.
    showsShockEvidence: false,
    showsStaffRecommendation: false,
    splitsCommittee: true,
    // The words may depart from the deed here, and only here.
    choosesTone: true,
    requiresCommunication: true,
  },
}

export function getDifficulty(id: Difficulty): DifficultyConfig {
  return DIFFICULTIES[id]
}

/** Ordering used by instrument availability gates. */
export const DIFFICULTY_ORDER: Readonly<Record<Difficulty, number>> = {
  easy: 0,
  medium: 1,
  hard: 2,
}

/** True when `available` unlocks at or below `current`. */
export function meetsDifficulty(
  current: Difficulty,
  available: Difficulty,
): boolean {
  return DIFFICULTY_ORDER[current] >= DIFFICULTY_ORDER[available]
}

/**
 * How many meetings a published path runs before it comes due: the base
 * horizon (`GUIDANCE_HORIZON_MEETINGS`, about a year) in the economy's own
 * time. Where the economy answers three times faster (easy, medium —
 * `economyTempo`), a year of economic weather passes in a third of the
 * meetings, and measured, an unscaled eight-meeting promise went stale and
 * broke: honest guidance lost to silence on every rung that moves fast.
 */
export function guidanceHorizonFor(difficulty: Difficulty, base: number): number {
  return Math.max(2, Math.round(base / getDifficulty(difficulty).economyTempo))
}
