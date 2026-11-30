/**
 * Headless simulation check (run with `npm run sim:check`).
 * Verifies the core rules without a browser: construction, shipyard, fleet
 * dispatch with distance-based fuel/time, mission rewards and determinism of
 * the event-driven tick.
 */
import assert from 'node:assert/strict';
import {
  BODIES,
  RESOURCE_TYPES,
  advance,
  createInitialState,
  createShipCounts,
  dispatchFleet,
  getBodyDistance,
  getFleetPosition,
  getProductionReport,
  previewDispatch,
  queueModule,
  queueShips,
  type CommandResult,
  type GameState,
} from '../src/simulation/index.ts';

function expectOk(result: CommandResult): GameState {
  if (!result.ok) throw new Error(`Command failed: ${result.error}`);
  return result.state;
}

let state = createInitialState(0);
const startAlloys = state.resources.alloys;

// 1. Station construction ------------------------------------------------
state = expectOk(queueModule(state, 'shipyard'));
assert.ok(state.resources.alloys < startAlloys, 'shipyard cost deducted');
assert.equal(queueShips(state, 'scout', 1).ok, false, 'ships require a finished shipyard');
state = advance(state, 41);
assert.ok(state.modules.some((m) => m.type === 'shipyard'), 'shipyard completed');
assert.equal(state.constructionQueue.length, 0);

// 2. Shipyard -------------------------------------------------------------
state = expectOk(queueShips(state, 'scout', 2));
state = advance(state, 17);
assert.equal(state.hangar.scout, 3, 'two scouts built (plus starter scout)');

// 3. Fleet dispatch: time and fuel from the current 3D distance ------------
const order = { targetBodyId: 'tethys' as const, mission: 'survey' as const, ships: createShipCounts({ scout: 2 }) };
const preview = previewDispatch(state, order);
const distance = getBodyDistance('aurora', 'tethys', state.simTime);
assert.ok(Math.abs(preview.distance - distance) < 1e-9, 'preview uses current distance');
assert.ok(Math.abs(preview.travelTime - distance / 4) < 1e-9, 'travel time = distance / speed');
const helium = state.resources.helium3;
state = expectOk(dispatchFleet(state, order));
assert.equal(state.resources.helium3, helium - preview.fuelCost, 'fuel deducted');
assert.equal(state.hangar.scout, 1);
const fleet = state.fleets[0];
const launch = getFleetPosition(fleet, fleet.departureTime);
assert.ok(Math.hypot(launch.x - fleet.launchPosition.x, launch.y - fleet.launchPosition.y, launch.z - fleet.launchPosition.z) < 1e-9);

// 4. Mission round trip ----------------------------------------------------
const navBefore = state.resources.navData;
state = advance(state, 400);
assert.equal(state.fleets.length, 0, 'fleet returned');
assert.equal(state.hangar.scout, 3, 'ships back in hangar');
assert.ok(state.resources.navData >= navBefore + BODIES.tethys.surveyReward.navData! * 2, 'survey reward delivered');

// 5. Determinism: one big step == many small steps -------------------------
let base = expectOk(queueModule(createInitialState(0), 'alloyRefinery'));
base = expectOk(queueModule(base, 'heliumExtractor'));
const oneStep = advance(base, 120);
let manySteps = base;
for (let i = 0; i < 480; i++) manySteps = advance(manySteps, 0.25);
for (const type of RESOURCE_TYPES) {
  assert.ok(Math.abs(oneStep.resources[type] - manySteps.resources[type]) < 1e-6, `deterministic ${type}`);
}
assert.equal(oneStep.modules.length, manySteps.modules.length);

const report = getProductionReport(oneStep.modules);
console.log('Simulation check passed ✔');
console.log(`  modules: ${oneStep.modules.map((m) => m.type).join(', ')}`);
console.log(`  energy: ${report.energy.produced}/${report.energy.consumed} (efficiency ${(report.energy.efficiency * 100).toFixed(0)} %)`);
console.log(`  survey fleet: distance ${preview.distance.toFixed(1)} u, flight ${preview.travelTime.toFixed(1)} s, fuel ${preview.fuelCost} He-3`);
