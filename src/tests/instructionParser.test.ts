import { describe, expect, it } from 'vitest';
import { NUMBER_WORDS } from '../data/numbers';
import { parseInstruction } from '../services/instructionParser';
import type { Field } from '../types/medication';
import { matchNumberExpression } from '../utils/hindiNumbers';
import { tokeniseTranscript } from '../utils/normalise';

const CORPUS_TRANSCRIPTS: string[] = [
  /* 1 */ 'Paracetamol 500 mg, ek tablet subah aur shaam, khane ke baad, paanch din.',
  /* 2 */ 'Paracetamol 500 mg, subah shaam, khane ke baad, paanch din.',
  /* 3 */ 'Paracetamol 500, ek tablet subah shaam.',
  /* 4 */ 'Take one tablet twice daily for five days.',
  /* 5 */ 'Ek tablet subah aur shaam khane ke baad.',
  /* 6 */ 'पैरासिटामोल 500 मिलीग्राम एक गोली सुबह और शाम खाने के बाद पांच दिन',
  /* 7 */ 'पैरासिटामोल ५०० मिलीग्राम',
  /* 8 */ 'Amoxicillin 250 mg, ek capsule din mein teen baar, saat din',
  /* 9 */ 'Do drops dono aankhon mein',
  /* 10 */ 'Aadha tablet raat ko',
  /* 11 */ 'One capsule raat ko before sleeping',
  /* 12 */ 'Dawai khane ke baad leni hai.',
  /* 13 */ 'Paanch din tak continue karna.',
  /* 14 */ 'Subah aur shaam, dono time.',
  /* 15 */ 'Ek tablet dono time.',
  /* 16 */ 'Ek tablet teen baar subah shaam.',
  /* 17 */ 'Paracetamol paanch sau mg ek tablet roz ek baar',
  /* 18 */ 'Paracetamol pachas mg ek tablet',
  /* 19 */ 'Amoxicillin do sau pachas mg ek capsule',
  /* 20 */ 'Metformin 500 mg 1 tablet BD after food 30 days',
  /* 21 */ 'Ek tablet subah khali pet',
  /* 22 */ 'Paracetamol syrup 2 chammach teen baar roz khane ke saath ek hafta',
  /* 23 */ 'Paracetamol 500 mg ek tablet SOS',
  /* 24 */ 'Ek tablet HS',
  /* 25 */ 'Paracetamol 500 tablet subah shaam',
  /* 26 */ 'Paracetamol ek tablet khane ke pehle khane ke baad',
  /* 27 */ 'Paracetamol 500 mg ek tablet. Cetirizine 10 mg ek tablet raat ko',
  /* 28 */ '',
  /* 29 */ 'qxzwv '.repeat(834).trim(),
  /* 30 */ 'Paracetamol 500 mg 3',
  /* 31 */ 'Paracetamol 500 mg ek tablet subah dopahar shaam',
];

