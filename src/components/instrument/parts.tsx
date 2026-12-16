import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent, type ReactNode } from 'react'
import { useReducedMotion } from '../engraving/motion.tsx'

/**
 * The instrument's parts (docs/DESIGN-SYSTEM.md). Each is a drawing of a
 * physical control or readout; its styles are in `styles/instrument.css`.
 * None of them reads the engine: a screen hands them numbers.
 */

export type State = 'good' | 'watch' | 'bad'

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

/** One decimal, a true minus, an explicit plus where asked. */
export function fmt(value: number, { decimals = 1, sign = false }: { decimals?: number; sign?: boolean } = {}): string {
  const rounded = Number(value.toFixed(decimals))
  const body = Math.abs(rounded).toFixed(decimals)
  if (rounded < 0) return `−${body}`
  if (sign && rounded > 0) return `+${body}`
  return body
}

/**
 * A value as `fmt` prints it, back as a number: what the reader compares.
 * `Number(fmt(x))` is NaN for every negative, because of the typographic minus
 * (tester round 7: "−1.1 % · NaN · further").
 */
export function shown(value: number, decimals = 1): number {
  return Number(value.toFixed(decimals)) + 0
}

/** A figure that rolls in from below each time its text changes. */
export function Roll({ text, className = '' }: { readonly text: string; readonly className?: string }) {
  return (
    <span className={`in-roll ${className}`}>
      <span key={text}>{text}</span>
    </span>
  )
}

/** Digits on strips, rolled from one value to the next (transform only). */
export function Odometer({
  from,
  to,
  decimals = 1,
  delay = 250,
  grouped = false,
}: {
  readonly from: number
  readonly to: number
  readonly decimals?: number
  readonly delay?: number
  /** Thousands separators, as every other large figure prints (tester round 8: "15413" beside "+5,162"). */
  readonly grouped?: boolean
}) {
  const reduced = useReducedMotion()
  const [shown, setShown] = useState(reduced ? to : from)
  useEffect(() => {
    const id = window.setTimeout(() => setShown(to), reduced ? 0 : delay)
    return () => window.clearTimeout(id)
  }, [to, delay, reduced])
  const print = (v: number) => {
    const plain = fmt(v, { decimals })
    if (!grouped) return plain
    const [whole, frac] = plain.split('.')
    const sign = whole.startsWith('−') ? '−' : ''
    const digits = (sign === '' ? whole : whole.slice(1)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    return `${sign}${digits}${frac === undefined ? '' : `.${frac}`}`
  }
  const a = print(from)
  const b = print(to)
  const width = Math.max(a.length, b.length)
  const text = print(shown).padStart(width, ' ')
  return (
    <span className="in-odo" role="img" aria-label={b}>
      {[...text].map((ch, i) => {
        if (!/[\d ]/.test(ch)) {
          return (
            <span key={i} aria-hidden="true">
              {ch}
            </span>
          )
        }
        const d = ch === ' ' ? 10 : Number(ch)
        return (
          <span key={i} className="in-odo-digit" aria-hidden="true">
            <span className="in-odo-strip" style={{ transform: `translateY(${-d * (100 / 11)}%)` }}>
              {['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', ' '].map((g) => (
                <span key={g}>{g}</span>
              ))}
            </span>
          </span>
        )
      })}
    </span>
  )
}

export function Led({ state }: { readonly state: State }) {
  const led = { good: 'in-led in-led--good', watch: 'in-led in-led--watch', bad: 'in-led in-led--bad' }[state]
  return <span className={led} aria-hidden="true" />
}

/** A paper tag with a lamp: the honest word for where a reading is. */
export function Verdict({ state, word }: { readonly state: State; readonly word: string }) {
  return (
    <span className="in-verdict">
      <Led state={state} />
      {word}
    </span>
  )
}

/** Up, flat or down, turned by transform. */
export function TrendArrow({ heading, label }: { readonly heading: -1 | 0 | 1; readonly label?: string }) {
  const name = label ?? (heading === 1 ? 'rising' : heading === -1 ? 'falling' : 'flat')
  return (
    <svg className="in-arrow" viewBox="0 0 30 30" role="img" aria-label={name}>
      <g style={{ transform: `rotate(${heading === 1 ? -45 : heading === -1 ? 45 : 0}deg)`, transformOrigin: '15px 15px' }}>
        <path d="M4 15 H24 M17 8 L24 15 L17 22" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="square" />
      </g>
    </svg>
  )
}

/** A printed scale: the target as a paper window, the reading as a needle. */
export function Gauge({
  value,
  min,
  max,
  low,
  high,
}: {
  readonly value: number
  readonly min: number
  readonly max: number
  readonly low: number
  /** Null for a floor with no ceiling. */
  readonly high: number | null
}) {
  const at = (x: number) => clamp((x - min) / (max - min), 0, 1) * 100
  const h = high ?? max
  return (
    <div className="in-gauge" aria-hidden="true">
      <div className="in-gauge-track" />
      <div className="in-gauge-zone" style={{ left: `${at(low)}%`, width: `${Math.max(2, at(h) - at(low))}%` }} />
      <div className="in-gauge-needle" style={{ transform: `translateX(${at(value)}%)` }} />
    </div>
  )
}

/** Energy, or anything else out of the player's reach: hazard tape. */
export function HazardTape({ children, ...rest }: { readonly children: ReactNode } & Record<`data-${string}`, string>) {
  return (
    <div className="in-hazard" role="note" {...rest}>
      <span className="in-hazard-text">{children}</span>
    </div>
  )
}

/**
 * A meter of segments, always labelled. `risk` segments blink in your colour:
 * what the move on the table would spend. `read` is the figure or word beside
 * the label — never a figure without its name.
 */
export function Meter({
  name,
  value,
  of = 100,
  segments = 10,
  risk = 0,
  read,
  colour,
}: {
  readonly name: string
  readonly value: number
  readonly of?: number
  readonly segments?: number
  readonly risk?: number
  readonly read?: ReactNode
  readonly colour?: string
}) {
  const on = Math.round((clamp(value, 0, of) / of) * segments)
  const atRisk = risk <= 0 ? 0 : Math.min(on, Math.max(1, Math.round((risk / of) * segments)))
  return (
    <div
      className="in-meter"
      role="meter"
      aria-label={name}
      aria-valuemin={0}
      aria-valuemax={of}
      aria-valuenow={Math.round(value)}
    >
      <span className="in-meter-name">{name}</span>
      {read !== undefined && <span className="in-meter-read">{read}</span>}
      <span className="in-meter-segs" style={colour === undefined ? undefined : { ['--seg-colour' as string]: colour }} aria-hidden="true">
        {Array.from({ length: segments }, (_, i) => (
          <span key={i} className={`in-seg ${i < on - atRisk ? 'is-on' : i < on ? 'is-risk' : ''}`} />
        ))}
      </span>
    </div>
  )
}

const ARC = 135

function polar(r: number, deg: number): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180
  return [84 + r * Math.cos(a), 84 + r * Math.sin(a)]
}

