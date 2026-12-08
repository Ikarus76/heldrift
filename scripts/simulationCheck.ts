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
  BODY_IDS,
  REPORT_STALE_SECS,
  RESOURCE_TYPES,
  SHIPS,
  advance,
  applyCommand,
  computeLegCost,
  createInitialState,
  createShipCounts,
  getBodyDistance,
  getColonyStoredTotal,
  getFuelCost,
  getFuelMultiplier,
  getJumpGateFuel,
  getProductionReport,
  getSystemForBody,
  getDistanceToSun,
  isOutpostActive,
  isReportStale,
  listUnlockedSystems,
  migrateSave,
  previewDispatch,
  STAR_SYSTEMS,
  type CommandResult,
  type GameState,
  type StarSystemId,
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

// 7. Save migration (v2 -> v4) --------------------------------------------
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
assert.ok(migrated !== null && migrated.version === 4, 'v2 save migrated to v4');
assert.equal(migrated.hangar.colonyShip, 0);
assert.deepEqual(migrated.tradeRoutes, []);
assert.deepEqual(migrated.galaxy.unlockedSystems, ['helios-system'], 'migrated save unlocks home system');

// 7b. Save migration (v3 -> v4): colonies/routes/galaxy preserved ----------
const v3Save = {
  ...v2Save,
  version: 3,
  simTime: 300,
  tradeRoutes: [
    {
      id: 'route-1',
      colonyBodyId: 'kessler',
      freighters: 1,
      enabled: true,
      nextDispatchAt: 500,
      totalDelivered: { alloys: 120, helium3: 40, quantumCores: 2, navData: 5 },
    },
  ],
  colonies: {
    kessler: {
      bodyId: 'kessler',
      foundedAt: 240,
      level: 2,
      specialization: 'telemetry',
      storage: { alloys: 50, helium3: 10, quantumCores: 0, navData: 3 },
      upgradeJob: null,
    },
  },
  galaxy: { unlockedSystems: ['helios-system'] },
};
const migratedV3 = migrateSave(v3Save);
assert.ok(migratedV3 !== null && migratedV3.version === 4, 'v3 save migrated to v4');
assert.ok(migratedV3.colonies.kessler, 'v3 colonies survive migration');
assert.equal(migratedV3.tradeRoutes.length, 1, 'v3 trade routes survive migration');
assert.deepEqual(migratedV3.galaxy.unlockedSystems, ['helios-system']);

// 7c. Star-system data layer ----------------------------------------------
assert.equal(createInitialState(0).galaxy.unlockedSystems.length, 1, 'new games start with home system only');
assert.equal(STAR_SYSTEMS.length, 4, 'four star systems defined');
assert.equal(
  STAR_SYSTEMS.reduce((sum, system) => sum + system.bodyIds.length, 0),
  BODY_IDS.length,
  'every body is claimed by exactly one system',
);
for (const bodyId of BODY_IDS) {
  assert.ok(getSystemForBody(bodyId), `system lookup resolves for ${bodyId}`);
}
assert.equal(getSystemForBody('aurora').id, 'helios-system');
assert.equal(listUnlockedSystems(createInitialState(0)).length, 1);

// 7d. Jump-gate leg-cost economics (stage 2) ---------------------------------
const probeShips = createShipCounts({ scout: 2 });
const probeBurn = 2 * SHIPS.scout.fuelPerDistance;

// Same-system legs are billed exactly by the historical main formula.
const heliosFrom = 'aurora';
const heliosTo = 'tethys';
const heliosDistance = getBodyDistance(heliosFrom, heliosTo, state.simTime);
assert.equal(
  computeLegCost(probeShips, heliosFrom, heliosTo, state.simTime, state.research),
  getFuelCost(probeShips, heliosDistance, state.research),
  'same-system leg cost identical to the pre-stage-2 main formula',
);

