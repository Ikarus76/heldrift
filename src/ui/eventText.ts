import { RESOURCE_TYPES, SHIP_TYPES, type GameEvent, type ResourceAmounts, type ShipCounts } from '../simulation/index.ts';
import { t } from '../i18n/index.ts';
import { bodyName, missionName, moduleName, outcomeName, resourceName, shipName, systemName, techName } from '../i18n/names.ts';
import { formatAmount } from '../utils/format.ts';

export function formatResourceList(amounts: Partial<ResourceAmounts>): string {
  return RESOURCE_TYPES.filter((type) => (amounts[type] ?? 0) >= 1)
    .map((type) => `${formatAmount(amounts[type] ?? 0)} ${resourceName(type)}`)
    .join(', ');
}

export function formatShipList(ships: ShipCounts): string {
  return SHIP_TYPES.filter((type) => ships[type] > 0)
    .map((type) => `${ships[type]}× ${shipName(type)}`)
    .join(' · ');
}

/** Human-readable text for a simulation event. */
export function formatEvent(event: GameEvent): string {
  switch (event.type) {
    case 'moduleCompleted':
      return t('event.moduleCompleted', { module: moduleName(event.moduleType) });
    case 'shipCompleted':
      return t('event.shipCompleted', { count: event.count, ship: shipName(event.shipType) });
    case 'researchCompleted':
      return t('event.researchCompleted', { tech: techName(event.techId), level: event.level });
    case 'fleetDispatched':
      return t('event.fleetDispatched', { mission: missionName(event.mission), body: bodyName(event.bodyId) });
    case 'fleetArrived':
      return t('event.fleetArrived', { body: bodyName(event.bodyId) });
    case 'fleetReturned': {
      const cargo = formatResourceList(event.resources);
      return cargo
        ? t('event.fleetReturnedCargo', { body: bodyName(event.bodyId), cargo })
        : t('event.fleetReturned', { body: bodyName(event.bodyId) });
    }
    case 'colonyFounded':
      return t('event.colonyFounded', { body: bodyName(event.bodyId) });
    case 'colonyUpgraded':
      return t('event.colonyUpgraded', { body: bodyName(event.bodyId), level: event.level });
    case 'convoyDelivered':
      return t('event.convoyDelivered', {
        body: bodyName(event.bodyId),
        cargo: formatResourceList(event.resources),
      });
    case 'raidIncoming':
      return t('event.raidIncoming', { body: bodyName(event.originBodyId) });
    case 'battleResolved':
      return t('event.battleResolved', {
        kind: event.kind === 'assault' ? missionName('attack') : t('dock.station'),
        body: bodyName(event.bodyId),
        outcome: outcomeName(event.outcome),
      });
    case 'outpostRegrouped':
      return t('event.outpostRegrouped', { body: bodyName(event.bodyId) });
    case 'fleetSpyReport': {
      // Informative, non-spoiler snippet: the full facts live in the INTEL panel.
      return t('event.fleetSpyReport', {
        body: bodyName(event.bodyId),
        grade: t(`intel.grade.${event.grade}` as const),
        score: event.powerScore,
      });
    }
    case 'systemUnlocked':
      return t('event.systemUnlocked', { system: systemName(event.systemId) });
  }
}

export function eventTone(event: GameEvent): 'info' | 'success' | 'error' {
  if (event.type === 'raidIncoming') return 'error';
  if (event.type === 'fleetSpyReport') return 'info';
  if (event.type === 'battleResolved') {
    return event.outcome === 'victory' ? 'success' : event.outcome === 'defeat' ? 'error' : 'info';
  }
  return event.type === 'moduleCompleted' ||
    event.type === 'fleetReturned' ||
    event.type === 'shipCompleted' ||
    event.type === 'researchCompleted' ||
    event.type === 'colonyFounded' ||
    event.type === 'colonyUpgraded' ||
    event.type === 'convoyDelivered' ||
    event.type === 'systemUnlocked'
    ? 'success'
    : 'info';
}
