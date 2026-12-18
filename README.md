# HELIOS DRIFT – Phase 3

Asynchronous 3D sci-fi strategy game in the browser: a live Keplerian solar system,
a modular orbital station that visibly grows with every module, a 6-tech research
tree, tactical space combat with outposts & pirate raids, planetary colonization
with automated 3D freighter convoys, and server-authoritative commands.

## Quick start

```bash
npm install
npm run dev        # Vite (http://localhost:5173) + Fastify API (http://localhost:8787)
```

| Script | Purpose |
|---|---|
| `npm run dev` | Frontend + authoritative backend with hot reload (`/api` proxied) |
| `npm run build` | Type-check (app, server, simulation) and production build |
| `npm run sim:check` | Headless check of Phase 1–3 rules (research, combat, colonies, convoys, migration, determinism) |
| `npm run server` | Authoritative backend only |

The game also runs **without the backend** – commands and saves seamlessly fall
back to `localStorage` and reconcile when the server comes back online. Phase 1
(`v1`) and Phase 2 (`v2`) saves automatically upgrade to Phase 3 (`v3`).

## Controls

- Click a planet (or use the left navigator) to focus and inspect it
- Drag to orbit, scroll to zoom, right-drag to pan
- `B` Station · `Y` Shipyard · `R` Research · `C` Colonies · `F` Fleets · `Esc` close / system overview
- Top right: simulation speed (pause, 1×, 5×, 20×)

## Highlights (Phase 1 – 3)

- **3D Keplerian Solar System & Modular Station:** Live orbits, procedural low-poly
  worlds, docked station modules with bloom lighting, and dynamic 3D flight paths.
- **Server-Authoritative Commands (`/api/game/:playerId/command` & `/sync`):**
  Fastify runs the exact same `src/simulation` engine as the client, persisting to `node:sqlite`.
- **Research & Tactical Combat:** 6 multi-level technologies, heavy **Frigate**
  warships, tiered hostile outposts, pirate raids, and round-by-round **Battle Reports**.
- **Colonization & Automated Freighter Convoys (`C`):** Unlock **Colony Arks** via
  *Quantum Astrometry Lv.1*, colonize pacified worlds to construct visible 3D
  orbital colony hubs (`Lv.1..5`, specializations: *Extraction*, *Telemetry*,
  *Bastion*), and assign dedicated **Freighter Convoys** that automatically fly
  across live 3D orbits to haul extracted resources back to Aurora.

## Credits

3D-Modelle (Station, Probe, Freighter, Corvette) generiert mit Tripo (CC BY 4.0); Konzeptgrafiken generiert mit Higgsfield.
