import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Object3D } from 'three';
import type { ShipType } from '../../simulation/index.ts';

/*
 * Tripo image-to-3D GLB ship models (probe / freighter / corvette).
 *
 * Loader pattern: identical to StationCore.tsx — imperative GLTFLoader +
 * three's canonical MeshoptDecoder, one cached promise per URL. Deliberately
 * NOT drei's useGLTF: its suspense-based loader produced an unhandled promise
 * rejection that unmounted the whole R3F tree (blank screen).
 *
 * CLONE STRATEGY (performance-critical — fleets render up to 5 ships per
 * fleet marker, many markers per system view):
 *   - Each GLB is parsed exactly once per URL; the decoded scene is cached
 *     forever (module-level Map). Geometry buffers and textures are shared.
 *   - Per ship instance we hand out `scene.clone(true)`. three's Object3D
 *     clone SHARES geometry, materials and textures (only transforms/names
 *     are copied), so a clone costs a handful of small objects, not a GPU
 *     upload. Do NOT use SkeletonUtils/deep-material clones here.
 *   - While a GLB loads (or if it fails) ShipModel falls back to the existing
 *     primitive geometry, so fleets never disappear.
 *
 * SCALE: the station stands ~1.60 world units tall (GLB_TOWER_HEIGHT). Ships
 * are authored at max bbox dimension 1.0 model unit and scaled to 0.25–0.5
 * world units — clearly subordinate to the station but readable at system
 * overview zoom (FleetMarker itself scales 0.35–2.5 with camera distance):
 *   probe     0.30 (slender unmanned telemetry bus — smallest)
 *   corvette  0.40 (compact warship)
 *   freighter 0.50 (bulk hauler — largest hull in the set)
 *
 * ORIENTATION: measured bboxes (scripts/probe-ship-glb.mjs style analysis,
 * pivot bottom-center, min.y = 0):
 *   helios-probe     1.0001 x 0.7723 x 0.9965 — hull axis Z (X spread is the
 *                    solar panels), vertex density tapers toward +Z → nose +Z
 *   helios-freighter 0.3230 x 0.2541 x 1.0000 — hull axis Z, taper toward
 *                    +Z → nose +Z
 *   helios-corvette  1.0000 x 0.3713 x 0.6426 — hull axis X, vertex density
 *                    tapers strongly toward +X → nose +X; rotated -90° about
 *                    Y so the nose points +Z (matches the Object3D.lookAt
 *                    convention the primitive models and FleetMarker use)
 * Y offset re-centres the bottom-center pivot on the formation origin.
 */

export interface ShipAsset {
  url: string;
  /** Uniform scale: longest bbox dimension → world units. */
  scale: number;
  /** Y offset applied after scaling (re-centres the bottom-center pivot). */
  offsetY: number;
  /** Extra Y rotation (radians) mapping the model's nose axis onto +Z. */
  yaw: number;
}

/** Ship-model length targets in world units (station tower = 1.60). */
const SHIP_LENGTHS: Record<'probe' | 'freighter' | 'corvette', number> = {
  probe: 0.3,
  corvette: 0.4,
  freighter: 0.5,
};

/* Measured bbox longest-dimension (model units) per GLB — see block comment. */
const GLB_LONGEST_DIM: Record<'probe' | 'freighter' | 'corvette', number> = {
  probe: 1.0001,
  corvette: 1.0,
  freighter: 1.0,
};

/* Measured bbox height (model units) — pivot is bottom-center, min.y = 0. */
const GLB_HEIGHT: Record<'probe' | 'freighter' | 'corvette', number> = {
  probe: 0.7723,
  corvette: 0.3713,
  freighter: 0.2541,
};

function makeAsset(
  url: string,
  type: 'probe' | 'freighter' | 'corvette',
  yaw: number,
): ShipAsset {
  const scale = SHIP_LENGTHS[type] / GLB_LONGEST_DIM[type];
  return { url, scale, yaw, offsetY: -(GLB_HEIGHT[type] / 2) * scale };
}

/** ShipType → GLB asset descriptor. Types outside the map keep primitives. */
export const SHIP_ASSETS: Partial<Record<ShipType, ShipAsset>> = {
  probe: makeAsset('/models/helios-probe.glb', 'probe', 0),
  freighter: makeAsset('/models/helios-freighter.glb', 'freighter', 0),
  corvette: makeAsset('/models/helios-corvette.glb', 'corvette', -Math.PI / 2),
};

/* One cached decoded scene per URL — shared by every fleet instance. */
const sceneCache = new Map<string, Object3D>();
const promiseCache = new Map<string, Promise<Object3D>>();

function loadShipScene(url: string): Promise<Object3D> {
  const cached = sceneCache.get(url);
  if (cached) return Promise.resolve(cached);
  let promise = promiseCache.get(url);
  if (!promise) {
    promise = new Promise<Object3D>((resolve, reject) => {
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      loader.load(
        url,
        (gltf) => {
          sceneCache.set(url, gltf.scene);
          resolve(gltf.scene);
        },
        undefined,
        (err) => {
          // Drop the failed promise so a later fleet can retry the URL.
          promiseCache.delete(url);
          reject(err instanceof Error ? err : new Error(String(err)));
        },
      );
    });
    promiseCache.set(url, promise);
  }
  return promise;
}

/** Resolves to a fresh clone (shared geometry/materials) or null on failure. */
export async function loadShipInstance(url: string): Promise<Object3D | null> {
  try {
    const scene = await loadShipScene(url);
    return scene.clone(true);
  } catch (err) {
    console.error(`[${url}] load failed, falling back to primitive ship:`, err);
    return null;
  }
}
