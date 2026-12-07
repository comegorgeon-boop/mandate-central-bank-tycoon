import type { Ref } from 'react'
import { Led } from '../../components/instrument/parts.tsx'
import type { PressAnswer, PressQuestion, PressStance } from './pressConference.ts'
import './between.css'

/**
 * The press conference, on the instrument (wave 3, December 2026).
 *
 * One reporter's question, and the answers as keys. Each key prints its price
 * under the words — backs the decision, fights it and costs credibility,
 * promises nothing, or a dated pledge with what it pays and what it charges —
 * so the second decision is read before it is taken rather than discovered on
 * the reaction screen. The stake is a lamp and a sentence, never colour alone.
 *
 * The hooks the tools click are kept: `data-press`, `data-press-question`,
 * `data-press-answer`.
 */

const STAKE_CLASS: Readonly<Record<PressStance, string>> = {
  backs: 'bt-answer-stake bt-stake--backs',
  fights: 'bt-answer-stake bt-stake--fights',
  none: 'bt-answer-stake bt-stake--none',
  pledge: 'bt-answer-stake bt-stake--pledge',
}

function StakeLamp({ stance }: { readonly stance: PressStance }) {
  if (stance === 'backs') return <Led state="good" />
  if (stance === 'fights') return <Led state="bad" />
  if (stance === 'pledge') return <Led state="watch" />
  return null
}

export function PressConference({
  question,
  onAnswer,
  ref,
}: {
  readonly question: PressQuestion
  readonly onAnswer: (answer: PressAnswer) => void
  readonly ref?: Ref<HTMLElement>
}) {
  return (
    <section ref={ref} data-press="" aria-label="The press conference" className="bt bt-press in-plate">
      <span className="in-label text-ink-soft">The press conference</span>
      <p data-press-question="" className="bt-press-question text-ink">
        “{question.question}”
      </p>
      <div className="bt-press-answers">
        {question.answers.map((answer) => (
          <button
            key={answer.id}
            type="button"
            data-press-answer={answer.id}
            data-press-stance={answer.stake.stance}
            onClick={() => onAnswer(answer)}
            className="bt-answer in-key in-key--paper"
          >
            <span className="bt-answer-say">{answer.say}</span>
            <span className={STAKE_CLASS[answer.stake.stance]}>
              <StakeLamp stance={answer.stake.stance} />
              {answer.stake.line}
            </span>
          </button>
        ))}
      </div>
      <p className="in-caption text-ink-soft">{question.note}</p>
    </section>
  )
}
