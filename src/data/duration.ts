import type { DurationValue } from '../types/medication';
import type { DictionaryRow } from './timeOfDay';

export const DURATION_ROWS: DictionaryRow<DurationValue['unit']>[] = [
  {
    key: 'day',
    roman: ['din tak', 'din', 'days', 'day'],
    devanagari: ['दिनों तक', 'दिन तक', 'दिनों', 'दिन'],
  },
  {
    key: 'week',
    roman: ['hafte tak', 'hafta', 'hafte', 'weeks', 'week'],
    devanagari: ['हफ़्तों तक', 'हफ्तों तक', 'हफ़्ते तक', 'हफ्ते तक', 'सप्ताह तक', 'हफ़्तों', 'हफ्तों', 'हफ्ता', 'हफ़्ते', 'हफ्ते', 'सप्ताह'],
  },
  {
    key: 'month',
    roman: ['mahine tak', 'mahina', 'mahine', 'months', 'month'],
    devanagari: ['महीनों तक', 'महीने तक', 'महीनों', 'महीना', 'महीने'],
  },
];
