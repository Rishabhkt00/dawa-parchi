import type { StrengthUnit } from '../types/medication';
import type { DictionaryRow } from './timeOfDay';

export const STRENGTH_UNIT_ROWS: DictionaryRow<StrengthUnit>[] = [
  {
    key: 'mg',
    roman: ['milligrams', 'milligram', 'mg'],
    devanagari: ['मिलीग्राम', 'मिली ग्राम', 'मिग्रा', 'मि.ग्रा', 'एमजी', 'एम जी', 'एम.जी'],
  },
  {
    key: 'mcg',
    roman: ['micrograms', 'microgram', 'mcg'],
    devanagari: ['माइक्रोग्राम', 'माइक्रो ग्राम', 'एमसीजी', 'एम सी जी', 'एम.सी.जी'],
  },
  {
    key: 'g',
    roman: ['grams', 'gram', 'gm', 'g'], // Note: bare 'g' only matches directly after a number (section 7.2)
    devanagari: ['ग्राम', 'जीएम', 'जी एम', 'जी.एम'],
  },
  {
    key: 'IU',
    roman: ['iu'],
    devanagari: ['आईयू', 'आई यू'],
  },
  {
    key: 'percent',
    roman: ['percent', '%'],
    devanagari: ['प्रतिशत', 'परसेंट', 'प्रसेंट', 'परसेंटेज'],
  },
];
