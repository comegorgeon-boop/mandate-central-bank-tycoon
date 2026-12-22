import {
  COMMUNICATION_AVAILABILITY,
  PLEDGE_BAND,
  getDifficulty,
  pledgeOf,
  pledgeStakes,
  settlePledge,
  inflationTargetFor,
  type CommunicationChoice,
  type PolicyPackage,
  type Pledge,
  type RunSession,
} from '../../simulation/index.ts'
import { pricedMoveBp } from './surprise.ts'

/**
 * The press conference (docs/DIRECTION.md, "three smaller ideas"; BRIEF
 * phase 5: "pas assez dynamique", and the central finding that one lever with
 * three positions is not a decision problem).
 *
 * After a decision that surprised the market, a reporter asks one pointed
 * question and the chair picks one of three answers. Each answer is an
 * ordinary `CommunicationChoice` on the press-conference channel — the
 * engine already prices what words do to expectations, and charges a
 * contradiction between the words and the decision in credibility — so the
 * press conference adds a second decision, not a second model.
 *
 * Only where the channel exists (medium and hard), and only when the move is
 * at least `NEWSWORTHY` (50) basis points from what was priced — a quarter
 * point when nothing was priced is not news either: a decision the
 * market saw coming is not news, and a question every meeting would be a
 * form to fill in. Commitments stop at a weak bias, which every scenario
 * allows (a path or a promise is the guidance desk's, in the room).
 *
 * Pure. Deterministic: the question is read from the state, never drawn.
 */

export const NEWSWORTHY = 50

const FIGHT = 'Your words move expectations too. Words that fight your decision cost credibility.'

/**
 * What an answer does, read before it is given: words that back the decision
 * push expectations further, words that fight it cost credibility, a neutral
 * answer promises nothing, a date is a pledge with a price either way.
 * The same reading `pressEcho` gives back on the reaction screen.
 */
export type PressStance = 'backs' | 'fights' | 'none' | 'pledge'

export interface PressStake {
  readonly stance: PressStance
  /** One short line: the cost or the promise, in the player's terms. */
  readonly line: string
}

export interface PressAnswer {
  readonly id: 'more' | 'meeting' | 'enough' | 'soon' | 'later' | 'nodate'
  /** The whole answer in one string, stakes included where there are any. */
  readonly label: string
  /** The words alone, for a key that shows its stake on its own line. */
  readonly say: string
  readonly stake: PressStake
  readonly communication: CommunicationChoice
  /** A dated objective, for the first meeting's question. */
  readonly pledge?: Pledge | null
}

/**
 * Whether words back or fight a rate move, as the engine charges them
 * (`detectContradictions`: a tone against a move of more than 10 bp). A hold
 * is contradicted by nothing (QUESTIONS #68): "Backs your decision" sat under
 * both the hawkish and the dovish answer after a hold (tester round 8).
 */
export function stanceOf(tone: CommunicationChoice['tone'], move: number): Exclude<PressStance, 'pledge'> {
  if (tone === 'neutral' || Math.abs(move) <= 10) return 'none'
  if ((tone === 'dovish' && move > 0) || (tone === 'hawkish' && move < 0)) return 'fights'
  return 'backs'
}

const STAKE_LINE: Readonly<Record<Exclude<PressStance, 'pledge'>, string>> = {
  backs: 'Backs your decision. Expectations move further.',
  fights: 'Fights your decision. Costs credibility.',
  none: 'Promises nothing.',
}

/** A surprise answer: its words, and what they do next to this move. */
function spoken(id: PressAnswer['id'], say: string, communication: CommunicationChoice, move: number): PressAnswer {
  const stance = stanceOf(communication.tone, move)
  const line = stance === 'none' && communication.tone !== 'neutral' ? 'Moves expectations. A hold contradicts no words.' : STAKE_LINE[stance]
  return { id, label: say, say, stake: { stance, line }, communication }
}

