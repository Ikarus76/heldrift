import { useEffect, useMemo, useRef, useState } from 'react';
import { Color, type Mesh, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLB_OFFSET_Y, GLB_SCALE } from './stationVisual.ts';

/*
 * GLB station core (Tripo image-to-3D from the Higgsfield reference).
 *
 * Measured GLB metrics (Box3 at load; probe: scripts/probe-glb.mjs):
 *   bbox size 1.0 x 0.7796 x 0.6042, pivot bottom-center (min.y = 0)
 *   140,923 verts / 261,928 tris — below the 300k-tri budget, so NO
 *   decimation/matze pass is needed for MVP.
 *   Silhouette: circular docking ring of radius ~0.3021 in the plane
 *   y ≈ 0.32–0.40 (band centre ~0.36), two narrow docking booms reaching
 *   radius 0.5 along ±X at ring height, central tower 0..0.78.
 *
 * Chosen GLB transform (stationLayout.ts is untouched — the GLB is adapted
 * to the slot system, never the reverse):
 *   scale  = STATION_RING_RADIUS / GLB_RING_RADIUS ≈ 2.0523 (uniform), so the
 *            GLB ring lands exactly on the old slot radius 0.62.
 *   offset = [0, -GLB_RING_PLANE_Y * scale, 0] ≈ [0, -0.739, 0], so the ring
 *            plane sits at y = 0 — exactly where the radial SLOT_TRANSFORMS
 *            (and the old torus ring) lived. Rotation: none — the GLB ring is
 *            already a circle in the XZ plane.
 *   Consequence (documented): the ±X booms reach radius 0.5 * scale ≈ 1.03
 *   and pass through the 0°/180° slot volumes — modules docked there read as
 *   mounted on the boom arms, which reads intentional rather than broken.
 *   Tower after transform: 1.60 total (0.74 below / 0.86 above the ring
 *   plane) — SHIELD_RADIUS 1.6 still envelops the whole station.
 */

const GLB_URL = '/models/helios-station.glb';

/**
 * Direct GLTFLoader + three's canonical MeshoptDecoder — deliberately NOT
 * drei's useGLTF: its suspense-based loader produced an unhandled promise
 * rejection that unmounted the whole R3F tree (blank screen), while this
 * exact stack is proven to decode the asset (see /glb-test.html smoke test).
 * We load imperatively, keep the last good model in state and render nothing
 * until it arrives (HUD stays alive throughout).
 */
let cachedScene: Object3D | null = null;
let cachedPromise: Promise<Object3D> | null = null;

function loadStationScene(): Promise<Object3D> {
  if (cachedScene) return Promise.resolve(cachedScene);
  cachedPromise ??= new Promise<Object3D>((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(
      GLB_URL,
      (gltf) => {
        cachedScene = gltf.scene;
        resolve(gltf.scene);
      },
      undefined,
      (err) => reject(err instanceof Error ? err : new Error(String(err))),
    );
  });
  return cachedPromise;
}

/** Once-per-model material/geometry pass over the GLB. */
function tuneGltf(root: Object3D) {
  let tris = 0;
  root.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const index = mesh.geometry.index;
    const position = mesh.geometry.attributes.position;
    tris += (index ? index.count : position ? position.count : 0) / 3;

    // The GLB ships one PBR material with no emissive channel, so the cyan
    // windows render flat. Feed the base-colour map back in as a soft cool
    // emissive — bright texels (windows, markings) start to glow and feed
    // bloom. GLB textures themselves stay untouched.
    const material = mesh.material as {
      emissive?: Color;
      emissiveIntensity?: number;
      emissiveMap?: unknown;
      map?: unknown;
    } | undefined;
    if (material?.emissive && !material.emissiveMap && material.map) {
      material.emissiveMap = material.map;
      material.emissive.set(0x9fe8ff);
      material.emissiveIntensity = 0.45;
    }
  });
  // Polycount report: watch the 300k-tri budget.
  console.info(
    `[helios-station.glb] tris=${Math.round(tris)} scale=${GLB_SCALE.toFixed(4)} ` +
      `offsetY=${GLB_OFFSET_Y.toFixed(4)} (budget 300k — OK, no decimation)`,
  );
}

/** GLB core of the station, normalised into the stationLayout slot system. */
export function StationCore() {
  const [model, setModel] = useState<Object3D | null>(() => cachedScene);
  const failedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadStationScene()
      .then((scene) => {
        if (!cancelled) setModel(scene);
      })
      .catch((err) => {
        // Never let an asset failure take down the game — log and continue
        // without the GLB core (station is invisible, HUD still works).
        failedRef.current = true;
        console.error('[helios-station.glb] load failed, rendering without GLB core:', err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Clone once per mount so material tweaks never leak into other users.
  const instance = useMemo(() => (model ? model.clone(true) : null), [model]);

  useEffect(() => {
    if (instance) tuneGltf(instance);
  }, [instance]);

  return (
    <group position={[0, GLB_OFFSET_Y, 0]} scale={GLB_SCALE}>
      {instance && <primitive object={instance} />}
    </group>
  );
}
