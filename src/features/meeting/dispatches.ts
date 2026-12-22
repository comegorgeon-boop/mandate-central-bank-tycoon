import {
  arrivalOf,
  explainInflation,
  inflationTargetFor,
  lagInMeetings,
  liveShocks,
  MEETINGS_PER_YEAR,
  meetingsLeftInTerm,
  publishedView,
  TENURE,
  unemploymentGap,
  type RunSession,
} from '../../simulation/index.ts'

/**
 * The dispatches: the wire, and the first three meetings' guidance.
 *
 * ## Why a wire and not a help box
 *
 * > "TOUT VIT DANS LE TERMINAL : pas d'encadré d'aide, le texte arrive par un
 * > PANNEAU DÉPÊCHES, comme un fil d'agence."
 *
 * A help box is a thing outside the game that explains the game. A wire is
 * part of the machine the player is already looking at, which means guidance
 * and news arrive through the same slot and in the same voice — and that the
 * guidance can stop without a seam, because when it stops the slot carries on
 * doing something else.
 *
 * ## The opening is guided, at every difficulty
 *
 * > "LES TROIS PREMIÈRES RÉUNIONS DE CHAQUE PARTIE SONT GUIDÉES, puis le jeu
 * > se retire. Pas un mode à part : l'ouverture de toutes les parties, à
 * > toutes les difficultés."
 *
 * Three, then silence, and the silence is as deliberate as the guidance. A
 * tutorial that never stops is a game that never starts; and because this is
 * the opening of *every* mandate rather than a mode, a player on hard gets
 * the same three dispatches — which is right, because what they explain is
 * how to read the screen, not how to run an economy.
 */

/**
 * Within this much of target, the emergency is over and the anchor is the
 * question. The same band `dev/lateGuidance.ts` splits its measurement on.
 */
const SPEAKING_PAYS = 1.5

export interface Dispatch {
  /** Stable, so a re-render does not reshuffle the wire. */
  readonly id: string
  /** The slug a wire puts in front of a story. */
  readonly tag: string
  readonly text: string
  /** Guidance is marked, so it can be styled as the machine talking to you. */
  readonly kind: 'guide' | 'wire'
}

/**
 * The two that teach the game, once the screen has something to teach about.
 *
 * There used to be three, at meetings one to three, and the first said "the
 * amber line at the top is the only thing you have to read" — true of a
 * screen with thirty figures on it, and needless on the one the opening now
 * draws (`simulation/opening/opening.ts`), where there is one figure and one
 * dial. The other two are the lag and how the mandate ends; they arrive with
 * this panel, at the meeting shocks do, because before that the lesson "act
 * on what is coming" has nothing coming to act on.
 */
function guidance(session: RunSession, index: number): readonly Dispatch[] {
  const { config } = session.state
  const tenure = TENURE[config.institution]

  if (index !== arrivalOf('shocks', config)) return []
  const out: Dispatch[] = []

  {
    out.push({
      id: 'guide-1',
      tag: 'The dial',
      kind: 'guide',
      // Derived from the lag kernel, as the briefing's own sentence is. It
      // was written "about a year … six meetings" while the engine peaks at
      // 1.5 meetings at easy, 3.5 at medium and 7 at hard — wrong at every
      // difficulty, in the first lesson the game gives (JOURNAL 28).
      text: (() => {
        const lag = lagInMeetings(config)
        const months = Math.round((lag * 12) / MEETINGS_PER_YEAR)
        // Easy and medium: about a meeting (BRIEF, PHASE 2bis, point 5).
        if (lag <= 1.5) {
          return (
            // Starts, not "hardest": a held move keeps building for two
            // years, and the old wording contradicted the "still landing"
            // lines that follow a move for months (tester round 6, #65).
            'Your rate starts reaching prices about a meeting later and keeps ' +
            'building while you hold it: the two-year projection shows how far.'
          )
        }
        return (
          `Your rate takes about ${lag} meetings — ${months} months — to reach ` +
          'prices hardest. You are not setting today’s inflation, you are ' +
          'setting the inflation of then — so act on what is coming, not on the print. ' +
          'Friedman called these lags long and variable.'
        )
      })(),
    })
  }

  {
    out.push({
      id: 'guide-2',
      tag: 'How this ends',
      kind: 'guide',
      text: tenure.renewable
        ? `You serve until you are not reappointed. The hearing is ${meetingsLeftInTerm(
            config.institution,
            session.state.meetingIndex,
          )} meetings away and it weighs your standing, not your luck.`
        : `Your term is ${tenure.term / MEETINGS_PER_YEAR} years and cannot be renewed or cut short. ` +
          'No government can remove you — but a collapse of credibility can ' +
          'force you out, and a president who loses the Governing Council is finished anyway.',
    })
  }

  return out
}

