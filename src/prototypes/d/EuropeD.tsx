import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toggleCard, type HistoryOutcome, type ReformCard } from '../../simulation/index.ts'
import './fonts.ts'
import './instrument.css'
import { AHEAD, cardsAt, countriesIn, effectOf, liveOf, nothingPeaks, reach2010, type EuropeEffect } from './europeModel.ts'
import { Cell, Roll, useReducedMotion } from './parts.tsx'

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

const BAR = { jobs: 'dk-bar dk-bar--jobs', infl: 'dk-bar dk-bar--infl', growth: 'dk-bar dk-bar--growth' } as const
const SWATCH = { jobs: 'dk-swatch dk-swatch--jobs', infl: 'dk-swatch dk-swatch--infl', growth: 'dk-swatch dk-swatch--growth' } as const

function Bar({ kind, value, max, ghost, text }: { readonly kind: 'jobs' | 'infl' | 'growth'; readonly value: number; readonly max: number; readonly ghost?: number; readonly text: string }) {
  return (
    <div className={`${BAR[kind]} ${value < 0 ? 'is-neg' : ''}`}>
      <span className="dk-bar-fill" style={{ transform: `scaleX(${clamp01(Math.abs(value) / max)})` }} />
      {ghost !== undefined && <span className="dk-bar-ghost" style={{ transform: `scaleX(${clamp01(ghost / max)})` }} />}
      <span className="dk-bar-val">
        <Roll text={text} />
      </span>
    </div>
  )
}

function unemploymentIn(outcome: HistoryOutcome, year: number) {
  return countriesIn(outcome, year)
}

function EuropeMoment({ fx, from, onDone }: { readonly fx: EuropeEffect; readonly from: number; readonly onDone: () => void }) {
  const reduced = useReducedMotion()
  const [year, setYear] = useState(reduced ? AHEAD : from)
  const back = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    back.current?.focus()
    if (reduced) return
    const id = window.setInterval(() => setYear((y) => (y >= AHEAD ? y : y + 1)), 750)
    return () => window.clearInterval(id)
  }, [reduced])
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onDone()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onDone])
  const mine = unemploymentIn(fx.yours, year)
  const record = unemploymentIn(fx.history, year)
  let max = 10
  for (let y = from; y <= AHEAD; y += 1) {
    for (const c of [...countriesIn(fx.yours, y), ...countriesIn(fx.history, y)]) max = Math.max(max, c.unemployment)
  }
  const done = year >= AHEAD
  return (
    <div className="dk-fx dk-fx--europe" role="dialog" aria-modal="true" aria-label="What your Europe did" data-effect="">
      {fx.passed !== null && <span className={`dk-stamp ${fx.passed ? 'dk-stamp--yes' : 'dk-stamp--no'}`}>{fx.passed ? 'Ratified' : 'Rejected'}</span>}
      <div className="dk-fx-big dk-num">
        <Roll text={String(year)} />
      </div>
      <p className="dk-fx-kicker">Unemployment in your Europe. The black tick is history.</p>
      <div className="dk-fx-bars">
        {mine.map((c, i) => (
          <div key={c.id} style={{ display: 'contents' }}>
            <span className="dk-country">{c.name}</span>
            <Bar kind="jobs" value={c.unemployment} max={max} ghost={record[i]?.unemployment ?? 0} text={`${c.unemployment.toFixed(0)} %`} />
          </div>
        ))}
      </div>
      {done && <p className="dk-fx-line">{fx.line.text}</p>}
      <button ref={back} type="button" className="dk-fx-back" onClick={onDone}>
        Back to the table
      </button>
    </div>
  )
}

