import { TRANSLATIONS } from '../data/translations';
import type { InterfaceLanguage, LabelLanguage } from '../types/medication';

export interface TranslationResult {
  text: string;
  isFallback: boolean;
}

export function translate(
  key: string,
  lang: LabelLanguage | InterfaceLanguage,
  params?: Record<string, string | number>,
): TranslationResult {
  const entry = TRANSLATIONS[key];
  if (!entry) {
    return { text: key, isFallback: true };
  }

  const raw = entry[lang];
  const isFallback = !raw;
  let text = raw || entry.en;

  if (params) {
    for (const [paramKey, paramValue] of Object.entries(params)) {
      text = text.replaceAll(`{${paramKey}}`, String(paramValue));
    }
  }

  return { text, isFallback };
}

export function hasUnreviewedHindiTranslations(): boolean {
  return Object.values(TRANSLATIONS).some((entry) => entry.reviewed === false);
}
