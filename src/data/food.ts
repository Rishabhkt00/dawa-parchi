import type { FoodKey } from '../types/medication';
import type { DictionaryRow } from './timeOfDay';

export const FOOD_ROWS: DictionaryRow<FoodKey>[] = [
  {
    key: 'before_food',
    roman: ['khane se pehle', 'khane ke pehle', 'before food', 'before meals', 'before eating'],
    devanagari: ['खाने से पहले'],
  },
  {
    key: 'after_food',
    roman: ['khane ke baad', 'khane k baad', 'after food', 'after meals', 'after eating'],
    devanagari: ['खाने के बाद'],
  },
  {
    key: 'with_food',
    roman: ['khane ke saath', 'khane ke sath', 'with food', 'with meals'],
    devanagari: ['खाने के साथ'],
  },
  {
    key: 'empty_stomach',
    roman: ['khali pet', 'khaali pet', 'empty stomach'],
    devanagari: ['खाली पेट'],
  },
];
