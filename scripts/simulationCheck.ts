/**
 * Headless simulation check (run with `npm run sim:check`).
 * Verifies Phase 1 + Phase 2 rules without a browser: construction, research,
 * frigate tech unlock, distance-based fleet logistics with tech bonuses,
 * outpost assault & battle reports, pirate raid defense, v1->v2 migration, and
 * determinism of the event-driven tick.
 */
import assert from 'node:assert/strict';
import {
  BODIES,
  RESOURCE_TYPES,
  advance,
  applyCommand,
  createInitialState,
  createShipCounts,
  getBodyDistance,
  getFleetPosition,
  getProductionReport,
  isOutpostActive,
  migrateSave,
  previewDispatch,
  type CommandResult,
  type GameState,
} from '../src/simulation/index.ts';

function expectOk(result: CommandResult): GameState {
  if (!result.ok) throw new Error(`Command failed: ${result.error}`);
  return result.state;
}

let state = createInitialState(0);
const startAlloys = state.resources.alloys;

// 1. Station construction & Quantum Forge ---------------------------------
state = expectOk(applyCommand(state, { type: 'buildModule', moduleType: 'shipyard' }));
assert.ok(state.resources.alloys < startAlloys, 'shipyard cost deducted');
assert.equal(
  applyCommand(state, { type: 'buildShips', shipType: 'scout', count: 1 }).ok,
  false,
  'ships require a finished shipyard',
);
state = advance(state, 41);
assert.ok(state.modules.some((m) => m.type === 'shipyard'), 'shipyard completed');

// 2. Research: Ion Drives + Plasma Weaponry -> Frigate unlock -------------
state = expectOk(applyCommand(state, { type: 'startResearch', techId: 'ionDrives' }));
assert.equal(
  applyCommand(state, { type: 'startResearch', techId: 'miningLasers' }).ok,
  false,
  'cannot run two research projects simultaneously',
);
state = advance(state, 20);
assert.equal(state.research.ionDrives, 1, 'Ion Drives Lv.1 completed');

// Frigate is locked before Plasma Weaponry Lv.1
state = {
  ...state,
  resources: { alloys: 5000, helium3: 3000, quantumCores: 300, navData: 300 },
};
assert.equal(
  applyCommand(state, { type: 'buildShips', shipType: 'frigate', count: 1 }).ok,
  false,
  'frigate locked before plasmaWeapons',
);
state = expectOk(applyCommand(state, { type: 'buildModule', moduleType: 'quantumLab' }));
state = advance(state, 40);
state = expectOk(applyCommand(state, { type: 'startResearch', techId: 'plasmaWeapons' }));
state = advance(state, 30);
assert.equal(state.research.plasmaWeapons, 1, 'Plasma Weaponry Lv.1 completed');

// 3. Shipyard builds scouts, corvettes & unlocked frigate -----------------
state = expectOk(applyCommand(state, { type: 'buildShips', shipType: 'scout', count: 2 }));
state = expectOk(applyCommand(state, { type: 'buildShips', shipType: 'corvette', count: 3 }));
state = expectOk(applyCommand(state, { type: 'buildShips', shipType: 'frigate', count: 2 }));
state = advance(state, 160);
assert.equal(state.hangar.scout, 3, 'two scouts built (plus starter scout)');
assert.equal(state.hangar.corvette, 3, 'three corvettes built');
assert.equal(state.hangar.frigate, 2, 'two frigates built');

// 4. Fleet dispatch with Ion Drives speed bonus ---------------------------
const surveyOrder = {
  targetBodyId: 'tethys' as const,
  mission: 'survey' as const,
  ships: createShipCounts({ scout: 2 }),
};
const preview = previewDispatch(state, surveyOrder);
const distance = getBodyDistance('aurora', 'tethys', state.simTime);
assert.ok(Math.abs(preview.distance - distance) < 1e-9, 'preview uses current distance');
assert.equal(preview.speed, 4.6, 'scout speed boosted by Ion Drives Lv.1 (4 * 1.15)');
const helium = state.resources.helium3;
state = expectOk(applyCommand(state, { type: 'dispatchFleet', order: surveyOrder }));
assert.equal(state.resources.helium3, helium - preview.fuelCost, 'fuel deducted');
const fleet = state.fleets[0];
const launch = getFleetPosition(fleet, fleet.departureTime);
assert.ok(
  Math.hypot(launch.x - fleet.launchPosition.x, launch.y - fleet.launchPosition.y, launch.z - fleet.launchPosition.z) <
    1e-9,
);