describe('instructionParser — 31-row corpus', () => {
  it('1: Paracetamol 500 mg complete Hinglish instruction', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[0]);
    expect(res.instruction.medicineName.value).toBe('Paracetamol');
    expect(res.instruction.strength.value).toEqual({ amount: 500, unit: 'mg' });
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'tablet' });
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 2 });
    expect(res.instruction.frequency.origin).toBe('derived');
    expect(res.instruction.frequency.ruleId).toBe('D1');
    expect(res.instruction.times.value).toEqual(['morning', 'evening']);
    expect(res.instruction.food.value).toBe('after_food');
    expect(res.instruction.duration.value).toEqual({ amount: 5, unit: 'day' });
    expect(res.unparsed).toEqual([]);
  });

  it('2: Missing dose stays missing (never copied from strength, S4/S6)', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[1]);
    expect(res.instruction.strength.value).toEqual({ amount: 500, unit: 'mg' });
    expect(res.instruction.dose.value).toBeNull();
    expect(res.instruction.dose.status).toBe('missing');
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 2 });
    expect(res.instruction.frequency.origin).toBe('derived');
    expect(res.instruction.times.value).toEqual(['morning', 'evening']);
    expect(res.instruction.food.value).toBe('after_food');
    expect(res.instruction.duration.value).toEqual({ amount: 5, unit: 'day' });
  });

  it('3: Ambiguous strength with no unit (S5)', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[2]);
    expect(res.instruction.strength.value).toEqual({ amount: 500, unit: null });
    expect(res.instruction.strength.status).toBe('ambiguous');
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'tablet' });
    expect(res.instruction.times.value).toEqual(['morning', 'evening']);
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 2 });
    expect(res.instruction.frequency.origin).toBe('derived');
    expect(res.instruction.food.status).toBe('missing');
    expect(res.instruction.duration.status).toBe('missing');
  });

  it('4: Frequency without exact timing leaves times missing (D2)', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[3]);
    expect(res.instruction.medicineName.status).toBe('missing');
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'tablet' });
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 2 });
    expect(res.instruction.frequency.origin).toBe('spoken');
    expect(res.instruction.times.status).toBe('missing');
    expect(res.instruction.duration.value).toEqual({ amount: 5, unit: 'day' });
  });

  it('5: Missing name and duration', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[4]);
    expect(res.instruction.medicineName.status).toBe('missing');
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'tablet' });
    expect(res.instruction.times.value).toEqual(['morning', 'evening']);
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 2 });
    expect(res.instruction.frequency.origin).toBe('derived');
    expect(res.instruction.food.value).toBe('after_food');
    expect(res.instruction.duration.status).toBe('missing');
  });

  it('6: Devanagari complete instruction preserves verbatim name (S3)', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[5]);
    expect(res.instruction.medicineName.value).toBe('पैरासिटामोल');
    expect(res.instruction.strength.value).toEqual({ amount: 500, unit: 'mg' });
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'tablet' });
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 2 });
    expect(res.instruction.frequency.origin).toBe('derived');
    expect(res.instruction.times.value).toEqual(['morning', 'evening']);
    expect(res.instruction.food.value).toBe('after_food');
    expect(res.instruction.duration.value).toEqual({ amount: 5, unit: 'day' });
  });

  it('7: Devanagari digits ५०० map to 500 mg', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[6]);
    expect(res.instruction.medicineName.value).toBe('पैरासिटामोल');
    expect(res.instruction.strength.value).toEqual({ amount: 500, unit: 'mg' });
  });

  it('8: Amoxicillin spoken frequency 3', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[7]);
    expect(res.instruction.medicineName.value).toBe('Amoxicillin');
    expect(res.instruction.strength.value).toEqual({ amount: 250, unit: 'mg' });
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'capsule' });
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 3 });
    expect(res.instruction.frequency.origin).toBe('spoken');
    expect(res.instruction.times.status).toBe('missing');
    expect(res.instruction.duration.value).toEqual({ amount: 7, unit: 'day' });
  });

  it('9: Eye drops route both_eyes', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[8]);
    expect(res.instruction.dose.value).toEqual({ amount: 2, form: 'drop' });
    expect(res.instruction.route.value).toBe('both_eyes');
    expect(res.instruction.medicineName.status).toBe('missing');
    expect(res.instruction.strength.status).toBe('missing');
    expect(res.instruction.frequency.status).toBe('missing');
  });

  it('10: Aadha tablet raat ko', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[9]);
    expect(res.instruction.dose.value).toEqual({ amount: 0.5, form: 'tablet' });
    expect(res.instruction.times.value).toEqual(['night']);
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 1 });
    expect(res.instruction.frequency.origin).toBe('derived');
  });

  it('11: One capsule raat ko before sleeping maps to night once with bedtime note', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[10]);
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'capsule' });
    expect(res.instruction.times.value).toEqual(['night']);
    expect(res.instruction.times.note).toContain('bedtime');
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 1 });
    expect(res.instruction.frequency.origin).toBe('derived');
    expect(res.instruction.food.status).toBe('missing');
  });

  it('12: Partial food only', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[11]);
    expect(res.instruction.food.value).toBe('after_food');
    expect(res.instruction.medicineName.status).toBe('missing');
    expect(res.instruction.dose.status).toBe('missing');
    expect(res.instruction.duration.status).toBe('missing');
  });

  it('13: Partial duration only', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[12]);
    expect(res.instruction.duration.value).toEqual({ amount: 5, unit: 'day' });
    expect(res.instruction.medicineName.status).toBe('missing');
    expect(res.instruction.dose.status).toBe('missing');
    expect(res.instruction.food.status).toBe('missing');
  });

  it('14: Subah aur shaam, dono time has no ambiguity warning (D4)', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[13]);
    expect(res.instruction.times.value).toEqual(['morning', 'evening']);
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 2 });
    expect(res.instruction.frequency.status).toBe('ok');
    expect(res.instruction.frequency.origin).toBe('derived');
  });

  it('15: Ek tablet dono time leaves times missing and frequency ambiguous (D4)', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[14]);
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'tablet' });
    expect(res.instruction.times.status).toBe('missing');
    expect(res.instruction.frequency.status).toBe('ambiguous');
    expect(res.instruction.frequency.note).toBe('which two times?');
  });

  it('16: Conflicting frequency and times (D1)', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[15]);
    expect(res.instruction.frequency.status).toBe('ambiguous');
    expect(res.instruction.frequency.candidates).toEqual([
      { kind: 'times_per_day', n: 3 },
      { kind: 'times_per_day', n: 2 },
    ]);
    expect(res.instruction.times.value).toEqual(['morning', 'evening']);
    expect(res.warnings.some((w) => w.code === 'conflicting_frequency')).toBe(true);
  });

  it('17: paanch sau mg', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[16]);
    expect(res.instruction.strength.value).toEqual({ amount: 500, unit: 'mg' });
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'tablet' });
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 1 });
    expect(res.instruction.frequency.origin).toBe('spoken');
  });

  it('18: pachas mg = 50 mg (distinct from 500, S5)', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[17]);
    expect(res.instruction.strength.value).toEqual({ amount: 50, unit: 'mg' });
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'tablet' });
  });

  it('19: do sau pachas mg = 250 mg', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[18]);
    expect(res.instruction.strength.value).toEqual({ amount: 250, unit: 'mg' });
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'capsule' });
  });

  it('20: Metformin 500 mg 1 tablet BD after food 30 days', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[19]);
    expect(res.instruction.medicineName.value).toBe('Metformin');
    expect(res.instruction.strength.value).toEqual({ amount: 500, unit: 'mg' });
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'tablet' });
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 2 });
    expect(res.instruction.frequency.note).toContain('abbreviation');
    expect(res.instruction.food.value).toBe('after_food');
    expect(res.instruction.duration.value).toEqual({ amount: 30, unit: 'day' });
  });

  it('21: Ek tablet subah khali pet', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[20]);
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'tablet' });
    expect(res.instruction.times.value).toEqual(['morning']);
    expect(res.instruction.food.value).toBe('empty_stomach');
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 1 });
    expect(res.instruction.frequency.origin).toBe('derived');
  });

  it('22: Paracetamol syrup 2 chammach ambiguous spoon with candidates', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[21]);
    expect(res.instruction.medicineName.value).toBe('Paracetamol syrup');
    expect(res.instruction.dose.value).toEqual({ amount: 2, form: 'spoon' });
    expect(res.instruction.dose.status).toBe('ambiguous');
    expect(res.instruction.dose.candidates).toEqual([
      { amount: 2, form: 'teaspoon' },
      { amount: 2, form: 'tablespoon' },
    ]);
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 3 });
    expect(res.instruction.food.value).toBe('with_food');
    expect(res.instruction.duration.value).toEqual({ amount: 1, unit: 'week' });
  });

  it('23: SOS as_needed', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[22]);
    expect(res.instruction.frequency.value).toEqual({ kind: 'as_needed' });
    expect(res.instruction.frequency.note).toContain('abbreviation');
  });

  it('24: Ek tablet HS', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[23]);
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'tablet' });
    expect(res.instruction.times.value).toEqual(['night']);
    expect(res.instruction.times.note).toContain('abbreviation');
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 1 });
    expect(res.instruction.frequency.origin).toBe('derived');
  });

  it('25: Paracetamol 500 tablet >10 heuristic sets ambiguous strength & missing dose', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[24]);
    expect(res.instruction.medicineName.value).toBe('Paracetamol');
    expect(res.instruction.strength.value).toEqual({ amount: 500, unit: null });
    expect(res.instruction.strength.status).toBe('ambiguous');
    expect(res.instruction.strength.note).toBe('could be strength or quantity');
    expect(res.instruction.dose.status).toBe('missing');
  });

  it('26: Conflicting food timing', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[25]);
    expect(res.instruction.food.status).toBe('ambiguous');
    expect(res.instruction.food.candidates).toEqual(['before_food', 'after_food']);
  });

  it('27: Multiple medicines warning', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[26]);
    expect(res.warnings.some((w) => w.code === 'multiple_medicines')).toBe(true);
  });

  it('28: Empty and whitespace transcripts', () => {
    for (const input of ['', '   \n\t  ']) {
      const res = parseInstruction(input);
      expect(res.instruction.medicineName.status).toBe('missing');
      expect(res.instruction.dose.status).toBe('missing');
      expect(res.warnings.some((w) => w.code === 'empty_transcript')).toBe(true);
    }
  });

  it('29: 5,000-character random string is fast, all missing, unparsed populated', () => {
    const t0 = performance.now();
    const res = parseInstruction(CORPUS_TRANSCRIPTS[28]);
    const elapsed = performance.now() - t0;
    expect(elapsed).toBeLessThan(50);
    expect(res.instruction.medicineName.status).toBe('missing');
    expect(res.instruction.strength.status).toBe('missing');
    expect(res.instruction.dose.status).toBe('missing');
    expect(res.unparsed.length).toBeGreaterThan(0);
  });

  it('30: Orphan number warning', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[29]);
    expect(res.warnings.some((w) => w.code === 'orphan_number')).toBe(true);
  });

  it('31: Three times morning afternoon evening -> frequency 3 derived', () => {
    const res = parseInstruction(CORPUS_TRANSCRIPTS[30]);
    expect(res.instruction.times.value).toEqual(['morning', 'afternoon', 'evening']);
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 3 });
    expect(res.instruction.frequency.origin).toBe('derived');
  });
});