export interface PressQuestion {
  readonly question: string
  /** One line under the answers: what the answer will be judged on. */
  readonly note: string
  /** Signed basis points of surprise: positive when tighter than priced. */
  readonly surprise: number
  readonly answers: readonly PressAnswer[]
}

const say = (
  tone: CommunicationChoice['tone'],
  emphasis: CommunicationChoice['emphasis'],
  commitment: CommunicationChoice['commitment'],
): CommunicationChoice => ({ tone, emphasis, commitment, channel: 'press_conference' })

export function pressQuestion(session: RunSession, move: number): PressQuestion | null {
  const { difficulty } = session.state.config
  if (!COMMUNICATION_AVAILABILITY[difficulty].channels.includes('press_conference')) return null
  // Never two meetings running: a player who keeps surprising the market met
  // the card at every meeting of the first-five walk, and a question every
  // time is a form, not a moment.
  if (session.decisions.at(-1)?.package.communication?.channel === 'press_conference') return null
  const priced = pricedMoveBp(session)
  if (priced === null) return null
  const surprise = move - priced
  if (Math.abs(surprise) < NEWSWORTHY) return null
  const gap = `${Math.abs(Math.round(surprise))} basis points`

  // Asked of the move actually made, and of the economy it was made in
  // (QUESTIONS #68): "Is this the start of more?" after a cut that was only
  // shallower than priced; "Have you gone soft on inflation?" at core 0.3 %.
  const core = session.observation.indicators.core_inflation?.value ?? null
  const target = inflationTargetFor(session.state.config)
  const deflation = core !== null && core < target - 1
  const ecb = session.state.config.institution === 'ecb'
  const hawk = (words: string) => spoken('more', words, say('hawkish', 'inflation', 'weak_bias'), move)
  const neutral = spoken('meeting', 'We decide meeting by meeting.', say('neutral', 'data_dependence', 'none'), move)
  // Price-first at the ECB: its mandate does not let jobs weigh "as much as prices".
  const dove = (words: string) => spoken('enough', words, say('dovish', ecb ? 'growth' : 'employment', 'weak_bias'), move)

  // The question varies with the situation and never repeats word for word
  // at the next press conference (QUESTIONS #70: "Have you gone soft on
  // inflation?" at meetings 3, 10, 12, 14 and 16, tester round 9). Which
  // wording is the count of press conferences so far: deterministic, so a
  // replay asks the same questions, and cycling, so a run does not repeat.
  const asked = session.decisions.filter((decision) => decision.package.communication?.channel === 'press_conference').length
  const pick = (options: readonly string[]): string => options[asked % options.length]!
  const coreSaid = core === null ? null : `${core.toFixed(1)} %`
  const jobs = session.observation.indicators.unemployment?.value ?? null
  const jobsSaid = jobs === null ? null : `${jobs.toFixed(1)} %`
  const news = session.majorEvent?.title ?? null
  const after = news === null ? null : `After "${news.charAt(0).toLowerCase()}${news.slice(1)}", `
  const pricedCut = `${Math.abs(Math.round(priced))} basis points`

  if (surprise > 0) {
    const question =
      move > 0
        ? pick([
            `You went ${gap} further than the market expected. Is this the start of more?`,
            coreSaid === null ? `Markets were caught out by ${gap}. Should borrowers brace for more?` : `With inflation without energy at ${coreSaid}, you went ${gap} beyond what was priced. How far will you go?`,
            after === null ? `Markets were caught out by ${gap}. Should borrowers brace for more?` : `${after}you went ${gap} further than priced. Are you ahead of the data or behind it?`,
          ])
        : move === 0
          ? pick([
              `The market expected a cut of ${pricedCut} and you held. Is easing over?`,
              jobsSaid === null ? `A cut of ${pricedCut} was priced and you held. What would it take to cut?` : `Unemployment is ${jobsSaid} and a cut of ${pricedCut} was priced. Why wait?`,
              `You held where markets priced ${pricedCut} of easing. What would it take to cut next time?`,
            ])
          : pick([
              `The market expected a cut ${gap} deeper. Is easing nearly over?`,
              `A cut ${gap} smaller than priced. Are you worried that prices will turn?`,
              jobsSaid === null ? `Why cut ${gap} less than markets expected?` : `With unemployment at ${jobsSaid}, why cut ${gap} less than markets expected?`,
            ])
    return {
      surprise,
      note: FIGHT,
      question,
      answers: move > 0
        ? [hawk('There is more to come.'), neutral, dove('This should be enough for now.')]
        : [hawk('Easing is over for now.'), neutral, dove('We will ease further if the economy needs it.')],
    }
  }
  const question = deflation
    ? pick([
        `Inflation without energy is ${core.toFixed(1)} %. The market expected ${gap} more from you: are you doing enough against deflation?`,
        `Prices are barely rising, at ${core.toFixed(1)} % without energy, and you did ${gap} less than priced. Why the caution?`,
      ])
    : move < 0 && priced > 0
      // "you cut 70 basis points deeper than priced" when markets had priced a rise of 45 and the cut was 25 (tester round 11).
      ? pick([
          `Markets priced a rise of ${Math.round(priced)} basis points and you cut. Have you gone soft on inflation?`,
          coreSaid === null ? `A rise was priced and you cut instead. What are you seeing that markets are not?` : `Inflation without energy is ${coreSaid}, markets priced a rise, and you cut. What are you seeing that they are not?`,
          `A rise was priced and you cut instead: is the economy worse than you are saying?`,
        ])
    : move < 0
      ? pick([
          `You cut ${gap} more than the market expected. Have you gone soft on inflation?`,
          coreSaid === null ? `A cut ${gap} beyond what was priced: is the economy worse than you are saying?` : `Inflation without energy is ${coreSaid} and you cut ${gap} deeper than priced. What are you seeing that markets are not?`,
          `A cut ${gap} beyond what was priced: is the economy worse than you are saying?`,
        ])
      : pick([
          `The market expected ${gap} more from you. Have you gone soft on inflation?`,
          coreSaid === null ? `You did ${gap} less than priced. Why stop short?` : `With inflation without energy at ${coreSaid}, markets priced ${gap} more. Why stop short?`,
          after === null ? `You did ${gap} less than markets priced. Is the fight against inflation being paused?` : `${after}you did ${gap} less than priced. Is the fight against inflation being paused?`,
        ])
  return {
    surprise,
    note: FIGHT,
    question,
    answers: [
      hawk(deflation ? 'Prices will turn; we will not overreact.' : 'We will tighten if inflation does not turn.'),
      neutral,
      dove(deflation
        ? 'We will do what it takes to bring inflation back up.'
        : ecb
          ? 'Price stability is not at risk; this supports the recovery.'
          : 'Jobs matter as much as prices right now.'),
    ],
  }
}

