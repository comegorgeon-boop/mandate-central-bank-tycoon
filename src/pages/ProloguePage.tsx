import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  BAND_CHAPTERS,
  bandAdvice,
  bandHelp,
  bandScore,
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

/**
 * The prologue (BRIEF phase 3): a currency inside a band against the anchor,
 * before there is a euro. The player loses to Mundell's trilemma first and is
 * told its name after — "chaque idée doit se vivre dans une partie, puis être
 * nommée".
 */

const ACTION_LABEL: Readonly<Record<BandAction, string>> = {
  hold: 'Hold the band',
  realign: 'Realign, 6 % lower',
  leave: 'Leave the band',
}

function pressureWord(state: BandState): string {
  if (!state.inBand) return 'floating'
  if (state.pressure > 3) return 'under attack'
  if (state.pressure > 0.5) return 'selling'
  return 'calm'
}

function Triangle({ corners }: { readonly corners: Corners }) {
  const items: readonly [keyof Corners, string][] = [
    ['fixedRate', 'A fixed rate'],
    ['freeCapital', 'Free capital'],
    ['ownPolicy', 'A rate of your own'],
  ]
  return (
    <ul data-triangle aria-label="Which of the three you hold" className="mt-2 flex flex-wrap gap-1 text-xs">
      {items.map(([key, label]) => (
        <li
          key={key}
          data-corner={key}
          data-held={corners[key] ? 'yes' : 'no'}
          className={`rounded px-2 py-0.5 ${corners[key] ? 'bg-good-surface text-good-onwood' : 'bg-inset text-onwood-faint'}`}
        >
          {label}
        </li>
      ))}
    </ul>
  )
}

