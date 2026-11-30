import type { TimeOfDay } from '../types/medication';

export interface DictionaryRow<K extends string = string> {
  key: K;
  roman: string[];
  devanagari: string[];
  note?: string;
  isAbbreviation?: boolean;
}

export const TIME_OF_DAY_ROWS: DictionaryRow<TimeOfDay>[] = [
  {
    key: 'morning',
    roman: ['subah', 'subha', 'savere', 'morning'],
    devanagari: ['सुबह', 'सवेरे'],
  },
  {
    key: 'afternoon',
    roman: ['dopahar ko', 'dopahar', 'afternoon'],
    devanagari: ['दोपहर को', 'दोपहर'],
  },
  {
    key: 'evening',
    roman: ['shaam ko', 'shaam', 'sham', 'evening'],
    devanagari: ['शाम को', 'शाम'],
  },
  {
    key: 'night',
    roman: ['raat ko', 'raat', 'night'],
    devanagari: ['रात को', 'रात'],
  },
  {
    key: 'night',
    roman: ['before sleeping', 'sone se pehle', 'bedtime'],
    devanagari: ['सोने से पहले'],
    note: 'mapped from bedtime wording, please review',
  },
  {
    key: 'night',
    roman: ['hs'],
    devanagari: [],
    note: 'abbreviation expanded, please review',
    isAbbreviation: true,
  },
];
