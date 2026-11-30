import type { FoodKey } from '../types/medication';
import type { DictionaryRow } from './timeOfDay';

export const FOOD_ROWS: DictionaryRow<FoodKey>[] = [
  {
    key: 'before_food',
    roman: ['khane se pehle', 'khane se pahle', 'khane ke pehle', 'khane ke pahle', 'before food', 'before meals', 'before eating'],
    devanagari: ['खाना खाने से पहले', 'खाने से पहले', 'खाने के पहले', 'भोजन से पहले', 'नाश्ते से पहले'],
  },
  {
    key: 'after_food',
    roman: ['khane ke baad', 'khane ke bad', 'khane k baad', 'khane k bad', 'after food', 'after meals', 'after eating'],
    devanagari: ['खाना खाने के बाद', 'खाने के बाद', 'भोजन के बाद', 'नाश्ते के बाद'],
  },
  {
    key: 'with_food',
    roman: ['khane ke saath', 'khane ke sath', 'with food', 'with meals'],
    devanagari: ['खाना खाने के साथ', 'खाने के साथ', 'भोजन के साथ'],
  },
  {
    key: 'empty_stomach',
    roman: ['khali pet', 'khaali pet', 'empty stomach'],
    devanagari: ['खाली पेट', 'भूखे पेट'],
  },
];
