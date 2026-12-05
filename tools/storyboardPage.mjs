/**
 * The storyboard check on one page (docs/STORYBOARD-EURO.md, "Le contrôle").
 *
 *     MANDATE_INSTITUTION=campaign node tools/firstFive.mjs && node tools/storyboardPage.mjs
 *
 * Every screen of the euro campaign, in order, on a phone, each under the
 * storyboard's checks: the year visible at the top, one sentence saying what
 * is happening, exactly one primary button (none while the years run, which
 * stop on their own). Thirty seconds to read; a failing screen has a red top.
 */
import { readFile, writeFile } from 'node:fs/promises'

const DIR = 'captures/first-five/campaign'
const index = JSON.parse(await readFile(`${DIR}/index.json`, 'utf8'))
const escape = (text) =>
  String(text ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

function checks(shot) {
  if (shot.phase === undefined) return null
  const running = shot.phase === 'run'
  return [
    { ok: Boolean(shot.year && shot.year.trim()), label: `Year: ${shot.year ?? '—'}` },
    { ok: running ? shot.primaries === 0 : shot.primaries === 1, label: running ? 'No button: the years run and stop on their own' : `One primary button: “${(shot.primary ?? '').trim()}”` },
    { ok: shot.phase === 'arrival' || shot.phase === 'difficulty' || Boolean(shot.line && shot.line.trim()), label: shot.line ? `What happens: “${shot.line.trim().slice(0, 80)}”` : 'What happens: the three lines under the title' },
  ]
}

const cards = index.shots
  .map((shot) => {
    const list = checks(shot)
    if (list === null) return ''
    const ok = list.every((c) => c.ok)
    return `<figure class="${ok ? 'ok' : 'ko'}">
  <figcaption><b>${escape(shot.name)}</b><ul>${list.map((c) => `<li class="${c.ok ? 'y' : 'n'}">${c.ok ? '✓' : '✗'} ${escape(c.label)}</li>`).join('')}</ul></figcaption>
  <img src="${escape(shot.file)}.png" alt="${escape(shot.name)}" loading="lazy">
</figure>`
  })
  .join('\n')
const failing = index.shots.filter((s) => { const l = checks(s); return l !== null && !l.every((c) => c.ok) }).length

await writeFile(
  `${DIR}/storyboard.html`,
  `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Build the euro — the storyboard, screen by screen</title>
<style>
body{font:14px/1.4 system-ui,sans-serif;margin:16px;background:#14110f;color:#eee}
h1{font-size:20px;margin:0 0 4px}
.row{display:flex;gap:14px;overflow-x:auto;padding-bottom:12px;align-items:flex-start}
figure{margin:0;flex:0 0 240px;border-top:5px solid #2a7}
figure.ko{border-top-color:#d33}
img{width:240px;display:block;border:1px solid #333}
figcaption{font-size:12px;padding:6px 0;min-height:92px}
ul{margin:4px 0 0;padding:0;list-style:none}
li.n{color:#f77}
</style></head><body>
<h1>Build the euro — every screen, in order, on a phone</h1>
<p>${index.shots.filter((s) => checks(s) !== null).length} screens from the difficulty to the grand recap, ${failing} failing the storyboard's checks. Scroll sideways.</p>
<div class="row">${cards}</div>
</body></html>
`,
)
console.log(`${DIR}/storyboard.html`)
