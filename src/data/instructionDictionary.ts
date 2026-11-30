import type { PhraseKey } from '../types/medication';
import { DOSE_FORM_ROWS } from './doseForms';
import { DURATION_ROWS } from './duration';
import { FOOD_ROWS } from './food';
import { FREQUENCY_REPEAT_UNITS, FREQUENCY_ROWS } from './frequency';
import { ROUTE_ROWS } from './routes';
import { STRENGTH_UNIT_ROWS } from './strengthUnits';
import { TIME_OF_DAY_ROWS, type DictionaryRow } from './timeOfDay';

export const EXTRA_PHRASE_ROWS: DictionaryRow<PhraseKey>[] = [
  {
    key: 'shake_well',
    roman: ['shake well', 'hilakar'],
    devanagari: ['हिलाकर'],
  },
  {
    key: 'use_as_instructed',
    roman: ['as directed', 'as instructed'],
    devanagari: ['निर्देशानुसार'],
  },
  {
    key: 'with_water',
    roman: ['paani ke saath', 'pani ke sath', 'paani ke sath', 'pani ke saath', 'with water'],
    devanagari: ['पानी के साथ'],
  },
];

export const MULTIPLE_MEDICINE_CUES: DictionaryRow<'multiple_medicines'>[] = [
  {
    key: 'multiple_medicines',
    roman: ['aur ek dawai', 'aur ek dawa', 'ek aur dawai', 'ek aur dawa'],
    devanagari: ['और एक दवाई', 'और एक दवा', 'एक और दवाई', 'एक और दवा'],
  },
];

export type DictionaryCategory =
  | 'time'
  | 'food'
  | 'frequency'
  | 'frequency_repeat'
  | 'dose_form'
  | 'strength_unit'
  | 'route'
  | 'duration'
  | 'extra_phrase'
  | 'multiple_medicines';

export interface CompiledPhrase {
  category: DictionaryCategory;
  key: string;
  tokens: string[];
  note?: string;
  isAbbreviation?: boolean;
}

function buildPhrases<K extends string>(
  category: DictionaryCategory,
  rows: DictionaryRow<K>[],
): CompiledPhrase[] {
  const entries: CompiledPhrase[] = [];
  for (const row of rows) {
    for (const variant of [...row.roman, ...row.devanagari]) {
      const normalised = variant.normalize('NFC').toLowerCase().trim();
      if (!normalised) continue;
      const tokens = normalised.split(/\s+/);
      entries.push({
        category,
        key: row.key,
        tokens,
        note: row.note,
        isAbbreviation: row.isAbbreviation,
      });
    }
  }
  return entries;
}

export const ALL_DICTIONARY_PHRASES: CompiledPhrase[] = [
  ...buildPhrases('multiple_medicines', MULTIPLE_MEDICINE_CUES),
  ...buildPhrases('route', ROUTE_ROWS),
  ...buildPhrases('food', FOOD_ROWS),
  ...buildPhrases('frequency', FREQUENCY_ROWS),
  ...buildPhrases('frequency_repeat', FREQUENCY_REPEAT_UNITS),
  ...buildPhrases('time', TIME_OF_DAY_ROWS),
  ...buildPhrases('duration', DURATION_ROWS),
  ...buildPhrases('dose_form', DOSE_FORM_ROWS),
  ...buildPhrases('strength_unit', STRENGTH_UNIT_ROWS),
  ...buildPhrases('extra_phrase', EXTRA_PHRASE_ROWS),
].sort((a, b) => b.tokens.length - a.tokens.length || b.tokens.join(' ').length - a.tokens.join(' ').length);
