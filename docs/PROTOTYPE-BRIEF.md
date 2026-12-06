# Cockpit prototype brief (interface sprint, wave 1)

For the agents building one visual-direction prototype each. Read `CLAUDE.md`, then
`docs/SPRINT-INTERFACE.md` in full (French; the game UI stays English). FIRST invoke the
Skill tool with skill `frontend-design:frontend-design` and follow it for all visual work.

## What to build

Read `X` below as your prototype letter.

Two screens on hidden routes, `/proto/X/meeting` and `/proto/X/europe`. They must not touch the existing screens. All code goes under `src/prototypes/X/`, plus the minimal route registration in the router. Do not edit `src/simulation/` and do not restyle existing screens.

### 1. `/proto/X/meeting`

A Fed meeting on medium, built with the real engine from `src/simulation/index.ts`:

```ts
createRunConfig({ institution: 'fed', difficulty: 'medium', seed: 'cockpit-1', simulationVersion: SIMULATION_VERSION })
```

then `startRun`. The screen is the cockpit of SPRINT-INTERFACE part 3: a goal line always visible at the top, and four parts.

1. **THE SITUATION.** Three or four vital signs:
   - inflation without energy (`latent.inflationCore`, the scored objective);
   - unemployment;
   - growth;
   - energy, shown once as "out of your reach" (headline minus core).

   Each sign has a big number, a state colour, a trend arrow, a one-word verdict, and its target visible on its gauge.
2. **YOUR TOOLS.** Every instrument in one place, one control each: the policy rate dial in bp, communication, the balance sheet, and crisis tools (see `availableInstruments`, `getInstrument`, `getInstrumentRange`).
   - Each tool says what it does in five words, and what it costs.
   - An unavailable tool is greyed, with a three-word reason.
3. **RESOURCES & PROJECTION.**
   - Credibility, committee support and room for manoeuvre, drawn as "armour energy" meters.
   - A projection that reacts **live** (under 100 ms, animated) to the dial: inflation without energy and unemployment 8 meetings out, with you against doing nothing. Use `projectSeries(state, pkg, ['core_inflation','unemployment'], 8)`, as `src/features/meeting/TradeOff.tsx` does.
4. **THE EFFECT.** After you confirm (`submitMeeting`), a short full-screen moment, then back to the cockpit:
   - the "with you" line peels off "without you";
   - the number rolls;
   - one concrete sentence.

**Layout.**
- Desktop: the three zones are visible at once.
- Phone (390×844):
  - the situation as a compact top band;
  - the projection in the middle;
  - the tools at the bottom, under the thumb;
  - detail opens with a gesture.

### 2. `/proto/X/europe`

A Build Europe stop at the 2010 crisis. The engine is `src/simulation/euro/europe.ts` and the UI is in `src/features/campaign/europe/`. To get the state, play history's road up to the 2010 stop deterministically.

Same cockpit, same style:
1. **The situation:** the year, big; the crisis; bars per country for unemployment, borrowing cost and growth.
2. **The tools:** the stop's reform cards, all visible at once.
3. **Resources & projection:** public support, sovereignty ceded, ratification odds, and, live, what the ticked reforms would change.
4. **The effect:** the years scroll, the country bars move, your Europe against history, and one sentence.

## Rules

- **Fonts:**
  - No Inter, Roboto, Arial or system font.
  - A display face with tabular figures for numbers, and a readable sans for text.
  - Bundled locally (an `@fontsource` package, or woff2 files in the repo): zero network at play time.
- **Motion:** animate `transform` and `opacity` only, and respect `prefers-reduced-motion`.
- **Contrast:** at least WCAG AA.
- **Banned (the "AI app" look):**
  - identical rounded cards with soft shadows;
  - columns of paragraphs;
  - everything at the same weight;
  - grey on grey;
  - purple gradients;
  - emoji icons;
  - any mascot.
- **Words:** very few. The key numbers are huge.

## Deliverables

- **Commit** on your worktree branch. The message ends with the session's attribution lines. Do not merge, push to main or deploy.
- **Checks:** `npm run build`, `npm test`, `npm run lint` (0 errors) and `npm run check:classes` all pass.
- **Captures with Playwright:**
  - Launch your **own** browser with `chromium.launch()`. Never connect to an existing CDP port.
  - Build, then serve with `npx vite preview --port 430N --strictPort`.
  - Write to `/private/tmp/claude-501/s/004400409314/scratchpad/proto-X/`:
    - `meeting-phone.png` (390×844);
    - `meeting-desktop.png` (1440×900);
    - `europe-phone.png`;
    - `europe-desktop.png`;
    - `effect-phone.png`;
    - `rate.webm`: about 8 s, phone size, made with `recordVideo`, moving the dial so the projection visibly reacts.
  - Stop your server when done.
- **Report:**
  - branch, commit and file list;
  - capture paths;
  - palette (hex), fonts and motion;
  - one honest paragraph on the weaknesses.
