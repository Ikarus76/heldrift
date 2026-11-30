import type { ComponentType } from 'react';
import type { ModuleType } from '../../../simulation/index.ts';
import { AlloyRefineryMesh, HeliumExtractorMesh, QuantumLabMesh, SolarArrayMesh } from './ProductionModules.tsx';
import { NavArrayMesh, ShieldGeneratorMesh, ShipyardMesh } from './UtilityModules.tsx';

/** Low-poly mesh component per module type. */
export const MODULE_MESHES: Record<ModuleType, ComponentType> = {
  solarArray: SolarArrayMesh,
  alloyRefinery: AlloyRefineryMesh,
  heliumExtractor: HeliumExtractorMesh,
  quantumLab: QuantumLabMesh,
  navArray: NavArrayMesh,
  shipyard: ShipyardMesh,
  shieldGenerator: ShieldGeneratorMesh,
};
