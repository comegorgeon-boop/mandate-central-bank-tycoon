import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { State } from './model.ts'

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

/** A figure that slides in from below each time it changes. */
export function Roll({ text, className = '' }: { readonly text: string; readonly className?: string }) {
  return (
    <span className={`dk-roll ${className}`}>
      <span key={text}>{text}</span>
    </span>
  )
}

/** Digits on strips, rolled from one value to the next by transform. */
export function Odometer({ from, to, decimals = 1, delay = 250 }: { readonly from: number; readonly to: number; readonly decimals?: number; readonly delay?: number }) {
  const [shown, setShown] = useState(from)
  useEffect(() => {
    const id = window.setTimeout(() => setShown(to), delay)
    return () => window.clearTimeout(id)
  }, [to, delay])
  const a = from.toFixed(decimals)
  const b = to.toFixed(decimals)
  const width = Math.max(a.length, b.length)
  const text = shown.toFixed(decimals).padStart(width, ' ')
  return (
    <span className="dk-odo" aria-label={b}>
      {[...text].map((ch, i) => {
        if (ch === '.' || ch === '-' || ch === '−') return <span key={i} aria-hidden="true">{ch}</span>
        const d = ch === ' ' ? 10 : Number(ch)
        return (
          <span key={i} className="dk-odo-digit" aria-hidden="true">
            <span className="dk-odo-strip" style={{ transform: `translateY(${-d * (100 / 11)}%)` }}>
              {['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', ' '].map((g) => (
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
  const led = { good: 'dk-led dk-led--good', watch: 'dk-led dk-led--watch', bad: 'dk-led dk-led--bad' }[state]
  return <span className={led} aria-hidden="true" />
}

export function Arrow({ heading }: { readonly heading: -1 | 0 | 1 }) {
  const label = heading === 1 ? 'heading up' : heading === -1 ? 'heading down' : 'flat'
  return (
    <svg className="dk-arrow" viewBox="0 0 30 30" role="img" aria-label={label}>
      <g style={{ transform: `rotate(${heading === 1 ? -45 : heading === -1 ? 45 : 0}deg)`, transformOrigin: '15px 15px' }}>
        <path d="M4 15 H24 M17 8 L24 15 L17 22" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="square" />
      </g>
    </svg>
  )
}

/** A printed scale with the target zone as a paper window and a needle. */
export function Gauge({ value, min, max, low, high, unit }: { readonly value: number; readonly min: number; readonly max: number; readonly low: number; readonly high: number | null; readonly unit: string }) {
  const at = (x: number) => clamp((x - min) / (max - min), 0, 1) * 100
  const h = high ?? max
  return (
    <div className="dk-gauge" aria-hidden="true">
      <div className="dk-gauge-track" />
      <div className="dk-gauge-zone" style={{ left: `${at(low)}%`, width: `${at(h) - at(low)}%` }} />
      <span className="dk-gauge-cap" style={{ left: `${(at(low) + at(h)) / 2}%` }}>
        {high === null ? `above ${low.toFixed(1)}` : `${low.toFixed(1)}–${high.toFixed(1)}`} {unit}
      </span>
      <div className="dk-gauge-needle" style={{ transform: `translateX(${at(value)}%)` }} />
    </div>
  )
}

/** One lane of the step sequencer: you (solid) against doing nothing (ghost). */
export function Lane({
  withYou,
  without,
  min,
  max,
  low,
  high,
  peel = false,
}: {
  readonly withYou: readonly number[]
  readonly without: readonly number[]
  readonly min: number
  readonly max: number
  readonly low: number
  readonly high: number
  /** Start every dot on its ghost, then let yours peel away. */
  readonly peel?: boolean
}) {
  const [peeled, setPeeled] = useState(!peel)
  useEffect(() => {
    if (!peel) return
    const id = window.setTimeout(() => setPeeled(true), 420)
    return () => window.clearTimeout(id)
  }, [peel])
  const f = (x: number) => clamp((max - x) / (max - min), 0.03, 0.97)
  return (
    <div className="dk-seq" aria-hidden="true">
      <div className="dk-seq-zone">
        <span style={{ top: `${f(high) * 100}%`, height: `${(f(low) - f(high)) * 100}%` }} />
      </div>
      {withYou.map((value, i) => {
        const g = f(without[i] ?? value)
        const y = peeled ? f(value) : g
        const top = Math.min(g, y)
        return (
          <div key={i} className={`dk-seq-col ${i === 0 ? 'dk-seq-now' : ''}`}>
            <div className="dk-carrier" style={{ transform: `translateY(${top * 100}%)`, transitionDelay: peel ? `${i * 70}ms` : undefined }}>
              <span className="dk-stem" style={{ transform: `scaleY(${Math.abs(y - g)})`, transitionDelay: peel ? `${i * 70}ms` : undefined }} />
            </div>
            {i > 0 && (
              <div className="dk-carrier" style={{ transform: `translateY(${g * 100}%)` }}>
                <span className="dk-ghost" />
              </div>
            )}
            <div className="dk-carrier" style={{ transform: `translateY(${y * 100}%)`, transitionDelay: peel ? `${i * 70}ms` : undefined }}>
              <span className="dk-dot" />
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** An armour cell: ten segments; the ones this move would spend blink. */
export function Cell({ name, value, risk = 0, colour, display }: { readonly name: string; readonly value: number; readonly risk?: number; readonly colour: string; readonly display?: string }) {
  const on = Math.round(clamp(value, 0, 100) / 10)
  const atRisk = risk <= 0 ? 0 : Math.min(on, Math.max(1, Math.round(risk / 10)))
  const left = Math.round(value - risk)
  return (
    <div className="dk-cell" role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={left}>
      <span className="dk-cell-fig dk-num">
        <Roll text={display ?? String(left)} />
      </span>
      <div className="dk-segs" style={{ ['--res-colour' as string]: colour }}>
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={`dk-seg ${i < on - atRisk ? 'is-on' : i < on ? 'is-risk' : ''}`} />
        ))}
      </div>
      <span className="dk-cell-name">{name}</span>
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

/** The policy rate knob: turn it, drag around it, or use the arrow keys. */
export function Knob({ value, min, max, step, onChange, label }: { readonly value: number; readonly min: number; readonly max: number; readonly step: number; readonly onChange: (v: number) => void; readonly label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const span = Math.max(Math.abs(min), Math.abs(max))
  const angle = (value / span) * ARC
  const set = (v: number) => onChange(clamp(Math.round(v / step) * step, min, max))

  const fromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const box = ref.current?.getBoundingClientRect()
    if (box === undefined) return
    const dx = e.clientX - (box.left + box.width / 2)
    const dy = e.clientY - (box.top + box.height / 2)
    const deg = (Math.atan2(dx, -dy) * 180) / Math.PI
    set((clamp(deg, -ARC, ARC) / ARC) * span)
  }

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: step * 4, PageDown: -step * 4 }
    if (e.key in moves) {
      e.preventDefault()
      set(value + moves[e.key]!)
    } else if (e.key === 'Home') {
      e.preventDefault()
      set(min)
    } else if (e.key === 'End') {
      e.preventDefault()
      set(max)
    }
  }

  const ticks = []
  for (let v = -span; v <= span; v += step) {
    const major = v % 100 === 0
    const [x1, y1] = polar(major ? 72 : 76, (v / span) * ARC)
    const [x2, y2] = polar(82, (v / span) * ARC)
    ticks.push(<line key={v} x1={x1} y1={y1} x2={x2} y2={y2} stroke={v === 0 ? '#fbfaf6' : '#77736b'} strokeWidth={major ? 2.5 : 1.2} />)
  }

  return (
    <div
      ref={ref}
      className="dk-knob"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={value === 0 ? 'hold' : `${value > 0 ? 'up' : 'down'} ${Math.abs(value)} basis points`}
      onKeyDown={onKey}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        fromPointer(e)
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e)
      }}
    >
      <svg className="dk-knob-scale" viewBox="0 0 168 168" aria-hidden="true">
        {ticks}
        {value !== 0 && <path d={arc(79, 0, angle)} fill="none" stroke="#ff2d87" strokeWidth="7" strokeLinecap="round" />}
      </svg>
      <div className="dk-knob-body" style={{ transform: `rotate(${angle}deg)` }} />
    </div>
  )
}

export function Switch3<T extends string>({ value, options, onChange, label }: { readonly value: T; readonly options: readonly { readonly id: T; readonly label: string }[]; readonly onChange: (v: T) => void; readonly label: string }) {
  const index = Math.max(0, options.findIndex((o) => o.id === value))
  return (
    <div className="dk-switch3" role="group" aria-label={label}>
      <span className="dk-switch3-thumb" style={{ transform: `translateX(${index * 100}%)` }} aria-hidden="true" />
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Guard({ name, on, disabledReason, onToggle }: { readonly name: string; readonly on: boolean; readonly disabledReason: string | null; readonly onToggle: () => void }) {
  const off = disabledReason !== null
  return (
    <div className={`dk-guard ${off ? 'dk-guard--off' : ''}`}>
      <button type="button" className="dk-guard-btn" aria-pressed={on} disabled={off} onClick={onToggle} aria-label={`${name}${off ? `, unavailable: ${disabledReason}` : ''}`}>
        <span className="dk-guard-lever" aria-hidden="true" />
        <span className="dk-guard-cover" aria-hidden="true" />
      </button>
      <span className="dk-guard-name">{name}</span>
      <span className="dk-guard-why">{off ? disabledReason : on ? 'Armed' : 'Ready'}</span>
    </div>
  )
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}
