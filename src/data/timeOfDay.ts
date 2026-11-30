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
    roman: ['subah', 'subha', 'suba', 'savere', 'morning'],
    devanagari: ['सुबह को', 'सुबह में', 'सुबह', 'सवेरे', 'मॉर्निंग'],
  },
  {
    key: 'afternoon',
    roman: ['dopahar ko', 'dopahar', 'dophar', 'dopher', 'afternoon'],
    devanagari: ['दोपहर को', 'दोपहर में', 'दोपहर', 'आफ्टरनून'],
  },
  {
    key: 'evening',
    roman: ['shaam ko', 'shaam', 'sham', 'shyam ko', 'shyam', 'evening'],
    devanagari: ['शाम को', 'शाम में', 'शाम', 'इवनिंग'],
  },
  {
    key: 'night',
    roman: ['raat ko', 'raat', 'rat ko', 'rat', 'night'],
    devanagari: ['रात को', 'रात में', 'रात', 'नाइट'],
  },
  {
    key: 'night',
    roman: ['before sleeping', 'sone se pehle', 'bedtime'],
    devanagari: ['सोने से पहले', 'सोने के पहले', 'सोते समय', 'सोते वक्त', 'बेड टाइम', 'बेडटाइम'],
    note: 'mapped from bedtime wording, please review',
  },
  {
    key: 'night',
    roman: ['hs'],
    devanagari: ['एचएस', 'एच एस'],
    note: 'abbreviation expanded, please review',
    isAbbreviation: true,
  },
];
