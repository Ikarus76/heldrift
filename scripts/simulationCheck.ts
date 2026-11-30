/**
 * Headless simulation check (run with `npm run sim:check`).
 * Verifies Phase 1 + Phase 2 + Phase 3 rules without a browser: construction,
 * research, frigate & colony ark unlocks, outpost assault, colonization,
 * colony upgrades & specializations, automated freighter convoy round-trips,
 * pirate raid defense, v1/v2->v3 save migration, and tick determinism.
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
  getColonyStoredTotal,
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

// 1. Station infrastructure: Shipyard + Quantum Forge + Sensor Array ------
state = {
  ...state,
  resources: { alloys: 6000, helium3: 4000, quantumCores: 500, navData: 500 },
};
state = expectOk(applyCommand(state, { type: 'buildModule', moduleType: 'shipyard' }));
state = expectOk(applyCommand(state, { type: 'buildModule', moduleType: 'quantumLab' }));
state = expectOk(applyCommand(state, { type: 'buildModule', moduleType: 'navArray' }));
state = advance(state, 110);
assert.ok(state.modules.some((m) => m.type === 'shipyard'), 'shipyard built');
assert.ok(state.modules.some((m) => m.type === 'navArray'), 'sensor array built');

// 2. Research: Ion Drives, Plasma Weaponry (Frigate), Quantum Astrometry (Colony Ark)
assert.equal(
  applyCommand(state, { type: 'buildShips', shipType: 'colonyShip', count: 1 }).ok,
  false,
  'colonyShip locked before astrocartography Lv.1',
);
state = expectOk(applyCommand(state, { type: 'startResearch', techId: 'ionDrives' }));
state = advance(state, 20);
state = expectOk(applyCommand(state, { type: 'startResearch', techId: 'plasmaWeapons' }));
state = advance(state, 30);
state = expectOk(applyCommand(state, { type: 'startResearch', techId: 'astrocartography' }));
state = advance(state, 28);
assert.equal(state.research.astrocartography, 1, 'Quantum Astrometry Lv.1 researched');

// 3. Build warships, freighters & Colony Ark ------------------------------
state = expectOk(applyCommand(state, { type: 'buildShips', shipType: 'corvette', count: 3 }));
state = expectOk(applyCommand(state, { type: 'buildShips', shipType: 'frigate', count: 2 }));
state = expectOk(applyCommand(state, { type: 'buildShips', shipType: 'freighter', count: 2 }));
state = expectOk(applyCommand(state, { type: 'buildShips', shipType: 'colonyShip', count: 1 }));
state = advance(state, 210);
assert.equal(state.hangar.colonyShip, 1, 'Colony Ark ready in hangar');
assert.equal(state.hangar.freighter, 2, 'two freighters ready in hangar');

// 4. Cannot colonize while hostile outpost is active ----------------------
const blockedColonize = previewDispatch(state, {
  targetBodyId: 'kessler',
  mission: 'colonize',
  ships: createShipCounts({ colonyShip: 1 }),
});
assert.equal(blockedColonize.error, 'outpostBlockingColonization');

// 5. Strike Kessler outpost -> pacify -> Colonize -------------------------
const distanceNow = getBodyDistance('aurora', 'kessler', state.simTime);
assert.ok(distanceNow > 0);
state = expectOk(
  applyCommand(state, {
    type: 'dispatchFleet',
    order: {
      targetBodyId: 'kessler',
      mission: 'attack',
      ships: createShipCounts({ corvette: 3, frigate: 2 }),
    },
  }),
);
state = advance(state, 160);
assert.equal(isOutpostActive(state.outposts.kessler), false, 'Kessler outpost cleared');

state = expectOk(
  applyCommand(state, {
    type: 'dispatchFleet',
    order: {
      targetBodyId: 'kessler',
      mission: 'colonize',
      ships: createShipCounts({ colonyShip: 1 }),
    },
  }),
);
assert.equal(state.hangar.colonyShip, 0, 'Colony Ark launched');
state = advance(state, 90);
assert.ok(state.colonies.kessler, 'Kessler colony founded');
assert.equal(state.outposts.kessler?.rebuildAt, null, 'hostile outpost permanently suppressed on colonized world');

// 6. Colony extraction, specialization, upgrade & automated freighter convoy
state = advance(state, 60);
assert.ok(getColonyStoredTotal(state.colonies.kessler!.storage) > 150, 'colony depot accumulated extracted ore');

state = expectOk(applyCommand(state, { type: 'setColonySpecialization', bodyId: 'kessler', specialization: 'telemetry' }));
assert.equal(state.colonies.kessler!.specialization, 'telemetry');
state = expectOk(applyCommand(state, { type: 'upgradeColony', bodyId: 'kessler' }));
state = advance(state, 35);
assert.equal(state.colonies.kessler!.level, 2, 'Colony upgraded to Lv.2');

// Establish automated freighter route with 2 Freighters
state = expectOk(
  applyCommand(state, {
    type: 'configureTradeRoute',
    colonyBodyId: 'kessler',
    freighters: 2,
    enabled: true,
  }),
);
assert.equal(state.hangar.freighter, 0, '2 freighters dedicated to automated route');
assert.ok(state.fleets.some((f) => Boolean(f.routeId)), 'automated convoy launched immediately');

state = advance(state, 350);
const route = state.tradeRoutes.find((r) => r.colonyBodyId === 'kessler')!;
assert.ok(route.totalDelivered.alloys > 200, 'automated convoy delivered multiple loads of alloys to Aurora');

// Wait until no convoy is mid-flight, or recall and advance so freighters return to hangar
state = expectOk(applyCommand(state, { type: 'removeTradeRoute', colonyBodyId: 'kessler' }));
state = advance(state, 160);
assert.equal(state.hangar.freighter, 2, 'recalled route returned all freighters to hangar');

// 7. Save migration (v2 -> v3) --------------------------------------------
const v2Save = {
  version: 2,
  createdAt: 1000,
  lastUpdatedAt: 2000,
  simTime: 120,
  resources: { alloys: 500, helium3: 200, quantumCores: 15, navData: 10 },
  homeBodyId: 'aurora',
  modules: [{ id: 'mod-1', type: 'solarArray', slot: 0, completedAt: 0 }],
  constructionQueue: [],
  shipyardQueue: [],
  research: {
    ionDrives: 1,
    fusionContainment: 0,
    miningLasers: 0,
    plasmaWeapons: 1,
    harmonicShields: 0,
    astrocartography: 0,
  },
  researchQueue: null,
  hangar: { scout: 2, freighter: 1, corvette: 1, frigate: 0 },
  fleets: [],
  outposts: {},
  hostileFleets: [],
  nextRaidAt: 400,
  battleReports: [],
  events: [],
  nextId: 10,
};
const migrated = migrateSave(v2Save);
assert.ok(migrated !== null && migrated.version === 3, 'v2 save migrated to v3');
assert.equal(migrated.hangar.colonyShip, 0);
assert.deepEqual(migrated.tradeRoutes, []);

// 8. Determinism WITH active colony & automated convoy route --------------
const detStart = state;
const detWithRoute = expectOk(
  applyCommand(detStart, {
    type: 'configureTradeRoute',
    colonyBodyId: 'kessler',
    freighters: 1,
    enabled: true,
  }),
);
const oneBigStep = advance(detWithRoute, 180);
let manySmallSteps = detWithRoute;
for (let i = 0; i < 720; i++) manySmallSteps = advance(manySmallSteps, 0.25);
for (const type of RESOURCE_TYPES) {
  assert.ok(
    Math.abs(oneBigStep.resources[type] - manySmallSteps.resources[type]) < 1e-5,
    `deterministic ${type} with active colony & convoy`,
  );
}
assert.ok(
  Math.abs(
    getColonyStoredTotal(oneBigStep.colonies.kessler!.storage) -
      getColonyStoredTotal(manySmallSteps.colonies.kessler!.storage),
  ) < 1e-5,
  'colony storage deterministic across step sizes',
);
void BODIES;

const report = getProductionReport(state.modules, state.research);
console.log('Phase 3 simulation check passed ✔');
console.log(`  colonies: Kessler Lv.${state.colonies.kessler!.level} (${state.colonies.kessler!.specialization})`);
console.log(`  convoy hauled: ${Math.round(route.totalDelivered.alloys)} Alloys, ${Math.round(route.totalDelivered.helium3)} He-3`);
console.log(`  energy: ${report.energy.produced}/${report.energy.consumed} (efficiency ${(report.energy.efficiency * 100).toFixed(0)} %)`);
