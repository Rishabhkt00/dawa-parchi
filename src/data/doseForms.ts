import type { DoseForm } from '../types/medication';
import type { DictionaryRow } from './timeOfDay';

export const DOSE_FORM_ROWS: DictionaryRow<DoseForm>[] = [
  {
    key: 'tablet',
    roman: ['tablets', 'tablet', 'tab', 'goliyan', 'goli'],
    devanagari: ['गोलियां', 'गोलियाँ', 'गोली', 'टैबलेट्स', 'टैबलेट', 'टेबलेट्स', 'टेबलेट', 'टैब', 'टेब'],
  },
  {
    key: 'capsule',
    roman: ['capsules', 'capsule', 'cap'],
    devanagari: ['कैप्सूल्स', 'कैप्सूल', 'केप्सूल्स', 'केप्सूल', 'कैप'],
  },
  {
    key: 'drop',
    roman: ['drops', 'drop', 'boond'],
    devanagari: ['बूंदें', 'बूंदे', 'बूँदें', 'बूँदे', 'बूंद', 'बूँद', 'ड्रॉप्स', 'ड्रॉप'],
  },
  {
    key: 'ml',
    roman: ['millilitres', 'millilitre', 'ml', 'mili'],
    devanagari: ['मिलीलीटर', 'मिली लीटर', 'मि.ली.', 'मिली', 'एमएल', 'एम एल', 'एम.एल.'],
  },
  {
    key: 'teaspoon',
    roman: ['teaspoons', 'teaspoon', 'tsp', 'chhota chammach', 'chota chammach'],
    devanagari: ['छोटा चम्मच', 'छोटे चम्मच', 'टीस्पून', 'टी स्पून'],
  },
  {
    key: 'tablespoon',
    roman: ['tablespoons', 'tablespoon', 'tbsp', 'bada chammach'],
    devanagari: ['बड़ा चम्मच', 'बड़े चम्मच', 'टेबलस्पून', 'टेबल स्पून'],
  },
  {
    key: 'spoon',
    roman: ['chammach', 'spoons', 'spoon'],
    devanagari: ['चम्मच', 'चमच', 'स्पून'],
    note: 'spoon size not stated (teaspoon or tablespoon)',
  },
  {
    key: 'puff',
    roman: ['puffs', 'puff'],
    devanagari: ['पफ्स', 'पफ'],
  },
];
