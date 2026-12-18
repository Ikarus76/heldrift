import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Object3D } from 'three';

/*
 * Tripo image-to-3D asteroid GLBs (helios-asteroid-{1..3}.glb).
 *
 * LOADER PATTERN: identical to shipAssets.ts — imperative GLTFLoader +
 * three's canonical MeshoptDecoder, one cached promise per URL. Deliberately
 * NOT drei's useGLTF: its suspense-based loader produced an unhandled promise
 * rejection that unmounted the whole R3F tree (blank screen).
 *
 * CLONE STRATEGY (performance-critical — asteroid belts render 900 instances):
 *   - Each GLB is parsed exactly once per URL; the decoded scene is cached
 *     forever (module-level Map). Geometry buffers and textures are shared.
 *   - Per asteroid instance we hand out `scene.clone(true)`. three's Object3D
 *     clone SHARES geometry, materials and textures (only transforms/names
 *     are copied), so a clone costs a handful of small objects, not a GPU
 *     upload. Do NOT use SkeletonUtils/deep-material clones here.
 *   - While a GLB loads (or if it fails) AsteroidBelt falls back to the existing
 *     primitive geometry, so belts never disappear.
 */

interface AsteroidAsset {
  url: string;
}

const ASTEROID_MODELS = [
  '/models/helios-asteroid-1.glb',
  '/models/helios-asteroid-2.glb',
  '/models/helios-asteroid-3.glb',
];

export const ASTEROID_ASSETS: AsteroidAsset[] = ASTEROID_MODELS.map((url) => ({ url }));

/* One cached decoded scene per URL — shared by every asteroid instance. */
const sceneCache = new Map<string, Object3D>();
const promiseCache = new Map<string, Promise<Object3D>>();

function loadAsteroidScene(url: string): Promise<Object3D> {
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
          // Drop the failed promise so a later belt can retry the URL.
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
export async function loadAsteroidInstance(url: string): Promise<Object3D | null> {
  try {
    const scene = await loadAsteroidScene(url);
    return scene.clone(true);
  } catch (err) {
    console.error(`[${url}] load failed, falling back to primitive asteroid:`, err);
    return null;
  }
}