export default function EuropeD() {
  const { run, view } = useMemo(() => reach2010(), [])
  const cards = useMemo(() => cardsAt(view), [view])
  const nothing = useMemo(() => nothingPeaks(run, view), [run, view])
  const [selected, setSelected] = useState<readonly string[]>([])
  const [last, setLast] = useState<ReformCard | null>(null)
  const [fx, setFx] = useState<EuropeEffect | null>(null)
  const [metric, setMetric] = useState<'jobs' | 'infl' | 'growth'>('jobs')
  const closeFx = useCallback(() => setFx(null), [])

  const live = useMemo(() => liveOf(run, view, selected, nothing), [run, view, selected, nothing])
  const lastYear = view.stop.year - 1
  const now = useMemo(() => countriesIn(view.road.outcome, lastYear), [view, lastYear])
  const maxU = Math.max(10, ...now.map((c) => c.unemployment), ...live.yours.map((p) => p.unemployment), ...nothing.map((p) => p.unemployment))
  const maxS = Math.max(3, ...now.map((c) => c.spread), ...live.yours.map((p) => p.spread), ...nothing.map((p) => p.spread))
  const maxG = Math.max(2, ...now.map((c) => Math.abs(c.growth)))

  const proposesNothing = selected.length === 0 || selected.every((id) => id === 'nothing')
  const toggle = (card: ReformCard) => {
    setSelected((sel) => toggleCard(view.stop, sel, card.id))
    setLast(card)
  }
  const odds = Math.round(live.passes * 100)
  const oddsColour = odds >= 70 ? '#19d36b' : odds >= 40 ? '#ffb000' : '#ff3b30'

  return (
    <div className="dk dk-eu" data-proto="d">
      <header className="dk-goal">
        <span className="dk-goal-mark">Goal</span>
        <span>
          Keep the euro <b>whole</b>, and the peoples <b>with you</b>
        </span>
        <span className="dk-goal-end">Build Europe, from Maastricht to {AHEAD + 10}</span>
      </header>

      <main className="dk-chassis">
        <div className="dk-eu-sit">
          <section className="dk-plate dk-year" aria-label={`${view.stop.year}: ${view.stop.title}`}>
            <span className="dk-num dk-year-big">{view.stop.year}</span>
            <div className="dk-year-side">
              <span className="dk-year-crisis">{view.stop.title}</span>
              <p className="dk-year-moment">{view.stop.moment}</p>
            </div>
          </section>

          <section className="dk-plate dk-countries" data-metric={metric} aria-label={`The euro area in ${lastYear}`}>
            <span className="dk-countries-head">{lastYear}</span>
            <div className="dk-heads">
              {(
                [
                  ['jobs', 'Jobless'],
                  ['infl', 'Borrowing cost'],
                  ['growth', 'Growth'],
                ] as const
              ).map(([id, name]) => (
                <button key={id} type="button" className="dk-metric dk-countries-head" aria-pressed={metric === id} onClick={() => setMetric(id)}>
                  <span className={SWATCH[id]} />
                  {name}
                </button>
              ))}
            </div>
            {now.map((c) => (
              <div key={c.id} style={{ display: 'contents' }}>
                <span className="dk-country">{c.name}</span>
                <div className="dk-col-jobs">
                  <Bar kind="jobs" value={c.unemployment} max={maxU} text={`${c.unemployment.toFixed(0)} %`} />
                </div>
                <div className="dk-col-infl">
                  <Bar kind="infl" value={c.spread} max={maxS} text={`+${c.spread.toFixed(1)}`} />
                </div>
                <div className="dk-col-growth">
                  <Bar kind="growth" value={c.growth} max={maxG} text={`${c.growth >= 0 ? '+' : '−'}${Math.abs(c.growth).toFixed(1)}`} />
                </div>
              </div>
            ))}
          </section>
        </div>

        <section className="dk-plate dk-eu-proj" aria-label={`The worst year to ${AHEAD}, with your reforms`}>
          <div className="dk-proj-head">
            <h2 className="dk-proj-title">Worst year to {AHEAD}</h2>
            <span className="dk-key">
              <span>
                <span className="dk-key-you" aria-hidden="true" />
                your reforms
              </span>
              <span>black tick: no reform</span>
            </span>
          </div>
          <div className="dk-eu-rows">
            <span />
            <span className="dk-countries-head">
              <span className="dk-swatch dk-swatch--jobs" />
              Jobless, peak
            </span>
            <span className="dk-countries-head">
              <span className="dk-swatch dk-swatch--infl" />
              Borrowing, peak
            </span>
            {live.yours.map((p, i) => (
              <div key={p.id} style={{ display: 'contents' }}>
                <span className="dk-country">{p.name}</span>
                <Bar kind="jobs" value={p.unemployment} max={maxU} ghost={nothing[i]?.unemployment} text={`${p.unemployment.toFixed(0)} %`} />
                <Bar kind="infl" value={p.spread} max={maxS} ghost={nothing[i]?.spread} text={`+${p.spread.toFixed(1)}`} />
              </div>
            ))}
          </div>
        </section>

        <section className="dk-plate dk-res" aria-label="Your reserves">
          <h2 className="dk-res-title">Your reserves</h2>
          <div className="dk-cells">
            <Cell name="Public support" value={live.supportNow} risk={Math.max(0, live.supportNow - live.supportAfter)} colour="#19d36b" />
            <Cell name="Sovereignty ceded" value={live.sovereigntyAfter * 100} colour="#ffb000" display={`${Math.round(live.sovereigntyAfter * 100)}`} />
            <Cell name="Ratification odds" value={odds} colour={oddsColour} display={`${odds}%`} />
          </div>
        </section>

        <section className="dk-plate dk-eu-deck" aria-label="The reforms on the table">
          <div className="dk-keys">
            {cards.map((card) => {
              const on = selected.includes(card.id)
              return (
                <button key={card.id} type="button" aria-pressed={on} className={`dk-keycap ${card.kind === 'nothing' ? 'dk-keycap--nothing' : ''}`} onClick={() => toggle(card)} data-card={card.id}>
                  <span className="dk-keycap-led" aria-hidden="true" />
                  <span className="dk-keycap-name">{card.label}</span>
                  <span className="dk-keycap-gain">{card.brings}</span>
                  <span className="dk-keycap-cost">{card.costs}</span>
                  {card.history === true && <span className="dk-keycap-history">History’s pick</span>}
                </button>
              )
            })}
          </div>
          <p className="dk-picked" aria-live="polite">
            {last === null ? 'Tap the reforms to sign. Watch the bars.' : `${last.brings} ${last.costs}`}
          </p>
          <button type="button" className="dk-commit" data-commit="" onClick={() => setFx(effectOf(run, view, selected))}>
            {proposesNothing ? 'Propose nothing' : 'Put it to the vote'}
            <small>{proposesNothing ? 'No vote to lose' : `${odds} % chance it passes`}</small>
          </button>
        </section>
      </main>

      {fx !== null && <EuropeMoment fx={fx} from={view.stop.year} onDone={closeFx} />}
    </div>
  )
}
