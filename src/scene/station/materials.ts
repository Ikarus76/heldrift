import { DoubleSide, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { GLOW } from '../colors.ts';

/**
 * Shared low-poly materials for ships, outpost/colony rings and misc glow
 * primitives (created once). NOTE (stage 5): the station hull itself moved to
 * the procedural PBR library (src/scene/materials/pbrLibrary.ts); the entries
 * below remain canonical for everything that still consumes them.
 */
export const MATERIALS = {
  hull: new MeshStandardMaterial({ color: '#a9b6c6', metalness: 0.55, roughness: 0.45, flatShading: true }),
  hullDouble: new MeshStandardMaterial({
    color: '#b8c4d2',
    metalness: 0.5,
    roughness: 0.4,
    flatShading: true,
    side: DoubleSide,
  }),
  hullDark: new MeshStandardMaterial({ color: '#4a5566', metalness: 0.6, roughness: 0.5, flatShading: true }),
  hullAccent: new MeshStandardMaterial({ color: '#d98c3a', metalness: 0.4, roughness: 0.5, flatShading: true }),
  solarPanel: new MeshStandardMaterial({
    color: '#1c3f7a',
    emissive: '#0a3a70',
    emissiveIntensity: 0.6,
    metalness: 0.7,
    roughness: 0.25,
    flatShading: true,
    side: DoubleSide,
  }),
  tank: new MeshStandardMaterial({ color: '#4fa8a0', metalness: 0.5, roughness: 0.35, flatShading: true }),
  glowCyan: new MeshBasicMaterial({ color: GLOW.cyan, toneMapped: false }),
  glowAmber: new MeshBasicMaterial({ color: GLOW.amber, toneMapped: false }),
  glowViolet: new MeshBasicMaterial({ color: GLOW.violet, toneMapped: false }),
  glowGreen: new MeshBasicMaterial({ color: GLOW.green, toneMapped: false }),
  glowRed: new MeshBasicMaterial({ color: GLOW.red, toneMapped: false }),
} as const;