// Cross-system legs: flat jump-gate toll + intra-system approach shares only.
// Their cost must decompose WITHOUT any dependence on the galactic separation
// (otherwise interstellar fuel bills would scale linearly with light-years).
const gateToll = getJumpGateFuel(probeShips, state.research);
const crossTargets = ['hephaest', 'calyx'] as const;
for (const target of crossTargets) {
  const distance = getBodyDistance(heliosFrom, target, state.simTime);
  assert.ok(distance > 1000, `${target} sits in a genuinely interstellar range (${Math.round(distance)} u)`);
  const cost = computeLegCost(probeShips, heliosFrom, target, state.simTime, state.research);
  const intra =
    getDistanceToSun(heliosFrom, state.simTime) + getDistanceToSun(target, state.simTime);
  const intraBill = Math.ceil(intra * probeBurn * 2 * getFuelMultiplier(state.research));
  assert.equal(
    cost,
    gateToll + intraBill,
    `cross-system cost = flat gate toll + intra-system approach shares (${target})`,
  );
  // Flat-rate guarantee: strictly cheaper than the naive linear distance bill.
  assert.ok(
    cost < Math.ceil(distance * probeBurn * 2),
    'cross-system cost does NOT scale linearly with interstellar distance',
  );
}

// 7e. System unlocking via `unlockSystem` (stage 2) ---------------------------
// Locked system: dispatch previews refuse the target...
const ignisPreviewBefore = previewDispatch(state, {
  targetBodyId: 'hephaest',
  mission: 'survey',
  ships: probeShips,
});
assert.equal(ignisPreviewBefore.error, 'systemLocked', 'dispatch into locked system rejected');
// ...and the unlock command enforces progression gates like every other command.
assert.equal(
  applyCommand(state, { type: 'unlockSystem', systemId: 'ghost-system' as StarSystemId }).ok,
  false,
  'unlocking an unknown system fails',
);
assert.equal(
  applyCommand(state, { type: 'unlockSystem', systemId: 'helios-system' }).ok,
  false,
  'unlocking the always-owned home system fails',
);
assert.ok(
  !applyCommand(state, { type: 'unlockSystem', systemId: 'krios-system' }).ok &&
    applyCommand(state, { type: 'unlockSystem', systemId: 'krios-system' }).ok === false &&
    (applyCommand(state, { type: 'unlockSystem', systemId: 'krios-system' }) as { error?: string }).error ===
      'systemTierLocked',
  'tier-3 system locked below Astrocartography Lv.3',
);

state = {
  ...state,
  resources: { ...state.resources, quantumCores: 999, navData: 999 },
};
const unlocked = expectOk(applyCommand(state, { type: 'unlockSystem', systemId: 'ignis-system' }));
assert.ok(unlocked.galaxy.unlockedSystems.includes('ignis-system'), 'Ignis unlocked');
assert.ok(
  unlocked.events.some((event) => event.type === 'systemUnlocked' && event.systemId === 'ignis-system'),
  'systemUnlocked event logged',
);
assert.equal(listUnlockedSystems(unlocked).length, 2, 'two systems reachable after unlock');
assert.equal(
  applyCommand(unlocked, { type: 'unlockSystem', systemId: 'ignis-system' }).ok,
  false,
  'double unlock rejected',
);
const ignisPreviewAfter = previewDispatch(unlocked, {
  targetBodyId: 'hephaest',
  mission: 'survey',
  ships: probeShips,
});
assert.notEqual(ignisPreviewAfter.error, 'systemLocked', 'dispatch allowed into unlocked system');

state = unlocked;

// 7f. Espionage probes & intel reports (Etappe 6) ---------------------------
// Probe orders are capped lower than warship batches (PROBE_MAX_ORDER = 20).
assert.equal(
  applyCommand(state, { type: 'buildShips', shipType: 'probe', count: 21 }).ok,
  false,
  'probe orders beyond PROBE_MAX_ORDER rejected',
);
state = expectOk(applyCommand(state, { type: 'buildShips', shipType: 'probe', count: 10 }));
state = advance(state, 80);
assert.equal(state.hangar.probe, 10, 'ten probes assembled');

// Spy dispatch validation: needs a probe in the composition.
assert.equal(
  previewDispatch(state, {
    targetBodyId: 'tethys',
    mission: 'spy',
    ships: createShipCounts({ scout: 1 }),
  }).error,
  'probeRequired',
  'spy without probes rejected',
);

