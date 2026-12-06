import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { POLICY_RATE_FLOOR, getInstrument, getInstrumentRange, submitMeeting, type RunSession } from '../../simulation/index.ts'
import './fonts.ts'
import './instrument.css'
import {
  HOLD,
  HORIZON,
  effectSentence,
  energyOf,
  freshSession,
  goalLine,
  packageOf,
  projectionOf,
  resourcesOf,
  vitalsOf,
  type Projection,
  type Settings,
  type Tone,
  type Vital,
} from './model.ts'
import { Arrow, Cell, Gauge, Guard, Knob, Lane, Led, Odometer, Roll, Switch3, useReducedMotion } from './parts.tsx'

const RATE = getInstrumentRange(getInstrument('policy_rate')!, 'medium')
const BALANCE_MIN = -getInstrumentRange(getInstrument('balance_sheet_runoff')!, 'medium').max
const BALANCE_MAX = getInstrumentRange(getInstrument('asset_purchases')!, 'medium').max

/** The deepest cut the floor allows from where the rate stands, in bp. */
function floorOf(session: RunSession): number {
  const room = Math.floor(((session.state.stance.targetRate - POLICY_RATE_FLOOR[session.state.config.institution]) * 100) / RATE.increment) * RATE.increment
  return Math.max(RATE.min, -room)
}

interface Scale {
  readonly min: number
  readonly max: number
}

/** Fixed per meeting, wide enough for the knob at either end, so nothing jumps. */
function scalesOf(session: RunSession): { inflation: Scale; jobs: Scale } | null {
  const paths = [HOLD, { ...HOLD, rate: floorOf(session) }, { ...HOLD, rate: RATE.max }].map((s) => projectionOf(session, s))
  if (paths.some((p) => p === null)) return null
  const all = (pick: (p: Projection) => readonly number[]) => paths.flatMap((p) => [...pick(p!)])
  const vitals = vitalsOf(session, null)
  const zone = (id: Vital['id']) => vitals.find((v) => v.id === id)!.reading.zone
  const fit = (xs: number[], lo: number, hi: number): Scale => ({ min: Math.min(lo, ...xs) - 0.4, max: Math.max(hi, ...xs) + 0.4 })
  const iz = zone('inflation')
  const uz = zone('unemployment')
  return {
    inflation: fit(all((p) => [...p.inflation.withYou, ...p.inflation.without]), iz.low, iz.high ?? iz.low),
    jobs: fit(all((p) => [...p.jobs.withYou, ...p.jobs.without]), uz.low, uz.high ?? uz.low),
  }
}

interface Effect {
  readonly settings: Settings
  readonly projection: Projection
  readonly from: number
  readonly to: number
  readonly sentence: string
  readonly scale: Scale
  readonly zone: { readonly low: number; readonly high: number }
  readonly meeting: number
}

