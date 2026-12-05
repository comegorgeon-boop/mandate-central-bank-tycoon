import {
  COMMUNICATION_AVAILABILITY,
  type CommunicationChoice,
  type PolicyPackage,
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

export interface PressAnswer {
  readonly id: 'more' | 'meeting' | 'enough'
  readonly label: string
  readonly communication: CommunicationChoice
}

export interface PressQuestion {
  readonly question: string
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
  const priced = pricedMoveBp(session)
  if (priced === null) return null
  const surprise = move - priced
  if (Math.abs(surprise) < NEWSWORTHY) return null
  const gap = `${Math.abs(Math.round(surprise))} basis points`

  if (surprise > 0) {
    return {
      surprise,
      question: `You went ${gap} further than the market expected. Is this the start of more?`,
      answers: [
        { id: 'more', label: 'There is more to come.', communication: say('hawkish', 'inflation', 'weak_bias') },
        { id: 'meeting', label: 'We decide meeting by meeting.', communication: say('neutral', 'data_dependence', 'none') },
        { id: 'enough', label: 'This should be enough for now.', communication: say('dovish', 'growth', 'weak_bias') },
      ],
    }
  }
  return {
    surprise,
    question: `The market expected ${gap} more from you. Have you gone soft on inflation?`,
    answers: [
      { id: 'more', label: 'We will tighten if inflation does not turn.', communication: say('hawkish', 'inflation', 'weak_bias') },
      { id: 'meeting', label: 'We decide meeting by meeting.', communication: say('neutral', 'data_dependence', 'none') },
      { id: 'enough', label: 'Jobs matter as much as prices right now.', communication: say('dovish', 'employment', 'weak_bias') },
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
  if ((said.tone === 'dovish' && move > 0) || (said.tone === 'hawkish' && move < 0)) {
    return 'At the press conference your words fought your decision. Credibility paid for it.'
  }
  if (said.tone === 'neutral') {
    return 'At the press conference you promised nothing. Expectations moved on the decision alone.'
  }
  return 'At the press conference your words backed your decision. Expectations moved further.'
}
