import { STATION_RING_RADIUS } from './stationLayout.ts';

/*
 * Visual-tuning constants derived from the helios-station.glb bounding box
 * (measured with scripts/probe-glb.mjs — GLB vertex analysis, decoded via
 * MeshoptDecoder). This file exists so commit B could share the GLB metrics
 * between StationCore, the docked modules and the shield bubble WITHOUT
 * touching stationLayout.ts, whose SLOT_TRANSFORMS/getStationWorldPosition
 * semantics are frozen.
 *
 * GLB (model units, pivot bottom-center):
 *   bbox size 1.0 x 0.7796 x 0.6042
 *   ring: circular band, outer radius 0.3021 (up to 0.328 at the boom roots),
 *         vertical band y 0.32–0.40, centre 0.36
 *   booms: two arms reaching r = 0.5 along ±X at ring height
 *   tower: max radius 0.1179 above the ring, total height 0.7796
 */

/** Ring outer radius of the GLB in model units. */
export const GLB_RING_RADIUS = 0.3021;
/** Widest ring/boom-root radius in the ring band (worst-case wall). */
export const GLB_RING_OUTER_MAX = 0.328;
/** Vertical centre of the GLB ring band in model units. */
export const GLB_RING_PLANE_Y = 0.36;

/** Uniform GLB scale: lands the ring exactly on the slot radius 0.62. */
export const GLB_SCALE = STATION_RING_RADIUS / GLB_RING_RADIUS; // ≈ 2.0523
/** Y offset so the ring plane sits at y = 0, where the radial slots live. */
export const GLB_OFFSET_Y = -GLB_RING_PLANE_Y * GLB_SCALE; // ≈ -0.739

/** Tower height in world units after GLB_SCALE (0.7796 * scale). */
export const GLB_TOWER_HEIGHT = 0.7796 * GLB_SCALE; // ≈ 1.60
/** Tower radius in world units after GLB_SCALE (0.1179 * scale). */
export const GLB_TOWER_RADIUS = 0.1179 * GLB_SCALE; // ≈ 0.242

/*
 * Module proportions (commit B): modules were authored against the old
 * primitive core (height 0.9, drum diameter ~0.52). The GLB tower is
 * 1.60 tall with a 0.48-wide drum. Largest module cross-section is the
 * solar array at ~0.54 wide → factor 0.8 keeps every module body narrower
 * than the GLB tower drum (0.54 * 0.8 ≈ 0.43 < 0.48) and its reach
 * (0.83 * 0.8 ≈ 0.66) well under the tower height. One shared factor so all
 * module types stay mutually proportioned; pbrLibrary materials unchanged.
 */
export const MODULE_SCALE_FACTOR = 0.8;

/*
 * Wall offset (commit B): the GLB ring lip bulges to r = 0.328 model units at
 * the boom roots while the slots sit at the nominal ring radius 0.3021 — an
 * overlap of 0.0259 model units ≈ 0.053 world units. Docked modules shift
 * this far outward along their slot direction so nothing clips the ring lip.
 */
export const MODULE_WALL_OFFSET = (GLB_RING_OUTER_MAX - GLB_RING_RADIUS) * GLB_SCALE; // ≈ 0.053

/*
 * Shield envelope (commit B): distance from the station origin to the
 * farthest station geometry — module tips at radius
 * 0.62 + 0.053 + 0.83 * 0.8 ≈ 1.34 horizontally, tower top at 0.86 /
 * skirt bottom at 0.74 vertically. SHIELD_RADIUS (1.6, stationLayout.ts)
 * still envelops all of it, so the bubble keeps its frozen constant and is
 * verified (not shrunk) against the enlarged GLB station here.
 */
export const STATION_ENVELOPE_RADIUS = Math.max(
  GLB_TOWER_HEIGHT - GLB_RING_PLANE_Y * GLB_SCALE, // tower top above origin
  GLB_RING_PLANE_Y * GLB_SCALE, // skirt bottom below origin
  STATION_RING_RADIUS + MODULE_WALL_OFFSET + 0.83 * MODULE_SCALE_FACTOR,
);
