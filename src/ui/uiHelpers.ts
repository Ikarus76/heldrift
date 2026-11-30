import { MODULES, RESOURCE_TYPES, type CommandError, type ModuleType } from '../simulation/index.ts';
import { t } from '../i18n/index.ts';
import { errorMessage, resourceName } from '../i18n/names.ts';
import { useUiStore } from '../store/uiStore.ts';
import { formatRatePerMinute } from '../utils/format.ts';

export function notifyCommandError(error: CommandError): void {
  useUiStore.getState().pushToast('error', errorMessage(error));
}

/** Short effect lines for a module card, e.g. "+150 Alloys/min", "−10 Energy". */
export function describeModuleEffects(type: ModuleType): string[] {
  const definition = MODULES[type];
  const lines: string[] = [];
  for (const resource of RESOURCE_TYPES) {
    const rate = definition.production[resource];
    if (rate) lines.push(t('effect.production', { value: formatRatePerMinute(rate), resource: resourceName(resource) }));
  }
  if (definition.energy !== 0) {
    const value = definition.energy > 0 ? `+${definition.energy}` : `−${-definition.energy}`;
    lines.push(t('effect.energy', { value }));
  }
  if (definition.shieldStrength > 0) lines.push(t('effect.shield', { value: definition.shieldStrength }));
  if (type === 'shipyard') lines.push(t('effect.unlocksShips'));
  return lines;
}