function Figures({ state }: { readonly state: BandState }) {
  return (
    <dl className="mt-4 grid grid-cols-3 gap-3">
      <div>
        <dt className="text-2xs uppercase tracking-[0.12em] text-onwood-faint">Inflation</dt>
        <dd data-band-inflation className="font-display text-2xl text-onwood tabular-nums">
          {state.inflation.toFixed(1)} %
        </dd>
      </div>
      <div>
        <dt className="text-2xs uppercase tracking-[0.12em] text-onwood-faint">Unemployment</dt>
        <dd data-band-unemployment className="font-display text-2xl text-onwood tabular-nums">
          {state.unemployment.toFixed(1)} %
        </dd>
      </div>
      <div>
        <dt className="text-2xs uppercase tracking-[0.12em] text-onwood-faint">Reserves</dt>
        <dd data-band-reserves className="font-display text-2xl text-onwood tabular-nums">
          {state.reserves.toFixed(1)}
          <span className="ml-1 text-xs text-onwood-soft">months · {pressureWord(state)}</span>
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

function Recap({ chapter, states }: { readonly chapter: BandChapter; readonly states: readonly BandState[] }) {
  const adviser = useMemoAdviser(chapter)
  const final = states[states.length - 1]
  if (final === undefined) return null
  const run = { states, final }
  return (
    <section data-band-recap className="mt-6 rounded-lg bg-inset p-4">
      <h2 className="font-display text-xl font-semibold text-onwood">{ending(final)}</h2>
      <p className="mt-2 text-sm text-onwood">
        Cost of the years: <strong data-band-score className="tabular-nums">{bandScore(run, chapter).toFixed(1)}</strong>{' '}
        (the adviser’s road: {adviser.toFixed(1)}; lower is better).
      </p>
      <div className="mt-4 border-t border-edge-room pt-3">
        <p className="text-2xs uppercase tracking-[0.12em] text-onwood-faint">What you just lived</p>
        <p data-band-lesson className="mt-1 text-sm text-onwood">
          <strong>Mundell’s trilemma.</strong> A fixed exchange rate, free movement of capital, a rate set for your own
          economy: you can have two, never three. In every period you played, one of them was missing.
        </p>
      </div>
      <div className="mt-4 border-t border-edge-room pt-3">
        <p className="text-2xs uppercase tracking-[0.12em] text-onwood-faint">{NEXT[chapter.id].title}</p>
        <p className="mt-1 text-sm text-onwood-soft">{NEXT[chapter.id].line}</p>
      </div>
      <Link to="/campaign" className="mt-4 inline-block text-sm font-semibold text-accent-onwood underline underline-offset-2">
        Back to the campaign
      </Link>
    </section>
  )
}

function useMemoAdviser(chapter: BandChapter): number {
  return useMemo(() => {
    let state = startBand(chapter)
    const states = [state]
    while (!isBandOver(chapter, state)) {
      state = stepBand(chapter, state, bandAdvice(chapter, state))
      states.push(state)
    }
    return bandScore({ states, final: state }, chapter)
  }, [chapter])
}

function describeMove(decision: BandDecision, state: BandState, chapter: BandChapter): string {
  const anchor = chapter.anchorRate[state.period] ?? 0
  if (!state.inBand) return `Set your rate at ${(anchor + decision.premium).toFixed(1)} %.`
  const controls = chapter.controlsAllowed ? (decision.controls ? ', keep the controls' : ', lift the controls') : ''
  return `${ACTION_LABEL[decision.action]}, at ${decision.premium.toFixed(1)} points over the anchor${controls}.`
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
  return (
    <section data-band-period={chapter.periods[state.period]} className="mt-6">
      <p className="text-2xs uppercase tracking-[0.14em] text-onwood-faint">
        {chapter.periods[state.period]} · anchor rate {anchor.toFixed(2)} %
      </p>
      {event !== undefined && <p data-band-event className="mt-1 text-sm text-onwood">{event}</p>}
      {state.ended !== null && (
        <p data-band-broke className="mt-1 text-sm font-semibold text-bad-onwood">
          {state.ended === 'forced'
            ? 'The band broke: your reserves ran out and the currency fell. The rate is yours now — so is the inflation.'
            : 'Out of the band: the rate is yours now, and so is the currency’s fall.'}
        </p>
      )}
      <Figures state={state} />
      <Triangle corners={state.corners} />

      <label className="mt-5 block text-sm text-onwood">
        {state.inBand ? (
          <>
            Premium over the anchor: <strong className="tabular-nums">{premium.toFixed(1)}</strong> points (your rate{' '}
            {rate.toFixed(2)} %)
          </>
        ) : (
          <>
            Your rate: <strong className="tabular-nums">{Math.max(0, rate).toFixed(2)} %</strong>
          </>
        )}
        <input
          type="range"
          min={state.inBand ? 0 : -anchor}
          max={state.inBand ? 8 : 12}
          step={0.5}
          value={premium}
          onChange={(event) => setPremium(Number(event.target.value))}
          className="mt-1 w-full accent-[var(--accent)]"
        />
      </label>
      {chapter.controlsAllowed && state.inBand && (
        <label className="mt-2 flex items-center gap-2 text-sm text-onwood">
          <input type="checkbox" checked={controls} onChange={(event) => setControls(event.target.checked)} />
          Capital controls (they slow the attack, and the economy)
        </label>
      )}
      {!chapter.controlsAllowed && (
        <p className="mt-2 text-xs text-onwood-soft">Capital is free: controls are no longer an option.</p>
      )}

      {advice !== null && (
        <div data-band-adviser className="mt-4 rounded-md border-l-4 border-edge-accent bg-inset p-3">
          <p className="text-2xs uppercase tracking-[0.12em] text-onwood-faint">Your adviser</p>
          <p className="text-sm text-onwood">{describeMove(advice, state, chapter)}</p>
          <button
            type="button"
            data-band-follow
            onClick={() => take(advice)}
            className="mt-2 rounded-md border border-edge-accent bg-accent px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-on-accent"
          >
            Do it
          </button>
        </div>
      )}
      {preview !== null && (
        <p data-band-preview className="mt-4 text-sm text-onwood">
          {state.inBand ? 'Holding at this premium' : 'At this rate'}: reserves {preview.reserves.toFixed(1)} months,
          unemployment {preview.unemployment.toFixed(1)} %, inflation {preview.inflation.toFixed(1)} %
          {state.inBand && preview.ended === 'forced' ? ' — and the band breaks.' : '.'}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {(state.inBand ? (['hold', 'realign', 'leave'] as const) : (['hold'] as const)).map((action) => (
          <button
            key={action}
            type="button"
            data-band-action={action}
            onClick={() => take(decision(action))}
            className={`rounded-md border px-4 py-2 text-sm font-semibold ${
              action === 'hold' ? 'border-edge-accent bg-accent text-on-accent' : 'border-edge-room text-onwood'
            }`}
          >
            {state.inBand ? ACTION_LABEL[action] : 'Set the rate'}
          </button>
        ))}
      </div>
    </section>
  )
}

export default function ProloguePage() {
  const { chapter: id } = useParams()
  const chapter = id === 'snake' || id === 'ems' ? BAND_CHAPTERS[id] : null
  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-12 text-onwood">
      {chapter === null ? (
        <p className="text-sm text-onwood">
          No such chapter. <Link to="/campaign" className="underline">Back to the campaign</Link>
        </p>
      ) : (
        <>
          <p className="text-2xs uppercase tracking-[0.14em] text-onwood-faint">The prologue</p>
          <h1 className="font-display text-3xl font-bold text-onwood">{chapter.title}</h1>
          <p className="mt-2 text-base text-onwood-soft">
            Your currency lives inside a band around the anchor’s. Keep it there with your rate
            {chapter.controlsAllowed ? ' and your controls' : ''}, realign it, or leave.
          </p>
          <aside data-band-before className="mt-4 rounded-md border-l-4 border-edge-room bg-inset p-3">
            <p className="text-2xs uppercase tracking-[0.12em] text-onwood-faint">{BEFORE[chapter.id].title}</p>
            <p className="mt-1 text-sm text-onwood-soft">{BEFORE[chapter.id].line}</p>
          </aside>
          <Play key={chapter.id} chapter={chapter} />
        </>
      )}
    </main>
  )
}
