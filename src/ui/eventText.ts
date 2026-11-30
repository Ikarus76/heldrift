import { RESOURCE_TYPES, type GameEvent, type ResourceAmounts } from '../simulation/index.ts';
import { t } from '../i18n/index.ts';
import { bodyName, missionName, moduleName, resourceName, shipName } from '../i18n/names.ts';
import { formatAmount } from '../utils/format.ts';

export function formatResourceList(amounts: Partial<ResourceAmounts>): string {
  return RESOURCE_TYPES.filter((type) => (amounts[type] ?? 0) >= 1)
    .map((type) => `${formatAmount(amounts[type] ?? 0)} ${resourceName(type)}`)
    .join(', ');
}

/** Human-readable text for a simulation event. */
export function formatEvent(event: GameEvent): string {
  switch (event.type) {
    case 'moduleCompleted':
      return t('event.moduleCompleted', { module: moduleName(event.moduleType) });
    case 'shipCompleted':
      return t('event.shipCompleted', { count: event.count, ship: shipName(event.shipType) });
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
  }
}

export function eventTone(event: GameEvent): 'info' | 'success' {
  return event.type === 'moduleCompleted' || event.type === 'fleetReturned' || event.type === 'shipCompleted'
    ? 'success'
    : 'info';
}
