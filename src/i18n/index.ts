import { en, type TranslationKey, type TranslationTable } from './en.ts';

export type { TranslationKey } from './en.ts';

const locales: Record<string, TranslationTable> = { en };
let activeLocale: TranslationTable = en;

export function setLocale(locale: string): void {
  activeLocale = locales[locale] ?? en;
}

/** Translate a key and replace `{placeholder}` tokens with the given params. */
export function t(key: TranslationKey, params?: Record<string, string | number>): string {
  const template = activeLocale[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
}