describe('Safety invariants over entire corpus (S2, S3, S4, S5, S6)', () => {
  it('S2: every non-missing field has a valid span inside transcript or derived ruleId', () => {
    for (const transcript of CORPUS_TRANSCRIPTS) {
      const res = parseInstruction(transcript);
      const fields = Object.values(res.instruction) as Field<unknown>[];
      for (const field of fields) {
        if (field.status !== 'missing') {
          if (field.origin === 'derived') {
            expect(field.ruleId).toBeTruthy();
          } else {
            expect(field.origin).toBe('spoken');
            expect(field.span).toBeDefined();
            const [s, e] = field.span!;
            expect(s).toBeGreaterThanOrEqual(0);
            expect(e).toBeGreaterThan(s);
            expect(e).toBeLessThanOrEqual(res.transcript.length);
          }
        }
      }
    }
  });

  it('S3: medicineName.value is always an exact substring of the transcript', () => {
    for (const transcript of CORPUS_TRANSCRIPTS) {
      const res = parseInstruction(transcript);
      const name = res.instruction.medicineName.value;
      if (name !== null) {
        expect(res.transcript.includes(name)).toBe(true);
      }
    }
  });

  it('S4 & S6: transcripts with no number+dose-form never produce a dose', () => {
    const noDoseTranscripts = [
      'Paracetamol 500 mg, subah shaam, khane ke baad, paanch din.',
      'Dawai khane ke baad leni hai.',
      'Paanch din tak continue karna.',
      'Paracetamol 500 tablet subah shaam',
    ];
    for (const t of noDoseTranscripts) {
      const res = parseInstruction(t);
      expect(res.instruction.dose.value).toBeNull();
      expect(res.instruction.dose.status).toBe('missing');
    }
  });

  it('S5: bare number never receives a strength unit', () => {
    const bare = parseInstruction('Paracetamol 500');
    expect(bare.instruction.strength.value?.unit).toBeNull();
    expect(bare.instruction.strength.status).toBe('ambiguous');
  });
});

