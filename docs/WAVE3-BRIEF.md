# Interface sprint, wave 3: one screen per agent

Read `CLAUDE.md`, `docs/SPRINT-INTERFACE.md` (French; the UI stays English) and `docs/DESIGN-SYSTEM.md`, which wave 2 wrote from direction D, "the instrument". Then invoke the Skill tool with skill `frontend-design:frontend-design` and follow it.

## Your job

Bring ONE screen into the design system. The system already exists, with its tokens, components and motion. Use it. Do not invent a second one, and do not edit its shared components. If something you need is missing, build it locally in your screen's folder, and say so in your report so it can be promoted later.

Apply the cockpit logic of SPRINT-INTERFACE part 3 wherever it fits:
- the goal is always visible;
- the key numbers are huge, with very few words;
- colour carries information (one colour per variable, as in DESIGN-SYSTEM);
- detail opens with a gesture, and a closed panel states its state in one word.

Phone first: 390×844, with the main action under the thumb. Desktop: 1440×900.

## Hard rules

- **Files you may touch:** only your screen's files, listed in your prompt, and their tests.
- **Off limits:**
  - never edit `src/simulation/`;
  - never touch `docs/sources/`;
  - never add network calls or fonts loaded from the network;
  - no mascot.
- **Behaviour:** keep it as it is.
  - Tests that check behaviour must keep passing.
  - Update tests that pin markup or text, and only when the change is the point.
  - Keep every `data-*` hook that tools rely on (`tools/*.mjs`, `drive.mjs`). Grep before you remove one.
- **Finish line:**
  - `npm run build`;
  - `npx vitest run --maxWorkers=4` green;
  - `npm run lint` with 0 errors;
  - `npm run check:words` (quick surface under 65);
  - `npm run check:classes`.
- **Checks that need a server:** build, then serve with `npx vite preview --port <your port> --strictPort` and set `MANDATE_URL=http://localhost:<port>`. Run `node tools/figures.mjs` (default phone screen ≤ 13 figures) and `node tools/contrast.mjs` (AA). Stop the server afterwards.
- **Browser:** launch your own with `chromium.launch()`. Never connect to an existing CDP port.
- **Commits:** commit on your worktree branch. The message ends with the session's attribution lines. Do not merge, push or deploy.
- **Captures:** before and after, phone and desktop, into `/private/tmp/claude-501/s/004400409314/scratchpad/wave3/<screen>/`.

## Report

- branch and commits;
- the files you touched;
- check results with numbers;
- capture paths;
- anything you built locally that belongs in the shared system;
- one honest paragraph on what is still weak.
