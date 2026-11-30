# HELIOS DRIFT – MVP (Phase 1)

Asynchronous 3D sci-fi strategy game in the browser: a live Keplerian solar system,
a modular orbital station that visibly grows with every module, and fleets whose
flight time and fuel cost depend on the *current* 3D distance between planets.

## Quick start

```bash
npm install
npm run dev        # Vite (http://localhost:5173) + Fastify API (http://localhost:8787)
```

| Script | Purpose |
|---|---|
| `npm run dev` | Frontend + backend with hot reload (`/api` is proxied to the backend) |
| `npm run build` | Type-check (app, server, simulation) and production build |
| `npm run sim:check` | Headless check of the simulation rules (construction, shipyard, fleets, determinism) |
| `npm run server` | Backend only |

The game also runs **without the backend** – saves then fall back to `localStorage`.
Set `HELIOS_API_PORT` / `HELIOS_DB_PATH` to change the API port or SQLite file
(default `data/helios.db`).

## Controls

- Click a planet (or use the left navigator) to focus and inspect it
- Drag to orbit, scroll to zoom, right-drag to pan
- `B` Station · `Y` Shipyard · `F` Fleets · `Esc` system overview
- Top right: simulation speed (pause, 1×, 5×, 20×)

## Architecture

```
src/
├─ simulation/   Pure TypeScript game rules – no React/three.js (shared with server)
│  ├─ orbits.ts        Kepler solver; getBodyPosition(body, t) is the single source of truth
│  ├─ economy.ts       Production rates, energy balance, cost scaling
│  ├─ construction.ts  Module construction queue + docking slots
│  ├─ shipyard.ts      Ship production queue
│  ├─ fleets.ts        Dispatch preview, distance-based fuel/time, missions, flight path
│  └─ engine.ts        advance(state, dt) – event-driven tick (offline catch-up safe)
├─ store/        Zustand stores (game state, UI state), tick loop, persistence
├─ scene/        React Three Fiber rendering (reads stores, never mutates game state)
├─ ui/           Tailwind HUD (ResourceBar, BuildMenu, Shipyard, FleetMenu, Inspector…)
├─ i18n/         UI strings (English, i18n-ready, type-checked keys)
server/          Fastify + node:sqlite save storage (free, file based)
scripts/         Headless simulation check
```

Key design decisions:

- **Timestamp-driven simulation.** The state stores `simTime` and `lastUpdatedAt`.
  `advance()` integrates resources piecewise between events (construction done,
  ship built, fleet arrival), so a 24 h offline catch-up gives the same result as
  real-time ticking.
- **Same orbit math for rendering and rules.** The fleet ETA/fuel shown in the HUD
  is computed from exactly the positions the scene renders.
- **Fleets home in on moving targets.** The flight path is a Bézier arc from the
  launch point to the target's live position; the dashed preview line shows where
  the target will be on arrival.
- **Copy-on-write state.** Unchanged branches keep their identity, so Zustand
  selectors (e.g. station modules) only re-render when something actually changed.

## Phase 2 ideas

Server-authoritative commands (the server can run the same `src/simulation` code),
multiple players/systems, combat with corvettes and shields, research tree.
