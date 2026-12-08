# Design system: the instrument

Interface sprint, wave 2 (December 2026). Direction D, "the instrument", won
round 1 and is now the game's only visual language. The game looks like a
piece of hand-built, colourful hardware: paper plates on a putty chassis, a
dark deck for the controls, one colour per economic variable, magenta for the
player's own hand.

Where it lives:

| File | What |
| --- | --- |
| `src/styles/tokens.css` | Palette, semantic tokens (`@theme`), fonts, radii, shadows, motion keyframes, reduced-motion rule |
| `src/styles/instrument.css` | The parts (`.in-*`), the cockpit layout (`.ck-*`), the order strip (`.in-order*`) and the effect moment (`.in-effect*`) |
| `src/components/instrument/parts.tsx` | React parts: `Roll`, `Odometer`, `Led`, `Verdict`, `TrendArrow`, `Gauge`, `HazardTape`, `Meter`, `Knob`, `Lane`, `LaneLegend`, `fmt` |
| `src/features/meeting/cockpit/readings.ts` | Pure readings shared by the cockpit: verdict words, projection, likely committee vote |
| `src/main.tsx` | Imports the bundled fonts (fontsource), before `index.css` |

## 1. Palette

### Materials

| Token | Hex | Use |
| --- | --- | --- |
| `putty` | `#d7d3c8` | The chassis: page background (`bg-page`) |
| `putty-deep` | `#cdc8bc` | A strip on the chassis: header, room (`bg-room`) |
| `sheet` | `#fbfaf6` | A paper plate (`bg-panel`) |
| `sheet-raised` | `#f4f1ea` | Raised inside a plate (`bg-raised`) |
| `sheet-sunk` | `#efece4` | Sunk inside a plate (`bg-sunk`) |
| `sheet-inset` | `#e7e3d9` | A well, hover (`bg-inset`) |
| `rule` | `#b9b3a6` | Hairline inside a plate (`border-edge`) |
| `ink-black` | `#1c1b19` | Ink, plate edges (`text-ink`, `border-edge-strong`) |
| `deck` | `#1f1e1c` | The control deck under the knob |
| `deck-raised` | `#2a2926` | A key on the deck |
| `deck-line` | `#3a3834` | Lines on the deck |
| `deck-well` | `#0f0f0e` | Meter wells, the knob's hole |
| `on-deck` | `#efece4` | Text on the deck (14.1:1) |
| `on-deck-soft` | `#aaa59b` | Quiet text on the deck (6.8:1) |

Ink steps on paper: `text-ink` `#1c1b19`, `text-ink-soft` `#4a463f`,
`text-ink-faint` `#524d45`. All three pass AA on `sheet`, `putty` and
`putty-deep`.

### One colour per variable

A variable keeps its colour everywhere: plate, lane dots, effect screen.

| Variable | Fill | Ink (text on paper) |
| --- | --- | --- |
| Inflation without energy | `infl` `#ff5a1f` | `infl-ink` `#a8300a` |
| Unemployment | `jobs` `#2b50e8` | `jobs-ink` `#1f3fd1` |
| Growth | `growth` `#19b5c9` | `growth-ink` `#0a5f69` |
| Energy (out of your reach) | `energy` `#ffc21a`, on hazard tape | ink on yellow |

Text on a fill plate is ink (`#1c1b19`) on orange, teal and yellow, and
`#ffffff` on blue.

### State

| State | Lamp (a light, never text) | Text on paper |
| --- | --- | --- |
| Good | `led-good` `#19d36b` | `state-good` `#0f5e31` (`text-good`) |
| Watch | `led-watch` `#ffb000` | `state-watch` `#7a4f00` |
| Bad | `led-bad` `#ff3b30` | `state-bad` `#9e1f18` (`text-bad`) |

A state is always a lamp plus a word ("too high", "on target"), never colour
alone.

### Your hand

`you` `#ff2d87` (fill) and `you-ink` `#a3004f` (text on paper, 7.5:1).
Magenta is reserved for what the player sets or changed: the knob's pointer,
the commit key, "+0.2 vs doing nothing", the recap figure, the focus ring. Nothing else
is magenta. It is `bg-accent`; `text-on-accent` is ink.

### Legacy names

Every older palette name (`term-*`, `amber-*`, `up-*`, `down-*`, `vault*`,
`walnut-*`, `brass-*`, `paper*`, `ink-900..400`, `viridian`, `claret`) is an
alias onto the materials above, so screens not yet redrawn still render in
the instrument's materials. Do not use them in new code; use the semantic
tokens (`bg-panel`, `text-ink`, `border-edge-strong`, `text-good`...) or the
instrument names.