/**
 * The press answer, read back on the reaction screen: what the chair said and
 * whether it fought the decision. Without it, the second decision vanished
 * into the engine and the player never learned that words are priced.
 * Null when the decision went out without a press conference.
 */
export function pressEcho(pkg: PolicyPackage | undefined): string | null {
  const said = pkg?.communication
  if (said === null || said === undefined || said.channel !== 'press_conference') return null
  const move = pkg?.actions.find((action) => action.instrument === 'policy_rate')?.magnitude ?? 0
  if (pkg?.pledge !== null && pkg?.pledge !== undefined) {
    return `At the press conference you named a date: halfway back by meeting ${pkg.pledge.by + 1}. Credibility rides on it.`
  }
  if (stanceOf(said.tone, move) === 'fights') {
    return 'At the press conference your words fought your decision. Credibility paid for it.'
  }
  // The neutral answer is not read back: "you promised nothing" told the
  // player what they had just chosen, fourteen words at every press meeting.
  if (said.tone === 'neutral') return null
  return 'At the press conference your words backed your decision. Expectations moved further.'
}

/** How many meetings ahead each dated answer names. */
export const PLEDGE_HORIZONS = { soon: 8, later: 12 } as const

/**
 * The first meeting's question, where it is a real one: on medium and hard,
 * when the published inflation rate is at least `PLEDGE_BAND` off target, the
 * reporter asks for a date to be halfway back (docs/DIRECTION.md, "a dated objective"). It takes
 * the place of the surprise question at that meeting — one card, never two.
 * The answer is judged at the end, in the open (`scoring/pledge.ts`).
 */
