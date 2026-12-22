import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  BAND_CHAPTERS,
  adviserStory,
  bandAdvice,
  bandHelp,
  bandScore,
  cornersOf,
  pressureParts,
  REALIGNMENT,
  isBandOver,
  startBand,
  stepBand,
  type BandAction,
  type BandChapter,
  type BandChapterId,
  type BandDecision,
  type BandState,
  type Corners,
} from '../simulation/index.ts'
import { loadCampaignDifficulty } from '../features/campaign/storage.ts'
import { Led, Verdict, fmt, type State } from '../components/instrument/parts.tsx'
import { Primary, Top } from '../features/campaign/europe/pieces.tsx'
import '../features/campaign/europe/europe.css'
import { saveBandResult } from '../features/campaign/europe/europeStorage.ts'

/**
 * The prologue (BRIEF phase 3): a currency inside a band against the anchor,
 * before there is a euro. The player loses to Mundell's trilemma first and is
 * told its name after — "chaque idée doit se vivre dans une partie, puis être
 * nommée".
 *
 * Drawn on the instrument, like Build Europe that it opens from (test round
 * 4: it was still in the old design): the period on a plate, the three
 * readings as coloured plates, the controls on the deck, one magenta key.
 * A way back to the campaign is always on screen.
 */

const ACTION_LABEL: Readonly<Record<BandAction, string>> = {
  hold: 'Hold the band',
  realign: 'Realign, 6\u00a0% lower',
  leave: 'Leave the band',
}

function pressure(state: BandState): { readonly word: string; readonly state: State } {
  if (!state.inBand) return { word: 'floating', state: 'watch' }
  if (state.pressure > 3) return { word: 'under attack', state: 'bad' }
  if (state.pressure > 0.5) return { word: 'selling', state: 'watch' }
  return { word: 'calm', state: 'good' }
}

