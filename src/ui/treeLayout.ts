/**
 * Display metadata for the research tree (stage 3B). PURE UI: this file owns
 * nothing about game rules — prerequisite chains are read live from TECHS in
 * simulation/data/techs.ts (prerequisiteTech / requiredModule); the mappings
 * below only decide WHERE a card is rendered and WHAT hints the UI derives.
 */

import { TECHS, TECH_IDS, type ModuleType, type TechId } from '../simulation/index.ts';
import type { TranslationKey } from '../i18n/index.ts';

export interface TechLayer {
  id: 'core' | 'expansion' | 'frontier';
  labelKey: TranslationKey;
  techIds: readonly TechId[];
}

/**
 * Three-tier layering of the six technologies, top to bottom progression.
 * Connection lines between layers are painted by ResearchPanel; the actual
 * dependency edges come from TECHS[*].prerequisiteTech.
 */
export const TECH_LAYERS: readonly TechLayer[] = [
  {
    id: 'core',
    labelKey: 'research.layer.core',
    techIds: ['ionDrives', 'fusionContainment', 'miningLasers'],
  },
  {
    id: 'expansion',
    labelKey: 'research.layer.expansion',
    techIds: ['plasmaWeapons', 'harmonicShields'],
  },
  {
    id: 'frontier',
    labelKey: 'research.layer.frontier',
    techIds: ['astrocartography'],
  },
];

/** The layer a tech card belongs to (falls back to the last layer for safety). */
export function getTechLayer(techId: TechId): TechLayer {
  return TECH_LAYERS.find((layer) => layer.techIds.includes(techId)) ?? TECH_LAYERS[TECH_LAYERS.length - 1];
}

/**
 * Inverse of TECHS[*].requiredModule: which technologies does building a given
 * station module unlock the research gate for? Derived once from techs.ts so
 * the data layer stays the single source of truth.
 */
export const techsByRequiredModule: Readonly<Partial<Record<ModuleType, readonly TechId[]>>> = (() => {
  const map: Partial<Record<ModuleType, TechId[]>> = {};
  for (const id of TECH_IDS) {
    const requiredModule = TECHS[id].requiredModule;
    if (requiredModule) (map[requiredModule] ??= []).push(id);
  }
  return map;
})();

/** Technologies whose research gate a module unlocks (never empty-safe false). */
export function techsUnlockedByModule(moduleType: ModuleType): readonly TechId[] {
  return techsByRequiredModule[moduleType] ?? [];
}
