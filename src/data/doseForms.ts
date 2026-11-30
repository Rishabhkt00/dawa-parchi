import type { DoseForm } from '../types/medication';
import type { DictionaryRow } from './timeOfDay';

export const DOSE_FORM_ROWS: DictionaryRow<DoseForm>[] = [
  {
    key: 'tablet',
    roman: ['tablets', 'tablet', 'tab', 'goliyan', 'goli'],
    devanagari: ['गोलियां', 'गोलियाँ', 'गोली', 'टैबलेट'],
  },
  {
    key: 'capsule',
    roman: ['capsules', 'capsule', 'cap'],
    devanagari: ['कैप्सूल'],
  },
  {
    key: 'drop',
    roman: ['drops', 'drop', 'boond'],
    devanagari: ['बूंद', 'बूँद'],
  },
  {
    key: 'ml',
    roman: ['millilitres', 'millilitre', 'ml', 'mili'],
    devanagari: ['मिलीलीटर', 'मि.ली.', 'मिली'],
  },
  {
    key: 'teaspoon',
    roman: ['teaspoons', 'teaspoon', 'tsp', 'chhota chammach', 'chota chammach'],
    devanagari: ['छोटा चम्मच'],
  },
  {
    key: 'tablespoon',
    roman: ['tablespoons', 'tablespoon', 'tbsp', 'bada chammach'],
    devanagari: ['बड़ा चम्मच'],
  },
  {
    key: 'spoon',
    roman: ['chammach', 'spoons', 'spoon'],
    devanagari: ['चम्मच'],
    note: 'spoon size not stated (teaspoon or tablespoon)',
  },
  {
    key: 'puff',
    roman: ['puffs', 'puff'],
    devanagari: ['पफ'],
  },
];