// Predicted intel score is exposed by the preview and equals the run scorer.
const tethysSpyShips = createShipCounts({ probe: 3 });
const tethysSpyPreview = previewDispatch(state, { targetBodyId: 'tethys', mission: 'spy', ships: tethysSpyShips });
assert.ok(tethysSpyPreview.error === null, 'spy dispatch into guarded tethys is valid');
assert.ok(typeof tethysSpyPreview.intelScore === 'number', 'spy preview exposes intelScore');

state = expectOk(
  applyCommand(state, {
    type: 'dispatchFleet',
    order: { targetBodyId: 'tethys', mission: 'spy', ships: tethysSpyShips },
  }),
);
state = advance(state, 150);
assert.equal(state.fleets.length, 0, 'spy fleet completed its round trip intact');
assert.equal(state.hangar.probe, 10, 'probes are reusable — no loss mechanic fired');
const spyReport = state.reports.find((r) => r.mission === 'spy' && r.bodyId === 'tethys');
assert.ok(spyReport, 'spy report created with correct scoring band after return');
assert.equal(spyReport!.powerScore, tethysSpyPreview.intelScore, 'report score == promised preview score');
assert.ok(spyReport!.powerScore >= 0 && spyReport!.powerScore <= 33, 'weak probe swarm lands in the contact band');
assert.ok(spyReport!.payload.mission === 'spy' && spyReport!.payload.grade === 'contact');
assert.ok(spyReport!.payload.facts.length >= 3, 'contact report discloses the orbit-level facts');
assert.ok(state.events.some((e) => e.type === 'fleetSpyReport' && e.bodyId === 'tethys'));

// Surveys keep their FULL resource yield and additionally file a scan snippet.
const surveyShips = createShipCounts({ scout: 1 });
state = expectOk(
  applyCommand(state, {
    type: 'dispatchFleet',
    order: { targetBodyId: 'kessler', mission: 'survey', ships: surveyShips },
  }),
);
state = advance(state, 150);
assert.equal(state.fleets.length, 0, 'survey fleet returned');
const scanReport = state.reports.find((r) => r.mission === 'survey' && r.bodyId === 'kessler');
assert.ok(scanReport, 'survey filed a minimal scan report');
assert.ok(scanReport!.payload.facts.length > 0, 'survey scan creates dossier entries > 0');
assert.equal(scanReport!.powerScore, Math.round((100 * 1) / 6), 'scan score follows the MAX_SURVEY_POWER curve');

// Pre-Etape-6 v4 saves (no `reports` field) migrate to an empty dossier.
const legacyV4 = { ...JSON.parse(JSON.stringify(migrated)), reports: undefined };
const migratedLegacyV4 = migrateSave(legacyV4);
assert.ok(migratedLegacyV4 !== null, 'pre-reports v4 save still loads');
assert.deepEqual(migratedLegacyV4.reports, [], 'intel dossier defaults to [] (SAVE_VERSION stays 4)');
assert.deepEqual(migrated.reports, [], 'v2 migration yields an empty intel dossier');