describe('Hindi numbers & fractions (section 7.1)', () => {
  it('parses all numbers 1-30, tens 10-90, 100, 1000 and sample 31-99 in Roman and Devanagari', () => {
    const mandatoryValues = new Set([
      ...Array.from({ length: 30 }, (_, i) => i + 1),
      40,
      50,
      60,
      70,
      80,
      90,
      100,
      1000,
      35,
      47,
      64,
      79,
      88,
      99,
    ]);

    for (const entry of NUMBER_WORDS) {
      if (!mandatoryValues.has(entry.value)) continue;
      for (const word of [...entry.roman, ...entry.devanagari]) {
        const { tokens } = tokeniseTranscript(word);
        const match = matchNumberExpression(tokens, 0);
        expect(match?.value).toBe(entry.value);
      }
    }
  });

  it('parses compositions and fractions (aadha, dedh, dhai, sawa, saadhe, paune, 0.5, 1/2, ½)', () => {
    const cases: Array<[string, number]> = [
      ['aadha', 0.5],
      ['आधा', 0.5],
      ['dedh', 1.5],
      ['डेढ़', 1.5],
      ['dhai', 2.5],
      ['ढाई', 2.5],
      ['0.5', 0.5],
      ['1/2', 0.5],
      ['½', 0.5],
      ['sawa ek', 1.25],
      ['saadhe do', 2.5],
      ['paune teen', 2.75],
      ['paanch sau', 500],
      ['do sau pachas', 250],
      ['dhai sau', 250],
      ['dedh sau', 150],
      ['sawa sau', 125],
    ];

    for (const [text, expected] of cases) {
      const { tokens } = tokeniseTranscript(text);
      const match = matchNumberExpression(tokens, 0);
      expect(match?.value).toBe(expected);
    }
  });
});