const signed = (x: number, d = 1) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toFixed(d)}`

const VITAL = {
  inflation: 'dk-plate dk-vital dk-vital--inflation',
  unemployment: 'dk-plate dk-vital dk-vital--unemployment',
  growth: 'dk-plate dk-vital dk-vital--growth',
} as const

function VitalPlate({ v }: { readonly v: Vital }) {
  const r = v.reading
  return (
    <section className={VITAL[v.id]} aria-label={`${v.label}: ${v.value.toFixed(1)} %, ${v.verdict}`}>
      <h2 className="dk-vital-name">{v.label}</h2>
      <div className="dk-vital-fig">
        <span className="dk-num dk-vital-big">
          <Roll text={v.value.toFixed(1)} />
        </span>
        <span className="dk-vital-unit">%</span>
        {v.id !== 'growth' && <Arrow heading={v.heading} />}
      </div>
      <span className="dk-verdict">
        <Led state={v.state} />
        {v.verdict}
      </span>
      <Gauge value={v.value} min={r.track.min} max={r.track.max} low={r.zone.low} high={r.zone.high} unit="%" />
    </section>
  )
}

function LaneRow({ kind, name, path, scale, zone }: { readonly kind: 'inflation' | 'jobs'; readonly name: string; readonly path: Projection['inflation']; readonly scale: Scale; readonly zone: { low: number; high: number } }) {
  const end = path.withYou[HORIZON]!
  const delta = end - path.without[HORIZON]!
  const same = Math.abs(delta) < 0.05
  return (
    <div className={kind === 'inflation' ? 'dk-lane dk-lane--inflation' : 'dk-lane dk-lane--jobs'}>
      <Lane withYou={path.withYou} without={path.without} min={scale.min} max={scale.max} low={zone.low} high={zone.high} />
      <div className="dk-lane-read">
        <span className="dk-lane-name">{name}</span>
        <span className="dk-num dk-lane-big">
          <Roll text={end.toFixed(1)} />
        </span>
        <span className={`dk-lane-delta ${same ? 'dk-lane-delta--none' : ''}`}>
          <Roll text={same ? 'same as nothing' : `${signed(delta)} by you`} />
        </span>
      </div>
    </div>
  )
}

function EffectMoment({ fx, onDone }: { readonly fx: Effect; readonly onDone: () => void }) {
  const reduced = useReducedMotion()
  const back = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    back.current?.focus()
    const id = window.setTimeout(onDone, reduced ? 9000 : 7000)
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onDone()
    }
    window.addEventListener('keydown', key)
    return () => {
      window.clearTimeout(id)
      window.removeEventListener('keydown', key)
    }
  }, [onDone, reduced])
  return (
    <div className="dk-fx" role="dialog" aria-modal="true" aria-label="What your decision did" data-effect="">
      <p className="dk-fx-kicker">Meeting {fx.meeting}. Inflation without energy, now:</p>
      <div className="dk-fx-big dk-num">
        <Odometer from={fx.from} to={fx.to} />
        <span className="dk-fx-unit">%</span>
        <span className="dk-fx-from">from {fx.from.toFixed(1)}</span>
      </div>
      <div className="dk-fx-lane dk-lane--inflation">
        <Lane withYou={fx.projection.inflation.withYou} without={fx.projection.inflation.without} min={fx.scale.min} max={fx.scale.max} low={fx.zone.low} high={fx.zone.high} peel={!reduced} />
      </div>
      <p className="dk-fx-line">{fx.sentence}</p>
      <button ref={back} type="button" className="dk-fx-back" onClick={onDone}>
        Back to the desk
      </button>
    </div>
  )
}

export default function MeetingD() {
  const [session, setSession] = useState<RunSession>(freshSession)
  const [s, setS] = useState<Settings>(HOLD)
  const [fx, setFx] = useState<Effect | null>(null)
  const [open, setOpen] = useState(false)
  const swipe = useRef<number | null>(null)
  const closeFx = useCallback(() => setFx(null), [])

  const hold = useMemo(() => projectionOf(session, HOLD), [session])
  const projection = useMemo(() => projectionOf(session, s), [session, s])
  const scales = useMemo(() => scalesOf(session), [session])
  const vitals = useMemo(() => vitalsOf(session, hold), [session, hold])
  const res = useMemo(() => resourcesOf(session, s), [session, s])
  const resHold = useMemo(() => resourcesOf(session, HOLD), [session])
  const goal = goalLine(session)
  const energy = energyOf(session)
  const latent = session.state.latent
  const zone = (id: Vital['id']) => {
    const z = vitals.find((v) => v.id === id)!.reading.zone
    return { low: z.low, high: z.high ?? z.low }
  }

  const set = (patch: Partial<Settings>) => setS((prev) => ({ ...prev, ...patch }))
  const touched = (s.tone !== 'neutral' ? 1 : 0) + (s.balance !== 0 ? 1 : 0) + (s.discount ? 1 : 0) + (s.swaps ? 1 : 0)
  const discountWhy = latent.bankingStress < 35 ? 'No banking stress' : null
  const swapsWhy = latent.marketVolatility < 45 ? 'No dollar squeeze' : null

  const commit = () => {
    if (projection === null || scales === null) return
    const result = submitMeeting(session, packageOf(s))
    if (!result.ok) return
    setFx({
      settings: s,
      projection,
      from: latent.inflationCore,
      to: result.session.state.latent.inflationCore,
      sentence: effectSentence(s, projection),
      // Fitted to the two paths alone, so the gap you made fills the frame.
      scale: {
        min: Math.min(...projection.inflation.withYou, ...projection.inflation.without) - 0.15,
        max: Math.max(...projection.inflation.withYou, ...projection.inflation.without) + 0.15,
      },
      zone: zone('inflation'),
      meeting: result.session.state.meetingIndex + 1,
    })
    setSession(result.session)
    setS(HOLD)
    setOpen(false)
  }

  const action = s.rate > 0 ? `Raise ${s.rate} bp` : s.rate < 0 ? `Cut ${-s.rate} bp` : 'Hold the rate'

  return (
    <div className="dk" data-proto="d">
      <header className="dk-goal">
        <span className="dk-goal-mark">Goal</span>
        <span>
          <span className="dk-chip-i" aria-hidden="true" />
          Inflation without energy <b>{goal.inflation}</b>
        </span>
        <span>
          <span className="dk-chip-u" aria-hidden="true" />
          Unemployment <b>{goal.jobs}</b>
        </span>
        <span className="dk-goal-end">
          Meeting {session.state.meetingIndex + 1}, {goal.meetings}
        </span>
      </header>

      <main className="dk-chassis">
        <div className="dk-sit">
          {vitals.map((v) => (
            <VitalPlate key={v.id} v={v} />
          ))}
          <div className="dk-hazard" role="note">
            <span className="dk-num dk-hazard-fig">{signed(energy)}</span>
            <span className="dk-hazard-text">
              points of energy on top. <em>Out of your reach.</em>
            </span>
          </div>
        </div>

        <section className="dk-plate dk-proj" aria-label="Two years out, with you and doing nothing">
          <div className="dk-proj-head">
            <h2 className="dk-proj-title">Two years out</h2>
            <span className="dk-key">
              <span>
                <span className="dk-key-you" aria-hidden="true" />
                with you
              </span>
              <span>
                <span className="dk-key-without" aria-hidden="true" />
                doing nothing
              </span>
            </span>
          </div>
          {projection !== null && scales !== null && (
            <div className="dk-lanes">
              <LaneRow kind="inflation" name="Inflation w/o energy" path={projection.inflation} scale={scales.inflation} zone={zone('inflation')} />
              <LaneRow kind="jobs" name="Unemployment" path={projection.jobs} scale={scales.jobs} zone={zone('unemployment')} />
            </div>
          )}
          <div className="dk-axis" aria-hidden="true">
            <span>now</span>
            <span />
            <span />
            <span />
            <span>1 yr</span>
            <span />
            <span />
            <span />
            <span>2 yrs</span>
          </div>
        </section>

        <section className="dk-plate dk-res" aria-label="Your reserves">
          <h2 className="dk-res-title">Your reserves</h2>
          <div className="dk-cells">
            <Cell name="Credibility" value={res.credibility} risk={res.credibilityRisk} colour="#19d36b" />
            <Cell name="Committee with you" value={resHold.committee} risk={Math.max(0, resHold.committee - res.committee)} colour="#19d36b" display={`${res.committeeFor}/${res.committeeTotal}`} />
            <Cell name="Political room" value={res.room} colour="#19d36b" />
          </div>
        </section>

        <section className="dk-plate dk-deck" aria-label="Your tools">
          <button
            type="button"
            className="dk-drawer-handle"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            onPointerDown={(e) => {
              swipe.current = e.clientY
            }}
            onPointerUp={(e) => {
              if (swipe.current === null) return
              const dy = e.clientY - swipe.current
              swipe.current = null
              if (dy < -18) setOpen(true)
              if (dy > 18) setOpen(false)
            }}
          >
            {open ? 'Fewer tools' : 'Four more tools'} <b>{touched === 0 ? 'untouched' : `${touched} set`}</b>
          </button>

          <div className="dk-tool dk-tool--rate">
            <span className="dk-tool-name">Policy rate</span>
            <span className="dk-tool-does">Prices every loan in America.</span>
            <span className="dk-tool-cost">Jobs, and votes against you</span>
            <div className="dk-tool-control dk-rate">
              <Knob value={s.rate} min={floorOf(session)} max={RATE.max} step={RATE.increment} onChange={(rate) => set({ rate })} label="Policy rate move" />
              <div className="dk-rate-read">
                <span>
                  <span className="dk-num dk-rate-big">
                    <Roll text={s.rate === 0 ? '0' : signed(s.rate, 0)} />
                  </span>
                  <span className="dk-rate-unit">bp</span>
                </span>
                <span className="dk-rate-now">from {latent.policyRate.toFixed(2)} %</span>
                <div className="dk-steppers">
                  <button type="button" className="dk-step" aria-label="Cut 25 basis points" onClick={() => set({ rate: Math.max(floorOf(session), s.rate - RATE.increment) })}>
                    −
                  </button>
                  <button type="button" className="dk-step" aria-label="Raise 25 basis points" onClick={() => set({ rate: Math.min(RATE.max, s.rate + RATE.increment) })}>
                    +
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="dk-more" data-open={open}>
            <button type="button" className="dk-more-done" onClick={() => setOpen(false)}>
              Done
            </button>
            <div className="dk-tool">
              <span className="dk-tool-name">Your words</span>
              <span className="dk-tool-does">Steer what markets expect next.</span>
              <span className="dk-tool-cost">Broken words cost credibility</span>
              <div className="dk-tool-control">
                <Switch3<Tone>
                  label="Tone of the statement"
                  value={s.tone}
                  onChange={(tone) => set({ tone })}
                  options={[
                    { id: 'dovish', label: 'Soft' },
                    { id: 'neutral', label: 'Plain' },
                    { id: 'hawkish', label: 'Tough' },
                  ]}
                />
              </div>
            </div>

            <div className="dk-tool">
              <span className="dk-tool-name">Balance sheet</span>
              <span className="dk-tool-does">Buy bonds, or let them go.</span>
              <span className="dk-tool-cost">Buying inflates asset prices</span>
              <div className="dk-tool-control">
                <input
                  className="dk-fader"
                  type="range"
                  min={BALANCE_MIN}
                  max={BALANCE_MAX}
                  step={0.5}
                  value={s.balance}
                  aria-label="Balance sheet: run off or buy, percent of GDP a year"
                  onChange={(e) => set({ balance: Number(e.target.value) })}
                />
                <div className="dk-fader-ends">
                  <span>Run off</span>
                  <b>{s.balance === 0 ? 'Still' : `${s.balance > 0 ? 'Buy' : 'Run off'} ${Math.abs(s.balance).toFixed(1)} %`}</b>
                  <span>Buy</span>
                </div>
              </div>
            </div>

            <div className="dk-tool">
              <span className="dk-tool-name">Crisis tools</span>
              <span className="dk-tool-does">Lend when markets freeze.</span>
              <span className="dk-tool-cost">Used in calm, they alarm</span>
              <div className="dk-tool-control dk-guards">
                <Guard name="Discount window" on={s.discount} disabledReason={discountWhy} onToggle={() => set({ discount: !s.discount })} />
                <Guard name="Swap lines" on={s.swaps} disabledReason={swapsWhy} onToggle={() => set({ swaps: !s.swaps })} />
              </div>
            </div>
          </div>

          <button type="button" className="dk-commit" onClick={commit} data-commit="">
            {action}
            <small>
              {res.committeeFor} of {res.committeeTotal} vote with you
            </small>
          </button>
        </section>
      </main>

      {fx !== null && <EffectMoment fx={fx} onDone={closeFx} />}
    </div>
  )
}