## 2. Type

| Role | Face | Where |
| --- | --- | --- |
| Figures, labels, titles | Archivo Variable, width 108 %, weights 700-900, tabular | `.in-num`, `.in-label`, `font-display`, `font-mono` |
| Prose | Instrument Sans 400 / 600 / 700 | `font-sans` (default) |

Both are bundled (`@fontsource-variable/archivo`, `@fontsource/instrument-sans`):
no request leaves the origin.

Scale (rem): big figure on a plate 3.5 desktop / 2.25 phone; effect figure
`clamp(5.5rem, 20vw, 13rem)`; lane end value 2; rate readout 2.5 / 1.875; plate title 0.8125
bold; body 0.875; caption 0.75. No uppercase tracking-heavy labels: labels are
sentence case in Archivo bold.

Numbers: one decimal (`fmt(value)`), a true minus sign (`−`), signs on changes
(`fmt(x, { sign: true })`), `%` set smaller after the figure.

## 3. Components

All in `instrument.css`; the React wrappers in `components/instrument/parts.tsx`.

| Part | Class / component | Notes |
| --- | --- | --- |
| Plate | `.in-plate`, `--screws`, `--infl` / `--jobs` / `--growth` / `--anchor` / `--deck` | A paper or coloured plate, 2 px ink edge, bevel shadow |
| Lamp | `<Led state>` / `.in-led--good/watch/bad` | Always next to a word |
| Verdict | `<Verdict state word>` | Lamp plus word on a paper tag |
| Trend arrow | `<TrendArrow heading>` | Rotated by transform |
| Gauge | `<Gauge value min max low high>` | Track, target window, needle; the needle's carrier is clipped (`overflow-x: clip`) so a reading off the scale never widens the page |
| Rolling figure | `<Roll text>` | Fades and rises on change |
| Odometer | `<Odometer from to>` | Digits roll from one value to the next; `role="img"` with the final value as label |
| Hazard tape | `<HazardTape>` / `.in-hazard` | Yellow/black stripes, text on a solid yellow band inside. Only for energy |
| Segment meter | `<Meter name value of segments risk read>` | `role="meter"`; `risk` blinks the segments the move would cost; `read` is the word ("fair", "3 of 4 · majority"). On phone the figure hides and the word stays: every meter is labelled |
| Knob | `<Knob value min max step onChange label valueText marks>` | Rotary drag with pointer capture, arrow keys, and a hidden native `<input type="range">` that carries the value (tools fill it) |
| Key | `.in-key`, `--paper`, `--you` | Deck key; paper key; the magenta commit key (one per screen) |
| Fader | `.in-fader` | Native range styled as a fader |
| Flip cover | `.in-cover` with `data-open` / `data-off` | Hazard cover over a crisis tool |
| Lane | `<Lane withYou without min max low high>` + `<LaneLegend>` | The sequencer: eight steps, your dot (solid, 14 px) inside the doing-nothing ring (dashed, 24 px). The ring is larger, so when both coincide it still shows |
| Sheet | `.in-sheet-handle`, `.in-sheet-body`, `.ck-sheet` | Drawer for the other tools on phone |
| Fold | `FoldedPanel` (`.ck-fold`) | A collapsed panel shows its state in one word on the right |
| Order strip | `OrderBanner` (`.in-order`) | Ink strip, severity lamp on the left edge, the command, the goal line |
| Effect | `ReactionPanel` (`.in-effect`) | Full-screen moment between two meetings, on putty. The big figure is in the inflation ink; a thin top band and a tag take the verdict's lamp colour ("closer to your goal", "further from your goal", "no clear change yet"). "The day after" lists the two biggest same-day market moves (`biggestMoves` in `marketMoves.ts`, ranked against each market's typical move) and the vote; a move with no unit of its own carries its reference under its name (market nerves: the level now and the calm level, `VOLATILITY.base`; the currency: per cent stronger or weaker against its trading partners); the full tape and the vote stay folded. Two columns on desktop, one on phone |
| Same legend | `SameLegend` (`.ck-key-same`) | When your path equals doing nothing at every step: one glyph, your dot inside its ring, "with you = doing nothing, all the way" |
| Priced tick | `.ck-expect-tick` | Small yellow tick on the knob at the move markets expect (rounded to the knob's 25 bp step), beside the readout "markets expect +65 bp" |

### The cockpit layout (`.ck`)

| Width | Areas |
| --- | --- |
| < 768 (phone, 390x844) | `sit` / `proj` / `res` / `tools` / `detail`, stacked: situation band, projection, reserves, knob and commit key under the thumb, the rest below |
| 768-1179 | two columns: `sit proj res detail` on the left, `tools` on the right |
| ≥ 1180 | two stacked columns (`.ck-col`: `sit` and `detail` / `proj` and `res`) plus the deck (`tools`); no row ties the middle column to the left one. Below 1180 the `.ck-col` wrappers use `display: contents`, so phone and tablet are unchanged |

## 4. Motion

- Only `transform` and `opacity`. Never animate width, height, top or colour.
- 200-400 ms. `--ease-out` for arrivals, `--ease-spring` for the knob and the
  dot peeling off the ring.
- Figures roll (`Roll`, `Odometer`), they do not jump.
- `prefers-reduced-motion: reduce` sets every animation and transition to
  near zero (`tokens.css`), and `useReducedMotion()` skips the effect's
  delayed peel.
- `animate-change`: a magenta underline that grows under a changed value.

## 5. Do / don't

Do:

- Use the semantic tokens; a screen re-themes when they change.
- Put text inside the element that has the background. `tools/contrast.mjs`
  resolves backgrounds through DOM ancestors, not visual stacking.
- Give every lamp and colour a word next to it.
- Keep a collapsed panel's state visible in one word.
- Keep phone figures under the cap (`tools/figures.mjs`, 13): spell counts in
  words in fold summaries, hide meter figures on phone, mark chart axes
  `data-chart-scale`.
- Write class names literally (`cond ? 'a a--x' : 'a a--y'`). A template like
  `` `a--${kind}` `` is invisible to Tailwind and to `check:classes`.

Don't:

- Use magenta for anything that is not the player's hand.
- Use the hazard tape for anything but energy, or yellow as a warning colour.
- Put an `opacity-*` class on an element that carries text (`lintGuards`):
  dim with a quieter ink token.
- Put colour on text with a lamp colour (`led-*`): lamps are lights; text uses
  `state-*` or the `-ink` variants.
- Add a second confirm key. One magenta key per screen.
- Type a figure about the game's clock into copy ("two years"): derive it from
  `MEETINGS_PER_YEAR` and the horizon (`copyFigures.test`).

## 6. For wave 3

- The meeting screen and the effect are redrawn. The room (desk, advisers,
  charts), the briefing, the bulletin, the press conference, the end screens
  and Build Europe inherit the materials through the aliases but keep their
  old layout. Redraw them with these parts, not new ones.
- Build Europe's prototype is still at `/proto/d/europe`
  (`src/prototypes/d/`, its own `.dk-*` stylesheet). Port it onto
  `instrument.css` and delete the folder and the route.
- The tools other than the rate are keys that open the room's desk; making
  them live faders on the cockpit is a follow-up.
- "Public trust" is the third reserve (published `public_approval`).
  Political pressure is latent and may not be shown (`noLatentOnScreen`).

## 7. Hidden themes (comparison, December 2026)

The player found the instrument "a bit aggressive" and "a bit toy-like".
Three themes re-dress it without touching a component, for comparison:

| Address | Theme | Intent |
| --- | --- | --- |
| (none) | The instrument | Unchanged: no rule in `themes.css` applies without the attribute |
| `?theme=v1` | Atelier | The instrument from a museum workshop: warm greys, hairlines, colour as a keyline, medium-weight figures |
| `?theme=v2` | Night desk | The instrument on a trading desk at night: blue slate, luminous inks, slightly condensed figures |
| `?theme=v3` | Intaglio | Not an instrument: a banknote. Security paper, intaglio green, Source Serif 4, fine-line rosettes, violet for your hand |

- `src/theme.ts` reads `?theme=` once at start-up and sets `data-theme` on
  `<html>`; nothing is stored. `loadFaces` asks for the theme's faces.
- `src/styles/themes.css`: token overrides per theme, then shared part
  overrides (hairlines instead of 2 px ink edges, no tilted tag, no screws,
  variable plates as a keyline plus the variable's ink, a 2 px key foot), then
  per-theme specifics.
- Type is calmed by clamping, not by editing forty rules: each theme declares
  its own family over the bundled files (Archivo, Instrument Sans, and for v3
  `@fontsource-variable/source-serif-4`) with narrower `font-weight` and
  `font-stretch` ranges, so a part asking for 900 at 125 % gets the theme's
  ceiling.
- Audit a theme with the same tools: `MANDATE_THEME=v1` makes `drive.mjs` add
  the parameter to every page it opens (`node tools/contrast.mjs`, captures).
