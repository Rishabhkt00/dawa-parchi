import type { DurationValue } from '../types/medication';
import type { DictionaryRow } from './timeOfDay';

export const DURATION_ROWS: DictionaryRow<DurationValue['unit']>[] = [
  {
    key: 'day',
    roman: ['din tak', 'din', 'days', 'day'],
    devanagari: ['दिन तक', 'दिन'],
  },
  {
    key: 'week',
    roman: ['hafte tak', 'hafta', 'hafte', 'weeks', 'week'],
    devanagari: ['हफ़्ते तक', 'हफ्ते तक', 'हफ्ता', 'हफ़्ते', 'हफ्ते', 'सप्ताह'],
  },
  {
    key: 'month',
    roman: ['mahine tak', 'mahina', 'mahine', 'months', 'month'],
    devanagari: ['महीने तक', 'महीना', 'महीने'],
  },
];