/**
 * The wire for this meeting: guidance first, then whatever is live.
 *
 * Capped at three. A wire that scrolls is a newspaper, and the whole
 * complaint behind this panel was that reading a newspaper every meeting is
 * too much work for what it gives back.
 */
export function readDispatches(
  session: RunSession,
  { compact = false }: { readonly compact?: boolean } = {},
): readonly Dispatch[] {
  const out: Dispatch[] = []
  const index = session.state.meetingIndex

  out.push(...guidance(session, index))

  /*
   * ── The lag bites (hard only) ──────────────────────────────────────────
   *
   * BRIEF, PHASE 2bis, point 5: the realistic lag is hard's alone, and the
   * lesson is named when it bites — the first meeting at which the rate has
   * risen by at least half a point over the last three and published
   * inflation is still higher than it was. Fired once, on that crossing.
   */
  if (session.state.config.difficulty === 'hard' && index >= 3) {
    // Read from the published trends, never the true economy: hard's
    // inflation is noisy and late, and the lesson is about what the player
    // can see. Offsets count back from the latest print.
    const rates = session.observation.indicators.policy_rate?.trend ?? []
    const prices = session.observation.indicators.headline_inflation?.trend ?? []
    const at = (series: readonly (number | null)[], back: number): number | null =>
      series[series.length - 1 - back] ?? null
    const bites = (back: number): boolean => {
      const rateNow = at(rates, back)
      const rateThen = at(rates, back + 3)
      const priceNow = at(prices, back)
      const priceThen = at(prices, back + 3)
      if (rateNow === null || rateThen === null || priceNow === null || priceThen === null) return false
      return rateNow - rateThen >= 0.5 && priceNow > priceThen
    }
    let earlier = false
    for (let back = 1; back < Math.min(rates.length, prices.length); back += 1) {
      if (bites(back)) {
        earlier = true
        break
      }
    }
    if (bites(0) && !earlier) {
      out.push({
        id: 'lag-bites',
        tag: 'Long and variable lags',
        // News of the moment, like the speaking line: the guided lessons are
        // the opening's alone (`pressOptional.test.ts`).
        kind: 'wire',
        text:
          'You have raised, and inflation is still climbing. That is not failure: ' +
          'your moves are still on their way. Friedman (1961) called these lags long ' +
          'and variable — the rate works, but not on today’s print.',
      })
    }
  }

  /*
   * ── The meeting speaking starts to pay ─────────────────────────────────
   *
   * > "si sa valeur est bonne là : parfait, c'est un instrument de fin de
   * > partie, et le jeu doit me le DIRE au moment où parler commence à
   * > payer."
   *
   * Measured, it is good there. `dev/lateGuidance.ts` pairs the same economy
   * with and without the committee saying what it is doing: speaking is worth
   * **+4.7 to +5.9 anchor points**, and consistently more once inflation is
   * coming back than while it is far out.
   *
   * The honest reading is not that the instrument is dead early and alive
   * late — it is worth about the same five points throughout. What changes is
   * the *share of what is left to win*. While inflation is six points out,
   * five anchor points is a rounding error beside the rate's work; once it is
   * within a point and a half, the anchor is the only thing still in play, so
   * the same five points is most of the remaining game.
   *
   * So the wire says so, once, at the meeting the question changes. Fired on
   * the crossing rather than on the state, so it is news rather than
   * furniture — a line that said this every meeting would be ignored by the
   * third.
   */
  if (index >= 3) {
    const target = inflationTargetFor(session.state.config)
    const gap = Math.abs(publishedView(session.state, session.observation).inflationCore - target)
    const before =
      session.previousObservation === null
        ? null
        : publishedView(session.state, session.previousObservation)
    const wasOut =
      before !== null && Math.abs(before.inflationCore - target) > SPEAKING_PAYS
    if (gap <= SPEAKING_PAYS && wasOut) {
      out.push({
        id: 'wire-speaking',
        tag: 'From here, words count',
        kind: 'guide',
        text:
          'Inflation is back within reach, so the rate has done most of what ' +
          'it can. What is left is whether people believe it will stay there — ' +
          'and that is what announcing a path buys. Say what you intend to do: ' +
          'open the room, then Policy Desk, The words.',
      })
    }
  }

  // What landed since the last meeting, in the wire's own words.
  for (const record of [
    ...(session.majorEvent === null ? [] : [session.majorEvent]),
    ...session.minorEvents,
  ]) {
    out.push({
      id: `event-${record.eventId}-${record.meetingIndex}`,
      tag: 'Landed',
      kind: 'wire',
      /*
       * On the quick surface, the **title** and not the newswire sentence.
       *
       * The wire copy is twenty words of press prose and putting it here put
       * the newspaper straight back onto the surface this whole pass took it
       * off — measured, the quick budget went from 34 words to 96 the moment
       * this panel landed. The title says what happened; the sentence says it
       * again with colour, and colour is what the heavy surface is for.
       */
      text: compact ? record.title : record.newswire,
    })
  }

  /*
   * The standing line, on the heavy surface only.
   *
   * On a steady quick meeting the wire has nothing left to do: the shock
   * panel already names what is arriving and what to do about it, the order
   * already says what the meeting is for, and a third restatement of the same
   * economy is the newspaper coming back in through a different door. Its job
   * on the quick surface is to *teach*, and after three meetings it has
   * finished.
   */
  if (out.length < 3 && !compact) {
    const seen = publishedView(session.state, session.observation)
    const inflation = explainInflation(seen, session.state.config)
    const jobs = unemploymentGap(seen)
    const shocks = liveShocks(session.state, 1)

    if (shocks.length > 0 && index >= 3) {
      out.push({
        id: `running-${shocks[0].eventId}`,
        tag: 'Still running',
        kind: 'wire',
        text: `${shocks[0].title} — about ${shocks[0].meetingsLeft} meetings of it left to arrive.`,
      })
    } else if (Math.abs(inflation.gap) > 1) {
      out.push({
        id: 'wire-prices',
        tag: 'Prices',
        kind: 'wire',
        text:
          `Inflation is ${Math.abs(inflation.gap).toFixed(1)} points ` +
          `${inflation.gap > 0 ? 'above' : 'below'} the objective` +
          (inflation.leading === null
            ? '.'
            : `, mostly ${inflation.leading.label}.`),
      })
    } else if (Math.abs(jobs) > 1) {
      out.push({
        id: 'wire-jobs',
        tag: 'Labour',
        kind: 'wire',
        text:
          `Unemployment is ${Math.abs(jobs).toFixed(1)} points ` +
          `${jobs > 0 ? 'above' : 'below'} the sustainable rate.`,
      })
    }
  }

  /*
   * One line on the quick surface, three on the heavy one.
   *
   * A wire that scrolls is a newspaper, and the complaint behind this panel
   * was that reading a newspaper every meeting is too much work for what it
   * gives back. The guided opening is the exception and it is the point: for
   * three meetings the top line is a lesson, and the budget is allowed to
   * carry it because teaching the screen *is* the job at meeting one.
   */
  return out.slice(0, compact ? 1 : 3)
}
