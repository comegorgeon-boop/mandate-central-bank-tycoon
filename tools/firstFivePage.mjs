/**
 * The five-minute test on one page (BRIEF phase 2g).
 *
 *     node tools/firstFive.mjs && node tools/firstFivePage.mjs
 *
 * Reads `captures/first-five/<institution>/index.json` and writes
 * `captures/first-five/index.html`: every screen a newcomer meets, in order,
 * side by side, each with one line answering the only question that matters
 * in the first five minutes — **does this screen say what the player can do
 * and what they must do now?** Thirty seconds to read, and the screen that
 * fails it is the one with the red line under it.
 */
import { readFile, writeFile, readdir } from 'node:fs/promises'

const ROOT = 'captures/first-five'
const institutions = (await readdir(ROOT, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)

const escape = (text) =>
  String(text ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

/** The verdict, from what the walk recorded on the screen. */
function verdict(shot) {
  const can = shot.action !== null && shot.action.trim().length > 0
  const must = shot.order ?? shot.because ?? null
  if (shot.name.startsWith('meeting')) {
    if (!must) return { ok: false, line: 'No order on screen: the player is not told what to do now.' }
    return { ok: shot.words <= 120, line: `Told: “${must.trim().slice(0, 90)}” — ${shot.words} words, ${shot.figures} figures.` }
  }
  return {
    ok: can && shot.words <= 300,
    line: can ? `Next step: “${shot.action.trim().slice(0, 40)}” — ${shot.words} words.` : 'No obvious next step.',
  }
}

let sections = ''
for (const institution of institutions) {
  let index
  try {
    index = JSON.parse(await readFile(`${ROOT}/${institution}/index.json`, 'utf8'))
  } catch {
    continue
  }
  const cards = index.shots
    .map((shot) => {
      const v = verdict(shot)
      return `<figure class="${v.ok ? 'ok' : 'ko'}">
  <img src="${institution}/${escape(shot.file)}.png" alt="${escape(shot.name)}" loading="lazy">
  <figcaption><b>${escape(shot.file)}</b><br>${escape(v.line)}</figcaption>
</figure>`
    })
    .join('\n')
  const failing = index.shots.filter((shot) => !verdict(shot).ok).length
  sections += `<h2>${escape(institution.toUpperCase())} — ${index.shots.length} screens, ${failing} failing${
    index.console.length ? `, ${index.console.length} console messages` : ''
  }</h2>\n<div class="row">${cards}</div>\n`
}

await writeFile(
  `${ROOT}/index.html`,
  `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>The first five minutes</title>
<style>
body{font:14px/1.4 system-ui,sans-serif;margin:16px;background:#111;color:#eee}
.row{display:flex;gap:12px;overflow-x:auto;padding-bottom:12px}
figure{margin:0;flex:0 0 220px;border-top:4px solid #2a7}
figure.ko{border-top-color:#d33}
img{width:220px;display:block;border:1px solid #333}
figcaption{font-size:12px;padding:4px 0}
</style></head><body>
<h1>The first five minutes</h1>
<p>Each screen a newcomer meets, in order. The question: does it say what the player can do, and what they must do now?</p>
${sections}</body></html>
`,
)
console.log(`${ROOT}/index.html`)