const navBefore = state.resources.navData;
state = advance(state, 120);
assert.equal(state.fleets.length, 0, 'survey fleet returned');
assert.ok(state.resources.navData >= navBefore + BODIES.tethys.surveyReward.navData! * 2, 'survey reward delivered');

// 5. Strike mission vs Kessler outpost & Battle Report --------------------
assert.equal(isOutpostActive(state.outposts.kessler), true, 'Kessler outpost initially active');
const strikeOrder = {
  targetBodyId: 'kessler' as const,
  mission: 'attack' as const,
  ships: createShipCounts({ corvette: 3, frigate: 2 }),
};
const strikePreview = previewDispatch(state, strikeOrder);
assert.ok(strikePreview.playerPower > strikePreview.hostilePower, 'strike force stronger than Kessler garrison');
const coresBeforeStrike = state.resources.quantumCores;
state = expectOk(applyCommand(state, { type: 'dispatchFleet', order: strikeOrder }));
state = advance(state, 180);
assert.equal(isOutpostActive(state.outposts.kessler), false, 'Kessler outpost pacified after victory');
assert.ok(state.battleReports.some((r) => r.kind === 'assault' && r.outcome === 'victory'), 'victory battle report recorded');
assert.ok(state.resources.quantumCores > coresBeforeStrike, 'plunder delivered on return');

// 6. Pirate raid & Station Defense ----------------------------------------
state = expectOk(applyCommand(state, { type: 'buildModule', moduleType: 'shieldGenerator' }));
state = advance(state, 400); // Triggers raid launch + arrival against shielded station + fleet
assert.ok(state.battleReports.some((r) => r.kind === 'defense'), 'station defense battle report generated');

// 7. Save migration (v1 -> v2) --------------------------------------------
const legacySave = {
  version: 1,
  createdAt: 1000,
  lastUpdatedAt: 2000,
  simTime: 95,
  resources: { alloys: 500, helium3: 200, quantumCores: 15, navData: 10 },
  homeBodyId: 'aurora',
  modules: [{ id: 'mod-1', type: 'solarArray', slot: 0, completedAt: 0 }],
  constructionQueue: [],
  shipyardQueue: [],
  hangar: { scout: 2, freighter: 1, corvette: 0 },
  fleets: [],
  events: [],
  nextId: 5,
};
const migrated = migrateSave(legacySave);
assert.ok(migrated !== null && migrated.version === 2, 'v1 save migrated to v2');
assert.equal(migrated.hangar.scout, 2);
assert.equal(migrated.hangar.frigate, 0);
assert.equal(isOutpostActive(migrated.outposts.tethys), true);

// 8. Determinism: one big step == many small steps ------------------------
let base = expectOk(applyCommand(createInitialState(0), { type: 'buildModule', moduleType: 'alloyRefinery' }));
base = expectOk(applyCommand(base, { type: 'startResearch', techId: 'ionDrives' }));
const oneStep = advance(base, 120);
let manySteps = base;
for (let i = 0; i < 480; i++) manySteps = advance(manySteps, 0.25);
for (const type of RESOURCE_TYPES) {
  assert.ok(Math.abs(oneStep.resources[type] - manySteps.resources[type]) < 1e-6, `deterministic ${type}`);
}
assert.equal(oneStep.research.ionDrives, manySteps.research.ionDrives);

const report = getProductionReport(state.modules, state.research);
console.log('Phase 2 simulation check passed ✔');
console.log(`  modules: ${state.modules.map((m) => m.type).join(', ')}`);
console.log(`  techs: ionDrives=${state.research.ionDrives}, plasmaWeapons=${state.research.plasmaWeapons}`);
console.log(`  battle reports: ${state.battleReports.length} (${state.battleReports.map((r) => `${r.kind}:${r.outcome}`).join(', ')})`);
console.log(`  energy: ${report.energy.produced}/${report.energy.consumed} (efficiency ${(report.energy.efficiency * 100).toFixed(0)} %)`);
