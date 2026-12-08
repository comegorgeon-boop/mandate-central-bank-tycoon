import type { Theme } from './theme.ts'

/**
 * The browser fetches a font face only the first time a text uses it, so a
 * weight first seen mid-mandate (a bold verdict, say) was a request during
 * play: check:offline caught Instrument Sans 700 aborted after the network
 * was cut. Ask for every bundled face at start-up, while the static files
 * are still loading. Same origin, nothing new: the files are in the build.
 */
const FACES = [
  '400 16px "Instrument Sans"',
  '600 16px "Instrument Sans"',
  '700 16px "Instrument Sans"',
  '500 16px "Archivo Variable"',
  '900 16px "Archivo Variable"',
]

/** A hidden theme's own faces (src/styles/themes.css), asked for only under that theme. */
const THEME_FACES: Record<Theme, string[]> = {
  v1: ['400 16px "Archivo Atelier"', '600 16px "Archivo Atelier"', '400 16px "Instrument Atelier"', '600 16px "Instrument Atelier"'],
  v2: ['400 16px "Archivo Night"', '600 16px "Archivo Night"', '400 16px "Instrument Night"', '600 16px "Instrument Night"'],
  v3: ['400 16px "Mandate Serif"', '600 16px "Mandate Serif"'],
}

export function loadFaces(theme: Theme | null = null): void {
  if (typeof document === 'undefined' || document.fonts === undefined) return
  const faces = theme === null ? FACES : [...FACES, ...THEME_FACES[theme]]
  for (const face of faces) void document.fonts.load(face, 'Aa1').catch(() => {})
}