describe('Devanagari speech-to-text dictation variants', () => {
  it('parses एमजी, टेबलेट, खाना खाने के बाद, दिनों तक, and connecting की filler', () => {
    const res = parseInstruction(
      'पैरासिटामोल 500 एमजी की एक टेबलेट सुबह और शाम खाना खाने के बाद 5 दिनों तक लें',
    );
    expect(res.instruction.medicineName.value).toBe('पैरासिटामोल');
    expect(res.instruction.strength.value).toEqual({ amount: 500, unit: 'mg' });
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'tablet' });
    expect(res.instruction.times.value).toEqual(['morning', 'evening']);
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 2 });
    expect(res.instruction.food.value).toBe('after_food');
    expect(res.instruction.duration.value).toEqual({ amount: 5, unit: 'day' });
    expect(res.unparsed).toEqual([]);
  });

  it('parses medicineName followed by की + dose without strength', () => {
    const res = parseInstruction('अमोक्सिसिलिन की एक गोली सोते समय खाली पेट');
    expect(res.instruction.medicineName.value).toBe('अमोक्सिसिलिन');
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'tablet' });
    expect(res.instruction.times.value).toEqual(['night']);
    expect(res.instruction.food.value).toBe('empty_stomach');
  });

  it('parses attached Devanagari unit 500एमजी and 5एमएल', () => {
    const res1 = parseInstruction('डोलो 500एमजी एक गोली जरूरत पड़ने पर');
    expect(res1.instruction.medicineName.value).toBe('डोलो');
    expect(res1.instruction.strength.value).toEqual({ amount: 500, unit: 'mg' });
    expect(res1.instruction.frequency.value).toEqual({ kind: 'as_needed' });

    const res2 = parseInstruction('सिरप 5एमएल दिन में तीन बार');
    expect(res2.instruction.medicineName.value).toBe('सिरप');
    expect(res2.instruction.dose.value).toEqual({ amount: 5, form: 'ml' });
    expect(res2.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 3 });
  });

  it('splits glued conjunction + time of day like "Aurshaam" and "औरशाम"', () => {
    const res1 = parseInstruction('Paracetamol 500 mg subah Aurshaam');
    expect(res1.instruction.times.value).toEqual(['morning', 'evening']);
    expect(res1.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 2 });
    expect(res1.unparsed).toEqual([]);

    const res2 = parseInstruction('पैरासिटामोल 500 एमजी सुबह औरशाम');
    expect(res2.instruction.times.value).toEqual(['morning', 'evening']);
    expect(res2.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 2 });
    expect(res2.unparsed).toEqual([]);
  });

  it('handles hyphenated times/medicines, attached dose/duration units, and glued time pairs', () => {
    const res1 = parseInstruction('Amox-Clav 625mg 1tab subah-shaam 5din');
    expect(res1.instruction.medicineName.value).toBe('Amox-Clav');
    expect(res1.instruction.strength.value).toEqual({ amount: 625, unit: 'mg' });
    expect(res1.instruction.dose.value).toEqual({ amount: 1, form: 'tablet' });
    expect(res1.instruction.times.value).toEqual(['morning', 'evening']);
    expect(res1.instruction.duration.value).toEqual({ amount: 5, unit: 'day' });
    expect(res1.unparsed).toEqual([]);

    const res2 = parseInstruction('डोलो 650 एमजी सुबहशाम 5दिन');
    expect(res2.instruction.medicineName.value).toBe('डोलो');
    expect(res2.instruction.times.value).toEqual(['morning', 'evening']);
    expect(res2.instruction.duration.value).toEqual({ amount: 5, unit: 'day' });
    expect(res2.unparsed).toEqual([]);
  });

  it('parses speech recognition misspellings like "Pancho" (500), "Suba" (subah), and "Shyam" (shaam)', () => {
    const res = parseInstruction('Paracetamol Pancho MG ek tablet Suba aur Shyam khane Ke baad');
    expect(res.instruction.medicineName.value).toBe('Paracetamol');
    expect(res.instruction.strength.value).toEqual({ amount: 500, unit: 'mg' });
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'tablet' });
    expect(res.instruction.times.value).toEqual(['morning', 'evening']);
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 2 });
    expect(res.instruction.food.value).toBe('after_food');
    expect(res.unparsed).toEqual([]);
  });

  it('parses Devanagari dotted units, spaced units, and spoken abbreviations (एम.जी., मि.ली., बीडी)', () => {
    const res1 = parseInstruction('पैरासिटामोल 500 एम.जी. 5 मि.ली. बीडी');
    expect(res1.instruction.medicineName.value).toBe('पैरासिटामोल');
    expect(res1.instruction.strength.value).toEqual({ amount: 500, unit: 'mg' });
    expect(res1.instruction.dose.value).toEqual({ amount: 5, form: 'ml' });
    expect(res1.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 2 });

    const res2 = parseInstruction('अमोक्सिसिलिन 500 मिली ग्राम दिन भर में तीन बार खाना खाने के बाद');
    expect(res2.instruction.medicineName.value).toBe('अमोक्सिसिलिन');
    expect(res2.instruction.strength.value).toEqual({ amount: 500, unit: 'mg' });
    expect(res2.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 3 });
    expect(res2.instruction.food.value).toBe('after_food');
  });

  it('parses "Khanna baad" as after_food while never guessing garbled strength like "those BMG" (S4/S5)', () => {
    const res = parseInstruction('Amlodipine those BMG ek tablet Suba Shaam Khanna baad');
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'tablet' });
    expect(res.instruction.times.value).toEqual(['morning', 'evening']);
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 2 });
    expect(res.instruction.food.value).toBe('after_food');
    // S4/S5: ambiguous ASR garble "those BMG" must NOT invent a numeric strength
    expect(res.instruction.strength.value).toBeNull();
  });
});

