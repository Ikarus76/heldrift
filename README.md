# HELIOS DRIFT – Phase 2

Asynchronous 3D sci-fi strategy game in the browser: a live Keplerian solar system,
a modular orbital station that visibly grows with every module, a 6-tech research
tree, tactical space combat with outposts & pirate raids, and server-authoritative
commands sharing the pure TypeScript simulation engine.

## Quick start

```bash
npm install
npm run dev        # Vite (http://localhost:5173) + Fastify API (http://localhost:8787)
```

| Script | Purpose |
|---|---|
| `npm run dev` | Frontend + authoritative backend with hot reload (`/api` proxied) |
| `npm run build` | Type-check (app, server, simulation) and production build |
| `npm run sim:check` | Headless check of Phase 1 & Phase 2 rules (research, combat, raids, migration, determinism) |
| `npm run server` | Authoritative backend only |

The game also runs **without the backend** – commands and saves seamlessly fall
back to `localStorage` and reconcile when the server comes back online. Phase 1
(`v1`) saves automatically upgrade to Phase 2 (`v2`).

## Controls

- Click a planet (or use the left navigator) to focus and inspect it
- Drag to orbit, scroll to zoom, right-drag to pan
- `B` Station · `Y` Shipyard · `R` Research · `F` Fleets · `Esc` close / system overview
- Top right: simulation speed (pause, 1×, 5×, 20×)

## Phase 2 Highlights

- **Server-Authoritative Commands (`/api/game/:playerId/command` & `/sync`):**
  Fastify runs the exact same `src/simulation` engine as the client, validating
  commands, advancing simulation time, and persisting to `node:sqlite`.
- **Research & Doctrine (`R`):** 6 multi-level technologies (`Ion Thrusters`,
  `Helium-3 Catalysis`, `Deep-Core Mining`, `Quantum Astrometry`,
  `Plasma Weaponry`, `Harmonic Shielding`), accelerated by `Quantum Forge` modules.
- **Heavy Warships & Tactical Combat:** Researching `Plasma Weaponry Lv.1`
  unlocks the **Frigate** (with its own 3D low-poly model). Round-based fleet &
  fortification combat generates detailed **Battle Reports** accessible from the HUD.
- **Hostile Outposts & Pirate Raids:** Non-home worlds are guarded by tiered
  remnant outposts (visible in 3D orbit) that impose a harvest blockade until
  cleared via **Strike** missions, and periodically launch **Raider Fleets**
  against your home station's shields and hangar.
