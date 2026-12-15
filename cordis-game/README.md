# Cordis Game Runtime

Run the expedition with `pnpm dev` from this directory. Select A for automatic sword sweeps or B for automatic fire. Move on the board with WASD, arrows or adjacent tiles. Choose live combat or the P0-1 simulated win at an encounter. Use Escape on the board or in combat to inspect stats or return to the title. Materials persist until the page reloads.

## Balance editor

From `cordis-game`, run `pnpm dev` for the game and `pnpm balance` in a second terminal for the local Cordis editor. Open http://127.0.0.1:5174/ (override with `BALANCE_PORT`). Stop the editor with Ctrl+C. No editor runs on game startup.

- Each page edits one file under `balance/`. For example, open `http://127.0.0.1:5174/#dual` to tune twin swords. Switching pages retains drafts in this tab. Save and reload affect the current page only. Closing or refreshing the editor discards unsaved drafts. A stale revision blocks writes only to that file.
- For a new page, register the relative path and fields in `tools/balance/schema.json`, then import the data in `balance/index.ts`. Only explicitly registered pages are writable.
- A save reloads the development game and resets its current expedition. The game imports a read-only snapshot. Rebuild for packaged play. Electron copies only the compiled game from `dist`.
- Life and damage to players use half hearts. Times use seconds unless marked as frames (60 Hz). XP thresholds are cumulative. Levels 5 and 10 remain the branch and ultimate milestones. Probabilities use 0–1. Common and rare loot use cumulative cutoffs. Weapon text must retain each displayed placeholder exactly once.
- The editor changes existing effects and their parameters. New behaviors still require code. To add a field, update the JSON, its label and bounds in `tools/balance/schema.json`, and its consumer. Both Vite and the editor run the same validation. Run `node --test tests/*.mjs`, `pnpm test:e2e` and `pnpm build` before shipping. Gameplay tests include scenarios tuned to the MVP defaults.

### Trying encounters on port 5174

Open **试验场** on a weapon page to start with that weapon. Add independent slots, including repeated weapons. Base weapons use levels 1–4 and evolutions use 5–10. Character level controls the boss HP curve. Weapon levels are independent.

- Normal encounter difficulty uses the MVP enemy and wave curves. Leave total waves empty for the normal curve. Starting on wave 3 skips the first two waves and their rewards. Boss encounters use timed summons instead.
- The health multiplier scales enemy HP and shield separately, rounding up. It also applies to the boss and summons. A multiplier of 1 preserves the original values.
- **开始试验** and **重新试验** read the current files and overlay every dirty page in this tab. Stale or invalid drafts block the launch. Return to editing to adjust a value and start again. Only **保存本页** writes a file.
- Click the game to focus. Move with WASD or arrows, pause with Escape and leave with E when eligible. The trial has no expedition progression or persistent rewards.
- The editor compiles its scene in memory on first use. Restart `pnpm balance` after source changes. Each launch uses a fresh frame and Cordis context, importing the same combat modules with the selected snapshot. No standalone game server is required.

## Runtime

- **Cordis** owns the application context, plugin dependency lifecycle, service injection and resource disposal.
- **GUI** owns one React DOM root and exposes a small render service for future UI contributions.
- **Canvas** owns one PixiJS Application and exposes its application and canvas view.
- **TypeScript** is used throughout with strict checking.
- **Zustand** remains an available state library. There is deliberately no global or domain store in the framework shell; future business plugins should own the state they need.
- **Vite** provides development and production builds.
- **Playwright** is retained for browser-level runtime verification.

## Start

Requires Node >=22.12.

```sh
pnpm install
pnpm dev
```

## Verify

```sh
pnpm typecheck
node --experimental-strip-types --test tests/spin.mjs
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

The browser checks cover a simulated boss victory, extraction and a fresh board as well as live boss damage and pause/resume. On minimal Linux images install Chromium system dependencies and a CJK font for screenshot review. Play both live encounters separately to assess movement, timing and balance.

## Components

- `src/game/node.ts` defines position, sprite and health components. Coordinates use grid units on the board and world units in combat. Collision radii are independent of artwork.
- To replace artwork, add a transparent PNG to `public/art/` and update the matching filename in `src/game/art.ts`. Square art is centered on its node. Board icons use CSS sizing, combat sprites use world sizes.
- `expedition.ts` holds the run. Each `Battle` owns a fresh weapon, drops, and either waves or a boss. Only the result crosses back to the board.
- Adjust population caps in `waves.ts`. The current prototype tries 50 live and 100 per wave. Signal recovery remains unavailable until signal is implemented.

## Extension boundaries

- Register providers in `src/main.ts`.
- GUI and Canvas are independent Cordis plugins. Each plugin owns and disposes the resources it creates.
- GUI is for DOM/React content; Canvas is for Pixi rendering.
- Add Zustand stores only when a real domain needs state, and keep ownership with that domain rather than introducing a global store by default.
- Prefer Cordis, PixiJS, React and established community packages before writing infrastructure. Do not add a generic framework, ECS, scene system, event bus or resource manager without a concrete requirement.
- Keep business behavior out of the runtime foundation. Add it later as separate plugins/modules when its requirements are agreed.

## Chinese typography

The UI prefers Alibaba PuHuiTi 3.0 and falls back to system fonts. Install 55 Regular from the [official font platform](https://www.alibabafonts.com/) on the browser host for consistent rendering. Font binaries are not redistributed here. Minimal headless Linux images need a Chinese font even when DOM text assertions pass.

## Windows x64 desktop

On Windows with Node 26 and pnpm 12.26, run these commands in `cordis-game`.

```powershell
pnpm install --frozen-lockfile
pnpm build:win
```

Distribute `release/Expedition-Windows-x64.exe` alone. This unsigned portable build extracts on launch and includes Electron and the Vite output. Playing requires no local server or Node installation.