export function pledgeQuestion(session: RunSession): PressQuestion | null {
  const { state, observation, decisions } = session
  if (decisions.length > 0) return null
  if (!COMMUNICATION_AVAILABILITY[state.config.difficulty].channels.includes('press_conference')) return null
  // On the board's figure, inflation without energy (QUESTIONS #52): a date
  // promised on headline was a date for the oil market to keep.
  const printed = observation.indicators.core_inflation?.value ?? null
  if (printed === null) return null
  const target = inflationTargetFor(state.config)
  if (Math.abs(printed - target) < PLEDGE_BAND) return null
  const now = state.meetingIndex
  const within = Math.abs(printed - target) / 2
  const halfway = printed > target ? target + within : target - within
  const sensitivity = getDifficulty(state.config.difficulty).credibilitySensitivity
  const points = (n: number) => `${Math.round(n * sensitivity * 10) / 10}`
  const dated = (id: 'soon' | 'later'): PressAnswer => {
    const stakes = pledgeStakes(PLEDGE_HORIZONS[id])
    const line = `Kept +${points(stakes.reward)}, missed −${points(stakes.cost)} credibility.`
    const words = `Within ${PLEDGE_HORIZONS[id]} meetings.`
    return {
      id,
      label: `Within ${PLEDGE_HORIZONS[id]} meetings — kept +${points(stakes.reward)}, missed −${points(stakes.cost)} credibility.`,
      say: words,
      stake: { stance: 'pledge', line },
      communication: say('neutral', 'inflation', 'weak_bias'),
      pledge: { by: now + PLEDGE_HORIZONS[id], within },
    }
  }
  return {
    surprise: 0,
    note: 'Paid in credibility the meeting it is kept, or charged when the date passes.',
    question: `Inflation without energy is ${printed.toFixed(1)} %. When will you have it halfway back, to ${halfway.toFixed(1)} %?`,
    answers: [
      dated('soon'),
      dated('later'),
      {
        id: 'nodate',
        label: 'I will not give a date.',
        say: 'I will not give a date.',
        stake: { stance: 'none', line: STAKE_LINE.none },
        communication: say('neutral', 'data_dependence', 'none'),
        pledge: null,
      },
    ],
  }
}

/**
 * The meeting the dated objective is paid, read on the reaction screen. The
 * engine settles it in the decision taken at the meeting inflation is found
 * halfway back (or the date arrives without it), so the moment belongs to the
 * reaction to *that* decision — the one where credibility visibly moves —
 * and it names the amount. Null at every other meeting: a moment, not a banner.
 */
export function pledgeMoment(session: RunSession): { readonly kept: boolean; readonly line: string } | null {
  const pledge = pledgeOf(session.decisions)
  if (pledge === null) return null
  const settled = settlePledge(session.state, pledge)
  const paidAt = session.state.meetingIndex - 1
  const issuedAt = session.decisions.find((d) => d.package.pledge != null)?.meetingIndex ?? 0
  const stakes = pledgeStakes(pledge.by - issuedAt)
  const sensitivity = getDifficulty(session.state.config.difficulty).credibilitySensitivity
  const points = (n: number) => `${Math.round(n * sensitivity * 10) / 10}`
  if (settled.verdict === 'met' && settled.metAt === paidAt) {
    return { kept: true, line: `Promise kept: inflation without energy is halfway back. Credibility +${points(stakes.reward)}.` }
  }
  if (settled.verdict === 'missed' && paidAt === pledge.by) {
    return { kept: false, line: `Promise missed: the date has come and inflation without energy is not halfway back. Credibility −${points(stakes.cost)}.` }
  }
  return null
}
