import type { DictionaryRow } from './timeOfDay';

export type FrequencyDictKey =
  | '1_per_day'
  | '2_per_day'
  | '3_per_day'
  | '4_per_day'
  | 'as_needed'
  | 'both_times';

export const FREQUENCY_ROWS: DictionaryRow<FrequencyDictKey>[] = [
  {
    key: '1_per_day',
    roman: ['once daily', 'once a day', 'roz ek baar', 'din mein ek baar'],
    devanagari: ['रोज़ एक बार', 'रोज एक बार', 'हर रोज़ एक बार', 'हर रोज एक बार', 'दिन में एक बार', 'दिन भर में एक बार', 'वन्स अ डे'],
  },
  {
    key: '1_per_day',
    roman: ['od'],
    devanagari: ['ओडी', 'ओ डी'],
    note: 'abbreviation expanded, please review',
    isAbbreviation: true,
  },
  {
    key: '2_per_day',
    roman: ['twice daily', 'twice a day', 'din mein do baar', 'do baar'],
    devanagari: ['दिन में दो बार', 'दिन भर में दो बार', 'दो बार', 'ट्वाइस अ डे'],
  },
  {
    key: '2_per_day',
    roman: ['bd', 'bid'],
    devanagari: ['बीडी', 'बी डी'],
    note: 'abbreviation expanded, please review',
    isAbbreviation: true,
  },
  {
    key: '3_per_day',
    roman: ['thrice daily', 'three times a day', 'din mein teen baar', 'teen baar'],
    devanagari: ['दिन में तीन बार', 'दिन भर में तीन बार', 'तीन बार'],
  },
  {
    key: '3_per_day',
    roman: ['tds', 'tid'],
    devanagari: ['टीडीएस', 'टी डी एस'],
    note: 'abbreviation expanded, please review',
    isAbbreviation: true,
  },
  {
    key: '4_per_day',
    roman: ['four times a day', 'din mein char baar', 'din mein chaar baar', 'char baar', 'chaar baar'],
    devanagari: ['दिन में चार बार', 'दिन भर में चार बार', 'चार बार'],
  },
  {
    key: '4_per_day',
    roman: ['qid', 'qds'],
    devanagari: ['क्यूआईडी', 'क्यू आई डी'],
    note: 'abbreviation expanded, please review',
    isAbbreviation: true,
  },
  {
    key: 'as_needed',
    roman: [
      'when needed',
      'zarurat padne par',
      'jarurat padne par',
      'dard hone par',
      'bukhar hone par',
      'bukhaar hone par',
      'dard ho to',
    ],
    devanagari: [
      'ज़रूरत पड़ने पर',
      'जरूरत पड़ने पर',
      'ज़रूरत के अनुसार',
      'जरूरत के अनुसार',
      'आवश्यकता पड़ने पर',
      'आवश्यकतानुसार',
      'दर्द होने पर',
      'बुखार होने पर',
      'दर्द हो तो',
    ],
  },
  {
    key: 'as_needed',
    roman: ['sos'],
    devanagari: ['एसओएस', 'एस ओ एस'],
    note: 'abbreviation expanded, please review',
    isAbbreviation: true,
  },
  {
    key: 'both_times',
    roman: ['dono time', 'both times'],
    devanagari: ['दोनों टाइम', 'दोनों समय'],
  },
];

// Suffixes combined with a preceding number expression (<number> + suffix)
export const FREQUENCY_REPEAT_UNITS: DictionaryRow<'repeat_per_day'>[] = [
  {
    key: 'repeat_per_day',
    roman: ['times a day', 'times daily', 'baar'],
    devanagari: ['बार', 'टाइम', 'दफा', 'दफ़ा'],
  },
];
