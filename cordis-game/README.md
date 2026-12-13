# Cordis Game Runtime

A minimal Web-first application shell. This repository currently contains the runtime foundation only; game-specific behavior is intentionally absent.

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
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

The smoke test checks that the startup error is hidden after navigation, one canvas is mounted, the static GUI host is visible and no page errors were observed during the test. The error element starts hidden. Host visibility alone does not verify React rendering or successful completion of both plugins.

## Selecting the next integration

The current shell supports a browser prototype. See the [design index](../README.md) for proposed playtests. There is no gameplay loop yet.

- Keep route and settlement rules independent of React and Pixi. Start with ordinary TypeScript functions when no service lifecycle is needed.
- When an encounter needs to exchange state with exploration, identify the owner of expedition state first. Keep frame updates local to the encounter and pass its outcome back once. Avoid mirroring live state across React and Pixi.
- Before adopting a community gameplay library, try one encounter through entry, exit and re-entry. Check who owns the clock, input, canvas and cleanup, plus compatibility and licensing. Record the tradeoff if it requires another runtime.

## Extension boundaries

- Register providers in `src/main.ts`.
- GUI and Canvas are independent Cordis plugins. Each plugin owns and disposes the resources it creates.
- GUI is for DOM/React content; Canvas is for Pixi rendering.
- Add Zustand stores only when a real domain needs state, and keep ownership with that domain rather than introducing a global store by default.
- Prefer Cordis, PixiJS, React and established community packages before writing infrastructure. Do not add a generic framework, ECS, scene system, event bus or resource manager without a concrete requirement.
- Keep business behavior out of the runtime foundation. Add it later as separate plugins/modules when its requirements are agreed.


## Gameplay integration candidates

Prefer small, focused open-source dependencies. Compare the amount of code and lifecycle management each dependency actually removes. These are directions for evaluation, not installed features.

| Concern | First approach |
| --- | --- |
| Time and pause | Check Pixi ticker controls first. Define which simulation updates freeze and which UI or effects continue. If needed, add only the missing pause behavior. |
| Entity updates | Evaluate Godot-style nodes with components. Discuss ownership and update order before adopting an engineering convention. No ECS decision is needed for P0. |
| Collision and spatial queries | Evaluate standalone open-source libraries against representative queries before writing a spatial index. |
| Input | Map physical inputs to actions. Use a small library or a thin plugin if existing options require an engine. |
| Moving objects | Measure movement, hit resolution and status updates separately. Keep game-specific rules local where a generic framework would add translation overhead. |
| Content | Start with Pixi assets and simple JSON. Consider asset components when attachment and lifetime warrant them. |
| State | Keep state at its point of use. Lift shared data to the nearest common owner and separate stores by responsibility. |