function arc(r: number, from: number, to: number): string {
  const [x1, y1] = polar(r, from)
  const [x2, y2] = polar(r, to)
  const large = Math.abs(to - from) > 180 ? 1 : 0
  const sweep = to > from ? 1 : 0
  return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 ${large} ${sweep} ${x2.toFixed(2)} ${y2.toFixed(2)}`
}

/**
 * The big knurled knob. Turn it with a finger or the mouse (drag around it);
 * the keyboard and assistive technology use the native slider inside it,
 * which is also what the test tools drive. Zero is straight up; magenta is
 * how far your hand has turned it.
 */
export function Knob({
  value,
  min,
  max,
  step,
  onChange,
  label,
  valueText,
  marks = [],
}: {
  readonly value: number
  readonly min: number
  readonly max: number
  readonly step: number
  readonly onChange: (v: number) => void
  readonly label: string
  readonly valueText: string
  /** Reference ticks on the scale, e.g. what the market has priced. */
  readonly marks?: readonly { readonly at: number; readonly label: string }[]
}) {
  const ref = useRef<HTMLDivElement>(null)
  const span = Math.max(Math.abs(min), Math.abs(max), step)
  const angle = (value / span) * ARC
  const set = (v: number) => {
    const next = clamp(Math.round(v / step) * step, min, max)
    if (next !== value) onChange(next)
  }

  const fromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const box = ref.current?.getBoundingClientRect()
    if (box === undefined) return
    const dx = e.clientX - (box.left + box.width / 2)
    const dy = e.clientY - (box.top + box.height / 2)
    const deg = (Math.atan2(dx, -dy) * 180) / Math.PI
    set((clamp(deg, -ARC, ARC) / ARC) * span)
  }

  const ticks = []
  for (let v = -span; v <= span + 1e-9; v += step) {
    const major = Math.abs(v % 100) < 1e-9
    const outside = v < min || v > max
    const [x1, y1] = polar(major ? 70 : 75, (v / span) * ARC)
    const [x2, y2] = polar(81, (v / span) * ARC)
    ticks.push(
      <line
        key={v}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={v === 0 ? '#fbfaf6' : outside ? '#3a3834' : '#8f897c'}
        strokeWidth={major ? 2.5 : 1.2}
      />,
    )
  }

  return (
    <div
      ref={ref}
      className="in-knob"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        fromPointer(e)
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e)
      }}
    >
      <svg className="in-knob-scale" viewBox="0 0 168 168" aria-hidden="true">
        {ticks}
        {marks.map((mark) => {
          const [x1, y1] = polar(62, (mark.at / span) * ARC)
          const [x2, y2] = polar(84, (mark.at / span) * ARC)
          return <line key={mark.label} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffc21a" strokeWidth="3" />
        })}
        {value !== 0 && <path d={arc(79, 0, angle)} fill="none" stroke="#ff2d87" strokeWidth="7" strokeLinecap="round" />}
      </svg>
      <div className="in-knob-body" style={{ transform: `rotate(${angle}deg)` }} />
      <input
        className="in-knob-input"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={valueText}
        onChange={(e: ChangeEvent<HTMLInputElement>) => set(Number(e.target.value))}
      />
    </div>
  )
}

/**
 * One lane of the projection: a column per step ahead. Your path is a
 * solid dot; holding is a dashed ring drawn larger than the dot, so where the
 * two coincide the ring still shows around yours — never hidden. The magenta
 * stem between them is what your hand changed. The shaded bar behind your
 * dot, where given, is the projection's usual miss (QUESTIONS #65): the
 * outcome lands inside it two times in three.
 */
export function Lane({
  withYou,
  without,
  band,
  min,
  max,
  low,
  high,
  peel = false,
  slow = false,
}: {
  readonly withYou: readonly number[]
  readonly without: readonly number[]
  /** Half-width of the usual miss at each column, in the lane's units. */
  readonly band?: readonly number[]
  readonly min: number
  readonly max: number
  readonly low: number
  readonly high: number
  /** Start every dot on its ring, then let yours peel away. */
  readonly peel?: boolean
  readonly slow?: boolean
}) {
  const reduced = useReducedMotion()
  const [peeled, setPeeled] = useState(!peel || reduced)
  useEffect(() => {
    if (!peel || reduced) return
    const id = window.setTimeout(() => setPeeled(true), 420)
    return () => window.clearTimeout(id)
  }, [peel, reduced])
  const f = (x: number) => clamp((max - x) / (max - min), 0.06, 0.94)
  return (
    <div className={`in-lane ${slow ? 'in-lane--slow' : ''}`} style={{ ['--cols' as string]: withYou.length }} aria-hidden="true">
      <div className="in-lane-zone">
        <span style={{ top: `${f(high) * 100}%`, height: `${Math.max(0.5, (f(low) - f(high)) * 100)}%` }} />
      </div>
      {withYou.map((value, i) => {
        const g = f(without[i] ?? value)
        const y = peeled ? f(value) : g
        const top = Math.min(g, y)
        const delay = peel ? { transitionDelay: `${i * 70}ms` } : {}
        return (
          <div key={i} className={`in-lane-col ${i === 0 ? 'in-lane-now' : ''}`}>
            {band !== undefined && (band[i] ?? 0) > 0 && (
              <span
                className="in-band"
                style={{ top: `${f(value + band[i]!) * 100}%`, height: `${Math.max(0, f(value - band[i]!) - f(value + band[i]!)) * 100}%` }}
              />
            )}
            <div className="in-carrier" style={{ transform: `translateY(${top * 100}%)`, ...delay }}>
              <span className="in-stem" style={{ transform: `scaleY(${Math.abs(y - g)})`, ...delay }} />
            </div>
            {i > 0 && (
              <div className="in-carrier" style={{ transform: `translateY(${g * 100}%)` }}>
                <span className="in-ghost" />
              </div>
            )}
            <div className="in-carrier" style={{ transform: `translateY(${y * 100}%)`, ...delay }}>
              <span className="in-dot" />
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** The legend the lanes need, once per plate. */
export function LaneLegend() {
  return (
    <span className="ck-legend">
      <span>
        <span className="in-key-you" aria-hidden="true" />
        with you
      </span>
      <span>
        <span className="in-key-nothing" aria-hidden="true" />
        if you hold
      </span>
      <BandKey />
    </span>
  )
}

/**
 * The band's key: the projection can be wrong, and by how much it usually is
 * (QUESTIONS #65). "The forecast solves the game, and it is wrong" (tester
 * round 6): it now shows where it usually lands rather than a single point.
 */
export function BandKey() {
  return (
    <span>
      <span className="in-key-band" aria-hidden="true" />
      usual miss
    </span>
  )
}