// 7g. Report aging: the stale flag flips at REPORT_STALE_SECS (Etappe 6C) ----
assert.ok(!isReportStale(scanReport!, state.simTime), 'fresh scan report is not stale');
// Rewind the dossier clock so the threshold is crossed by REAL sim time, not
// hand-editing: age the entry to (threshold - 30s), then advance past it.
const aged: GameState = {
  ...state,
  reports: state.reports.map((r) => ({ ...r, createdAt: state.simTime - (REPORT_STALE_SECS - 30) })),
};
assert.ok(!isReportStale(aged.reports[0], aged.simTime), 'below-threshold age stays fresh');
const agedPast = advance(aged, 60);
assert.ok(agedPast.simTime === aged.simTime + 60);
assert.ok(
  agedPast.reports.every((r) => isReportStale(r, agedPast.simTime)),
  'stale flag flips after advancing past REPORT_STALE_SECS',
);
assert.ok(agedPast.reports.length === aged.reports.length, 'stale reports are marked, never purged');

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
// 9. Sandbox boost (stage 3.5): dt-only transform is outcome-equivalent -----
// Seeded with an active construction job & research job. Advancing a boosted
// state over WINDOW/multiplier must reproduce EXACTLY the un-boosted result
// over the full WINDOW (same stamps-based completions, same resources) —
// identical semantics to raising the playback timeScale.
const BOOST_WINDOW = 120;
let sandboxSeed: GameState = {
  ...createInitialState(0),
  resources: { alloys: 6000, helium3: 4000, quantumCores: 500, navData: 500 },
};
sandboxSeed = expectOk(applyCommand(sandboxSeed, { type: 'buildModule', moduleType: 'quantumLab' }));
sandboxSeed = expectOk(applyCommand(sandboxSeed, { type: 'startResearch', techId: 'ionDrives' }));

const countLab = (s: GameState) => s.modules.filter((m) => m.type === 'quantumLab').length;
const sandboxBaseline = advance({ ...sandboxSeed }, BOOST_WINDOW);
assert.ok(countLab(sandboxBaseline) === 1, 'baseline sandbox-seed lab completed at 1x');
assert.ok(
  sandboxBaseline.simTime === BOOST_WINDOW,
  'baseline advanced exactly BOOST_WINDOW sim seconds',
);

for (const multiplier of [1, 2, 10] as const) {
  const boostedOnce = advance(
    { ...sandboxSeed, sandbox: { multiplier } },
    BOOST_WINDOW / multiplier,
  );
  // Chunked ticks must agree with the single big step (real client ticks at 250 ms).
  let boostedChunked: GameState = { ...sandboxSeed, sandbox: { multiplier } };
  const chunks = 12;
  for (let i = 0; i < chunks; i++) {
    boostedChunked = advance(boostedChunked, BOOST_WINDOW / (multiplier * chunks));
  }
  for (const boosted of [boostedOnce, boostedChunked]) {
    const label = `sandbox ${multiplier}x`;
    assert.equal(boosted.simTime, sandboxBaseline.simTime, `${label}: same simTime reached`);
    assert.equal(
      countLab(boosted),
      countLab(sandboxBaseline),
      `${label}: construction completes identically`,
    );
    assert.deepEqual(
      boosted.research,
      sandboxBaseline.research,
      `${label}: research progresses identically`,
    );
    assert.deepEqual(boosted.hangar, sandboxBaseline.hangar, `${label}: shipyard completes identically`);
    assert.deepEqual(
      boosted.constructionQueue.length,
      sandboxBaseline.constructionQueue.length,
      `${label}: queue drained identically`,
    );
    for (const type of RESOURCE_TYPES) {
      assert.ok(
        Math.abs(boosted.resources[type] - sandboxBaseline.resources[type]) <
          1e-6 * Math.max(1, Math.abs(sandboxBaseline.resources[type])),
        `${label}: ${type} accrued identically (boosted=${boosted.resources[type]}, baseline=${sandboxBaseline.resources[type]})`,
      );
    }
  }
}

// Default OFF: absent sandbox behaves byte-for-byte like the legacy advance().
const legacy = advance({ ...sandboxSeed }, 60);
const defaulted = advance({ ...sandboxSeed, sandbox: undefined }, 60);
assert.deepEqual(defaulted, { ...legacy, sandbox: undefined }, 'absent sandbox == OFF at 1x');

void BODIES;

const report = getProductionReport(state.modules, state.research);
console.log('Phase 3 simulation check passed ✔');
console.log(`  colonies: Kessler Lv.${state.colonies.kessler!.level} (${state.colonies.kessler!.specialization})`);
console.log(`  convoy hauled: ${Math.round(route.totalDelivered.alloys)} Alloys, ${Math.round(route.totalDelivered.helium3)} He-3`);
console.log(`  energy: ${report.energy.produced}/${report.energy.consumed} (efficiency ${(report.energy.efficiency * 100).toFixed(0)} %)`);
