import type {
  BattleOutcome,
  BodyId,
  ColonySpecialization,
  CommandError,
  MissionType,
  ModuleType,
  ResourceType,
  ShipType,
  StarSystemId,
  TechId,
} from '../simulation/index.ts';
import { t } from './index.ts';

/** Typed helpers for dynamic keys: the compiler verifies every id has a translation. */
export const bodyName = (id: BodyId): string => t(`body.${id}.name` as const);
export const bodyClass = (id: BodyId): string => t(`body.${id}.class` as const);
export const bodyDescription = (id: BodyId): string => t(`body.${id}.description` as const);

export const systemName = (id: StarSystemId): string => t(`system.${id}.name` as const);

export const moduleName = (type: ModuleType): string => t(`module.${type}.name` as const);
export const moduleDescription = (type: ModuleType): string => t(`module.${type}.description` as const);
export const moduleUnlockHint = (type: ModuleType): string => t(`module.${type}.unlockHint` as const);

export const shipName = (type: ShipType): string => t(`ship.${type}.name` as const);
export const shipDescription = (type: ShipType): string => t(`ship.${type}.description` as const);

export const techName = (id: TechId): string => t(`tech.${id}.name` as const);
export const techDescription = (id: TechId): string => t(`tech.${id}.description` as const);
export const techEffect = (id: TechId): string => t(`tech.${id}.effect` as const);

export const specName = (spec: ColonySpecialization): string => t(`spec.${spec}.name` as const);
export const specHint = (spec: ColonySpecialization): string => t(`spec.${spec}.hint` as const);

export const missionName = (type: MissionType): string => t(`mission.${type}.name` as const);
export const missionDescription = (type: MissionType): string => t(`mission.${type}.description` as const);

export const outcomeName = (outcome: BattleOutcome): string => t(`battle.outcome.${outcome}` as const);

export const resourceName = (type: ResourceType): string => t(`resource.${type}` as const);
export const errorMessage = (error: CommandError): string => t(`error.${error}` as const);
