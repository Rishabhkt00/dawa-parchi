import type { StrengthUnit } from '../types/medication';
import type { DictionaryRow } from './timeOfDay';

export const STRENGTH_UNIT_ROWS: DictionaryRow<StrengthUnit>[] = [
  {
    key: 'mg',
    roman: ['milligrams', 'milligram', 'mg'],
    devanagari: ['मिलीग्राम', 'मिग्रा'],
  },
  {
    key: 'mcg',
    roman: ['micrograms', 'microgram', 'mcg'],
    devanagari: ['माइक्रोग्राम'],
  },
  {
    key: 'g',
    roman: ['grams', 'gram', 'gm', 'g'], // Note: bare 'g' only matches directly after a number (section 7.2)
    devanagari: ['ग्राम'],
  },
  {
    key: 'IU',
    roman: ['iu'],
    devanagari: [],
  },
  {
    key: 'percent',
    roman: ['percent', '%'],
    devanagari: ['प्रतिशत'],
  },
];