describe('Task 1: multiple distinct spoken values & repeat handling', () => {
  it('repro (a): conflicting doses "ek goli ... do goli" become ambiguous with candidates and multiple_values warning', () => {
    const res = parseInstruction(
      'paracetamol 500 mg subah ek goli shaam do goli khane ke baad 5 din',
    );
    expect(res.instruction.medicineName.value).toBe('paracetamol');
    expect(res.instruction.strength.value).toEqual({ amount: 500, unit: 'mg' });
    expect(res.instruction.dose.status).toBe('ambiguous');
    expect(res.instruction.dose.value).toBeNull();
    expect(res.instruction.dose.candidates).toEqual([
      { amount: 1, form: 'tablet' },
      { amount: 2, form: 'tablet' },
    ]);
    expect(res.instruction.dose.candidateSpans).toHaveLength(2);
    expect(
      res.instruction.dose.candidateSpans!.map(([s, e]) => res.transcript.slice(s, e)),
    ).toEqual(['ek goli', 'do goli']);
    expect(res.warnings.some((w) => w.code === 'multiple_values')).toBe(true);
    expect(res.warnings.some((w) => w.code === 'multiple_medicines')).toBe(false);
  });

  it('repro (b): Devanagari conflicting doses "एक गोली ... दो गोली" become ambiguous with candidates', () => {
    const res = parseInstruction(
      'पैरासिटामोल 500 एमजी सुबह एक गोली रात को दो गोली',
    );
    expect(res.instruction.medicineName.value).toBe('पैरासिटामोल');
    expect(res.instruction.strength.value).toEqual({ amount: 500, unit: 'mg' });
    expect(res.instruction.dose.status).toBe('ambiguous');
    expect(res.instruction.dose.value).toBeNull();
    expect(res.instruction.dose.candidates).toEqual([
      { amount: 1, form: 'tablet' },
      { amount: 2, form: 'tablet' },
    ]);
    expect(
      res.instruction.dose.candidateSpans!.map(([s, e]) => res.transcript.slice(s, e)),
    ).toEqual(['एक गोली', 'दो गोली']);
    expect(res.warnings.some((w) => w.code === 'multiple_values')).toBe(true);
  });

  it('repro (c): conflicting durations "3 din aur 1 hafte" become ambiguous with candidates', () => {
    const res = parseInstruction(
      'paracetamol 500 mg ek goli subah khane ke baad 3 din aur 1 hafte',
    );
    expect(res.instruction.duration.status).toBe('ambiguous');
    expect(res.instruction.duration.value).toBeNull();
    expect(res.instruction.duration.candidates).toEqual([
      { amount: 3, unit: 'day' },
      { amount: 1, unit: 'week' },
    ]);
    expect(
      res.instruction.duration.candidateSpans!.map(([s, e]) => res.transcript.slice(s, e)),
    ).toEqual(['3 din', '1 hafte']);
    expect(res.warnings.some((w) => w.code === 'multiple_values')).toBe(true);
  });

  it('handles conflicting routes, strengths (without multiple_medicines), and spoken frequencies', () => {
    const routeRes = parseInstruction('drops 2 drops dono aankhon mein naak mein');
    expect(routeRes.instruction.route.status).toBe('ambiguous');
    expect(routeRes.instruction.route.value).toBeNull();
    expect(routeRes.instruction.route.candidates).toEqual(['both_eyes', 'nose']);
    expect(routeRes.warnings.some((w) => w.code === 'multiple_values')).toBe(true);

    const strengthRes = parseInstruction('paracetamol 500 mg aur 650 mg ek tablet');
    expect(strengthRes.instruction.strength.status).toBe('ambiguous');
    expect(strengthRes.instruction.strength.value).toBeNull();
    expect(strengthRes.instruction.strength.candidates).toEqual([
      { amount: 500, unit: 'mg' },
      { amount: 650, unit: 'mg' },
    ]);
    expect(strengthRes.warnings.some((w) => w.code === 'multiple_values')).toBe(true);
    // No medicine name before the second strength -> must NOT emit multiple_medicines
    expect(strengthRes.warnings.some((w) => w.code === 'multiple_medicines')).toBe(false);

    const freqRes = parseInstruction('paracetamol ek tablet do baar aur teen baar');
    expect(freqRes.instruction.frequency.status).toBe('ambiguous');
    expect(freqRes.instruction.frequency.value).toBeNull();
    expect(freqRes.instruction.frequency.candidates).toEqual([
      { kind: 'times_per_day', n: 2 },
      { kind: 'times_per_day', n: 3 },
    ]);
    expect(freqRes.warnings.some((w) => w.code === 'multiple_values')).toBe(true);
  });

  it('negative cases: identical repeats and single values do NOT trigger multiple_values or multiple_medicines', () => {
    const res = parseInstruction(
      'paracetamol 500 mg aur 500 mg subah ek tablet shaam ek tablet 5 din aur 5 din dono aankhon mein dono aankhon mein BD aur do baar',
    );
    expect(res.instruction.strength.status).toBe('ok');
    expect(res.instruction.strength.value).toEqual({ amount: 500, unit: 'mg' });
    expect(res.instruction.dose.status).toBe('ok');
    expect(res.instruction.dose.value).toEqual({ amount: 1, form: 'tablet' });
    expect(res.instruction.duration.status).toBe('ok');
    expect(res.instruction.duration.value).toEqual({ amount: 5, unit: 'day' });
    expect(res.instruction.route.status).toBe('ok');
    expect(res.instruction.route.value).toBe('both_eyes');
    expect(res.instruction.frequency.status).toBe('ok');
    expect(res.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 2 });
    expect(res.warnings.some((w) => w.code === 'multiple_values')).toBe(false);
    expect(res.warnings.some((w) => w.code === 'multiple_medicines')).toBe(false);
  });
});

