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

export function loadFaces(): void {
  if (typeof document === 'undefined' || document.fonts === undefined) return
  for (const face of FACES) void document.fonts.load(face, 'Aa1').catch(() => {})
}
