import type { BodyId, ResourceType } from './simulation/index.ts';

/** Shared colour palette used by both the 3D scene and the HUD. */
export const BODY_ACCENTS: Record<BodyId, string> = {
  cinder: '#ff8a4c',
  aurora: '#3ee8ff',
  kessler: '#c9b28f',
  tethys: '#ffb547',
  nyx: '#9fd8ff',
  hephaest: '#ff5a2e',
  typhon: '#a8927e',
  phlegethon: '#ff8f6b',
  boreas: '#7fb8ff',
  nivalis: '#c7ecff',
  calyx: '#6fe3a5',
  vesper: '#c78bff',
};

export const RESOURCE_COLORS: Record<ResourceType | 'energy', string> = {
  alloys: '#c9d6e6',
  helium3: '#5df2d6',
  quantumCores: '#c47bff',
  navData: '#3ee8ff',
  energy: '#ffb547',
};
