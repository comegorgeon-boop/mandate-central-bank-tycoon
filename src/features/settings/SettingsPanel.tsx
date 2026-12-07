import { prefersReducedMotion, useSettings } from './settings.ts'

/**
 * The settings, as a disclosure rather than a screen.
 *
 * A `<details>` element: keyboard-operable, screen-reader-announced and
 * closable with no state and no focus trap of our own. Two settings is not a
 * modal's worth of preferences, and burying them behind one would mean a
 * player mid-mandate who wants the interval to stop playing has to leave the
 * meeting to say so.
 */

export function SettingsPanel({ className = '' }: { readonly className?: string }) {
  const { settings, update } = useSettings()
  const reducedMotion = prefersReducedMotion()

  return (
    <details className={`rounded-md border-2 border-edge-strong bg-panel text-ink ${className}`}>
      <summary className="cursor-pointer list-none px-3 py-1.5 font-display text-xs font-bold text-ink hover:bg-inset">
        Settings
      </summary>

      <div className="border-t-2 border-edge-strong px-3 py-3">
        <fieldset>
          <legend className="font-display text-xs font-bold text-ink">
            Between meetings
          </legend>
          <label className="mt-2 flex items-start gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={settings.playTheInterval}
              onChange={(event) => update({ playTheInterval: event.target.checked })}
              className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
            />
            <span>
              Play the interval
              <span className="mt-0.5 block text-xs text-ink-soft">
                Watch the quarter pass — the curves extend, markets move, the
                dispatches arrive when they happen. It stops at the end and waits
                for you; Enter, Space, Escape or a click gets past it sooner.
              </span>
            </span>
          </label>
          {reducedMotion && (
            <p className="mt-2 text-xs text-ink-soft">
              Your system asks for reduced motion, so the interval will not play
              whatever this is set to. It arrives already over, with everything
              that happened still listed.
            </p>
          )}
        </fieldset>
      </div>
    </details>
  )
}
