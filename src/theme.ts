/**
 * The hidden visual-theme switch (src/styles/themes.css).
 *
 * `?theme=v1|v2|v3` in the address, read once at start-up and put on <html>
 * as `data-theme`. Stored nowhere else: no setting, no localStorage, so a page
 * opened without the parameter is the instrument exactly as it ships. Anything
 * else in the parameter is ignored.
 */

export const THEMES = ['v1', 'v2', 'v3'] as const
export type Theme = (typeof THEMES)[number]

export function themeFromSearch(search: string): Theme | null {
  const wanted = new URLSearchParams(search).get('theme')
  return THEMES.find((theme) => theme === wanted) ?? null
}

/** Read the address once and mark the document. Returns the theme applied, if any. */
export function applyThemeFromAddress(): Theme | null {
  if (typeof window === 'undefined') return null
  const theme = themeFromSearch(window.location.search)
  if (theme !== null) document.documentElement.dataset.theme = theme
  return theme
}