function Triangle({ corners }: { readonly corners: Corners }) {
  const items: readonly [keyof Corners, string][] = [
    ['fixedRate', 'A fixed rate'],
    ['freeCapital', 'Free capital'],
    ['ownPolicy', 'A rate of your own'],
  ]
  return (
    <div className="in-plate eu-plate">
      <p className="eu-plate-title">Two of three, never all three</p>
      <ul data-triangle aria-label="Which of the three you hold" className="eu-band-corners">
        {items.map(([key, label]) => (
          <li key={key} data-corner={key} data-held={corners[key] ? 'yes' : 'no'}>
            <Led state={corners[key] ? 'good' : 'bad'} />
            <span className="font-semibold">{label}</span>
            <span className={corners[key] ? 'text-good' : 'text-bad'}>{corners[key] ? 'held' : 'given up'}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Figures({ state }: { readonly state: BandState }) {
  const p = pressure(state)
  return (
    <dl className="eu-band-figures">
      <div className="in-plate in-plate--infl eu-band-figure">
        <dt className="in-label">Inflation</dt>
        <dd data-band-inflation className="in-num eu-band-num">
          {fmt(state.inflation)}
          <span className="eu-band-unit">%</span>
        </dd>
      </div>
      <div className="in-plate in-plate--jobs eu-band-figure">
        <dt className="in-label">Unemployment</dt>
        <dd data-band-unemployment className="in-num eu-band-num">
          {fmt(state.unemployment)}
          <span className="eu-band-unit">%</span>
        </dd>
      </div>
      <div className="in-plate eu-band-figure">
        <dt className="in-label">Reserves</dt>
        <dd data-band-reserves className="in-num eu-band-num">
          {fmt(state.reserves)}
          <span className="eu-band-unit">months</span>
        </dd>
        <dd className="eu-band-verdict">
          <Verdict state={p.state} word={p.word} />
        </dd>
      </div>
    </dl>
  )
}

function ending(state: BandState): string {
  if (state.ended === 'forced') return 'The market won. Your reserves ran out and the band broke under you.'
  if (state.ended === 'left') return 'You left the band, and took your rate back.'
  return state.realignments > 0
    ? `You held the band, realigning ${state.realignments === 1 ? 'once' : `${state.realignments} times`}.`
    : 'You held the band to the end, without a realignment.'
}

/**
 * What came before each chapter: the card it opens on (docs/PROGRAMME.md,
 * "The Werner plan"; the 1992 chapter opens on the system it breaks).
 */
const BEFORE: Readonly<Record<BandChapterId, { readonly title: string; readonly line: string }>> = {
  snake: {
    title: 'The Werner plan, 1970',
    line: 'A committee of the six proposed one currency within ten years, by stages: narrower bands first, then common policy. The first stage is this one. The dollar it was pegged to is about to give way.',
  },
  ems: {
    title: 'The system, 1979–1992',
    line: 'Fixed but adjustable rates around a common unit of account, defended in pairs. For years the realignments kept it alive. Now capital moves freely, and a realignment is a signal to attack.',
  },
}

const NEXT: Readonly<Record<BandChapterId, { readonly title: string; readonly line: string }>> = {
  snake: {
    title: 'What came next',
    line: 'In 1979 the governments tried again, wider: a system of fixed but adjustable rates, with a common unit of account. It held for thirteen years — until capital was free.',
  },
  ems: {
    title: 'What came next',
    line: 'In August 1993 the bands were widened until they meant almost nothing. Two of the three had to go, and the governments chose which: give up their own rates altogether, in three stages, for one currency.',
  },
}

/**
 * The cost in words (test round 4: "Cost 81.7 (adviser's 4.9)" had no
 * context): what it counts, that lower is better, and how yours compares
 * with the adviser's road through the same years.
 */
function costVerdict(mine: number, adviser: number): { readonly word: string; readonly state: State; readonly line: string } {
  const ratio = adviser > 0 ? mine / adviser : 1
  const against =
    mine <= adviser + 0.05
      ? 'as cheap as the road the game’s adviser plays through the same years, or cheaper'
      : ratio >= 1.95
        ? `${Math.round(ratio)} times what the game’s adviser, playing the same years, paid (${fmt(adviser)})`
        : `${Math.round((ratio - 1) * 100)}\u00a0% more than the game’s adviser, playing the same years (${fmt(adviser)})`
  const line = `The cost adds up the jobless above the sustainable rate and inflation above the anchor’s, year by year, plus a heavy price if the market breaks the band. Lower is better: yours is ${against}.`
  if (mine <= adviser * 1.1 + 0.5) return { word: 'As good as the adviser', state: 'good', line }
  if (mine <= adviser * 2 + 1) return { word: 'Close to the adviser', state: 'watch', line }
  return { word: 'Far costlier', state: 'bad', line }
}

function Recap({ chapter, states }: { readonly chapter: BandChapter; readonly states: readonly BandState[] }) {
  const navigate = useNavigate()
  const story = useMemo(() => adviserStory(chapter), [chapter])
  const adviser = story.score
  const final = states[states.length - 1]
  const score = final === undefined ? 0 : bandScore({ states, final }, chapter)
  // Carried back to the stop that offered the game (tester round 10: "the result is never carried back"; QUESTIONS #74).
  useEffect(() => {
    if (final !== undefined) saveBandResult({ chapter: chapter.id, ending: ending(final), cost: score, adviser, adviserText: story.text })
  }, [final, chapter.id, score, adviser, story.text])
  if (final === undefined) return null
  const verdict = costVerdict(score, adviser)
  return (
    <section data-band-recap className="eu-screen">
      <div className="in-plate in-plate--screws eu-plate">
        <h2 className="eu-line">{ending(final)}</h2>
        <div className="eu-big">
          <span data-band-score className="in-num">
            {fmt(score)}
          </span>
          <span className="eu-big-who">cost of the years</span>
          <Verdict state={verdict.state} word={verdict.word} />
        </div>
        <p data-band-cost className="eu-note">
          {verdict.line}
        </p>
        {/* What the adviser did, not only what it paid (tester round 10). */}
        <p data-band-adviser-story className="eu-note">
          {story.text}
        </p>
      </div>
      <div className="in-plate eu-plate">
        <p className="eu-plate-title">What you just lived</p>
        <p data-band-lesson className="text-sm text-ink">
          <strong>Mundell’s trilemma.</strong> A fixed exchange rate, free movement of capital, a rate set for your own
          economy: you can have two, never three. In every period you played, one of them was missing.
        </p>
      </div>
      <div className="in-plate eu-plate">
        <p className="eu-plate-title">{NEXT[chapter.id].title}</p>
        <p className="text-sm text-ink-soft">{NEXT[chapter.id].line}</p>
      </div>
      <Primary onClick={() => navigate('/campaign')} hooks={{ 'data-band-done': '' }}>
        Back to Build Europe
      </Primary>
    </section>
  )
}

function realignedLine(state: BandState): string {
  const parts = pressureParts(state)
  const why =
    parts.slump >= parts.doubt && parts.slump >= parts.overvaluation
      ? `with ${fmt(state.unemployment)}\u00a0% jobless, the market doubts you will keep paying for the band`
      : parts.doubt >= parts.overvaluation
        ? 'a band moved once can move again, and the market bets it will'
        : 'prices still outrun the anchor’s, and the gap is building again'
  return `Realigned ${REALIGNMENT}\u00a0% lower, and the selling goes on: ${why}.`
}

/**
 * The rate in real terms, once floating (tester round 11: the rate raised from 5.50 to 11.50 % and inflation still
 * rose, unemployment falling to 1 %): a nominal rate below inflation is still cheap money, and the model's demand
 * answers the real rate. Said at the moment, beside the fader (QUESTIONS #76).
 */
function realRateLine(rate: number, inflation: number): string {
  const real = rate - inflation
  return real < 0
    ? `In real terms: ${fmt(rate, { decimals: 2 })} % minus inflation ${fmt(inflation)} % is ${fmt(real)} %. Money is still cheap, so demand, jobs and prices keep rising; the rate bites once it is above inflation.`
    : `In real terms: ${fmt(rate, { decimals: 2 })} % minus inflation ${fmt(inflation)} % is +${fmt(real)} %. Money is dear: demand cools, and prices follow with a lag.`
}

/**
 * Why the market sells this period, inside the band (tester round 11: a premium of 8 points still lost, and the
 * adviser held at about 2.8): the largest part of the pressure, and what a high premium does to it (QUESTIONS #76).
 */
function pressureLine(state: BandState, premium: number): string | null {
  if (!state.inBand) return null
  const parts = pressureParts(state)
  const why =
    parts.slump >= parts.doubt && parts.slump >= parts.overvaluation
      ? `the slump: ${fmt(state.unemployment)} % jobless, and the market doubts you will keep paying for the band`
      : parts.doubt >= parts.overvaluation
        ? 'doubt: the market is not sure the band will last'
        : 'prices that outran the anchor’s, so the currency is dear'
  const high = premium >= 5 ? ' A premium this high holds the reserves, but it deepens the slump, and the jobless feed the doubt and the cost.' : ''
  return `The market’s pressure now comes most from ${why}.${high}`
}

function describeMove(decision: BandDecision, state: BandState, chapter: BandChapter): string {
  const anchor = chapter.anchorRate[state.period] ?? 0
  if (!state.inBand) return `Set your rate at ${fmt(anchor + decision.premium)}\u00a0%.`
  const controls = chapter.controlsAllowed ? (decision.controls ? ', keep the controls' : ', lift the controls') : ''
  return `${ACTION_LABEL[decision.action]}, at ${fmt(decision.premium)} points over the anchor${controls}.`
}

function Play({ chapter }: { readonly chapter: BandChapter }) {
  const help = bandHelp(loadCampaignDifficulty())
  const [states, setStates] = useState<readonly BandState[]>(() => [startBand(chapter)])
  const state = states[states.length - 1] ?? startBand(chapter)
  const [premium, setPremium] = useState(1)
  const [controls, setControls] = useState(chapter.controlsAllowed)
  const anchor = chapter.anchorRate[state.period] ?? 0
  const advice = useMemo(() => (help === 'adviser' ? bandAdvice(chapter, state) : null), [help, chapter, state])
  const over = isBandOver(chapter, state)

  const take = (decision: BandDecision): void => {
    setStates([...states, stepBand(chapter, state, decision)])
  }
  const decision = (action: BandAction): BandDecision => ({ premium, controls, action })
  const preview = help === 'preview' && !over ? stepBand(chapter, state, decision('hold')) : null

  if (over) return <Recap chapter={chapter} states={states} />

  const event = chapter.events[state.period]
  const rate = anchor + premium
  // A realignment that did not end the attack says why (tester round 5: "6 % lower" and the band still fell).
  const before = states[states.length - 2]
  const realigned = before !== undefined && state.realignments > before.realignments && state.inBand
  // "Realign, 6 % lower" and nothing seemed to change (round-11 strategist): the realignment is said either way.
  const realignedWhy = realigned && state.pressure > 0.5 ? realignedLine(state) : realigned ? `Realigned ${REALIGNMENT}\u00a0% lower: your goods are ${REALIGNMENT}\u00a0% cheaper against the anchor’s, and the market trusts the band a little less.` : null
  return (
    <section data-band-period={chapter.periods[state.period]} className="eu-screen">
      <div className="in-plate eu-plate">
        <p className="eu-band-period">
          <span className="eu-kicker">{chapter.periods[state.period]}</span>
          <span className="eu-note">Anchor rate {fmt(anchor, { decimals: 2 })}&nbsp;%</span>
        </p>
        {event !== undefined && (
          <p data-band-event className="text-sm text-ink">
            {event}
          </p>
        )}
        {realignedWhy !== null && (
          <p data-band-realigned className="text-sm text-ink">
            {realignedWhy}
          </p>
        )}
        {state.ended !== null && (
          <p data-band-broke className="text-sm font-semibold text-bad">
            {state.ended === 'forced'
              ? 'The band broke: your reserves ran out and the currency fell. The rate is yours now — so is the inflation.'
              : 'Out of the band: the rate is yours now, and so is the currency’s fall.'}
          </p>
        )}
      </div>
      <Figures state={state} />
      <Triangle corners={cornersOf(chapter, state.inBand, controls)} />

      <div className="in-plate in-plate--deck eu-band-deck">
        <label className="eu-band-fader">
          <span className="eu-band-fader-label">
            {state.inBand ? (
              <>
                Premium over the anchor: <strong className="in-num">{fmt(premium)}</strong> points <span className="eu-band-soft">(your rate {fmt(rate, { decimals: 2 })}&nbsp;%)</span>
              </>
            ) : (
              <>
                Your rate: <strong className="in-num">{fmt(Math.max(0, rate), { decimals: 2 })}&nbsp;%</strong>
              </>
            )}
          </span>
          <input
            type="range"
            min={state.inBand ? 0 : -anchor}
            max={state.inBand ? 8 : 12}
            step={0.5}
            value={premium}
            onChange={(event) => setPremium(Number(event.target.value))}
            className="in-fader"
          />
        </label>
        {chapter.controlsAllowed && state.inBand && (
          <button type="button" role="switch" aria-checked={controls} data-band-controls onClick={() => setControls(!controls)} className="eu-band-switch">
            <span className="eu-keycap-led" aria-hidden="true" />
            <span className="eu-keycap-name">Capital controls: {controls ? 'on' : 'off'}</span>
            <span className="eu-keycap-cost">They slow the attack, and the economy.</span>
          </button>
        )}
        {!chapter.controlsAllowed && <p className="eu-band-soft text-xs">Capital is free: controls are no longer an option.</p>}
        <p data-band-why className="text-sm eu-band-why">
          {state.inBand ? pressureLine(state, premium) : realRateLine(Math.max(0, rate), state.inflation)}
        </p>

        {advice !== null && (
          <div data-band-adviser className="eu-band-adviser">
            <p className="eu-band-soft text-xs font-semibold">Your adviser</p>
            <p className="text-sm">{describeMove(advice, state, chapter)}</p>
            <button type="button" data-band-follow onClick={() => take(advice)} className="in-key in-key--paper">
              Do it
            </button>
          </div>
        )}
        {preview !== null && (
          <p data-band-preview className="text-sm">
            {state.inBand ? 'Holding at this premium' : 'At this rate'}: reserves {fmt(preview.reserves)} months, unemployment {fmt(preview.unemployment)}&nbsp;%, inflation{' '}
            {fmt(preview.inflation)}&nbsp;%
            {state.inBand && preview.ended === 'forced' ? ' — and the band breaks.' : '.'}
          </p>
        )}

        <div className="eu-band-actions">
          {(state.inBand ? (['hold', 'realign', 'leave'] as const) : (['hold'] as const)).map((action) => (
            <button
              key={action}
              type="button"
              data-band-action={action}
              onClick={() => take(decision(action))}
              className={action === 'hold' ? 'in-key in-key--you eu-primary' : 'in-key'}
            >
              {state.inBand ? ACTION_LABEL[action] : 'Set the rate'}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

export default function ProloguePage() {
  const { chapter: id } = useParams()
  const chapter = id === 'snake' || id === 'ems' ? BAND_CHAPTERS[id] : null
  return (
    <main className="mx-auto min-h-screen w-full max-w-xl px-4 py-6 text-ink">
      <nav className="mb-3">
        <Link to="/campaign" data-band-back className="eu-link">
          ← Back to Build Europe
        </Link>
      </nav>
      {chapter === null ? (
        <p className="text-sm text-ink">No such chapter.</p>
      ) : (
        <div className="eu-screen">
          <Top
            year={chapter.title}
            kicker="Mini-game"
            // "Which currency is mine?" (tester round 11): named, a franc against the mark (QUESTIONS #76).
            line={`You run the French franc, inside a band around the anchor, the German mark. Keep it there with your rate${chapter.controlsAllowed ? ' and your controls' : ''}, realign it, or leave.`}
          />
          <details data-band-before className="in-plate ck-fold eu-fold--plate">
            <summary>
              <span className="ck-fold-title">What came before</span>
              <span className="ck-fold-state">{BEFORE[chapter.id].title}</span>
            </summary>
            <p className="ck-fold-body text-sm text-ink-soft">{BEFORE[chapter.id].line}</p>
          </details>
          <Play key={chapter.id} chapter={chapter} />
        </div>
      )}
    </main>
  )
}