describe('Task 2: dictionary gaps & 1-0-1 / 1-1-1-1 notation', () => {
  it('parses "aadhi goli" and "aadhee goli" as 0.5 tablet', () => {
    const r1 = parseInstruction('Paracetamol aadhi goli subah');
    expect(r1.instruction.dose.value).toEqual({ amount: 0.5, form: 'tablet' });

    const r2 = parseInstruction('Paracetamol aadhee goli raat ko');
    expect(r2.instruction.dose.value).toEqual({ amount: 0.5, form: 'tablet' });
  });

  it('parses "dard hone par", "bukhar hone par", and "dard ho to" as as_needed', () => {
    for (const phrase of ['dard hone par', 'bukhar hone par', 'dard ho to']) {
      const res = parseInstruction(`Paracetamol 500 mg ek goli ${phrase}`);
      expect(res.instruction.frequency.value).toEqual({ kind: 'as_needed' });
    }
  });

  it('parses "paani ke saath" / "pani ke sath" as extra phrase with_water', () => {
    const r1 = parseInstruction('Paracetamol 500 mg ek tablet paani ke saath');
    expect(r1.instruction.extra.value?.phrases).toContain('with_water');

    const r2 = parseInstruction('Paracetamol 500 mg ek tablet pani ke sath');
    expect(r2.instruction.extra.value?.phrases).toContain('with_water');
  });

  it('parses 3-part and 4-part 0/1/2 dosing notation as derived times (D5) + D1 frequency', () => {
    const r101 = parseInstruction('Paracetamol 500 mg 1-0-1');
    expect(r101.instruction.times.value).toEqual(['morning', 'night']);
    expect(r101.instruction.times.origin).toBe('derived');
    expect(r101.instruction.times.ruleId).toBe('D5');
    expect(r101.instruction.times.note).toBe('derived from 1-0-1 notation');
    expect(r101.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 2 });
    expect(r101.instruction.frequency.origin).toBe('derived');
    expect(r101.instruction.frequency.ruleId).toBe('D1');
    expect(r101.instruction.dose.status).toBe('missing'); // no dose form spoken

    const r111 = parseInstruction('Amoxicillin 500 mg 1-1-1');
    expect(r111.instruction.times.value).toEqual(['morning', 'afternoon', 'night']);
    expect(r111.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 3 });

    const r001 = parseInstruction('Atorvastatin 10 mg 0-0-1');
    expect(r001.instruction.times.value).toEqual(['night']);
    expect(r001.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 1 });

    const r100 = parseInstruction('Pantoprazole 40 mg 1-0-0');
    expect(r100.instruction.times.value).toEqual(['morning']);
    expect(r100.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 1 });

    const r4 = parseInstruction('Paracetamol 500 mg 1-1-1-1');
    expect(r4.instruction.times.value).toEqual(['morning', 'afternoon', 'evening', 'night']);
    expect(r4.instruction.frequency.value).toEqual({ kind: 'times_per_day', n: 4 });
  });

  it('marks dose ambiguous with candidate amounts for differing notation like 1-0-2 without inventing a form', () => {
    const rNoForm = parseInstruction('Paracetamol 500 mg 1-0-2');
    expect(rNoForm.instruction.times.value).toEqual(['morning', 'night']);
    expect(rNoForm.instruction.dose.status).toBe('ambiguous');
    expect(rNoForm.instruction.dose.value).toBeNull();
    expect(rNoForm.instruction.dose.candidates).toEqual([
      { amount: 1, form: null },
      { amount: 2, form: null },
    ]);

    const rWithForm = parseInstruction('Paracetamol 500 mg 1-0-2 tablet');
    expect(rWithForm.instruction.dose.status).toBe('ambiguous');
    expect(rWithForm.instruction.dose.candidates).toEqual([
      { amount: 1, form: 'tablet' },
      { amount: 2, form: 'tablet' },
    ]);
  });

  it('rejects invalid notation outside 0/1/2 or wrong part count (e.g. 1-0-3 or 1-0-1-0-1)', () => {
    const badDigit = parseInstruction('Paracetamol 1-0-3');
    expect(badDigit.instruction.times.status).toBe('missing');

    const badLength = parseInstruction('Paracetamol 1-0-1-0-1');
    expect(badLength.instruction.times.status).toBe('missing');
  });
});
