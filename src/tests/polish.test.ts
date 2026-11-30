import { describe, expect, it } from 'vitest';
import { parseInstruction } from '../services/instructionParser';
import { buildSessionTranscript, stripRepeatedPrefix } from '../services/speechRecognition';
import { createEmptyInstruction } from '../services/validation';
import type { ConfirmedSnapshot, LabelLanguage, MedicationInstruction } from '../types/medication';
import { buildSpokenLabel } from '../utils/labelText';

function snapshotOf(instruction: MedicationInstruction, labelLanguage: LabelLanguage): ConfirmedSnapshot {
  return { instruction, labelLanguage, acknowledged: [], hash: 'test', confirmedAt: 0 };
}

describe('buildSpokenLabel (read aloud)', () => {
  const demo = parseInstruction('Paracetamol 500 mg, ek tablet subah aur shaam, khane ke baad, paanch din.');

  it('reads every printed field in English', () => {
    const text = buildSpokenLabel(snapshotOf(demo.instruction, 'en'));
    expect(text).toContain('Paracetamol, 500 mg');
    expect(text).toContain('Dose: 1 tablet');
    expect(text).toContain('Morning and Evening');
    expect(text).toContain('Twice a day');
    expect(text).toContain('After food');
    expect(text).toContain('Duration: 5 days');
  });

  it('reads in Hindi and keeps the medicine name verbatim (S3)', () => {
    const text = buildSpokenLabel(snapshotOf(demo.instruction, 'hi'));
    expect(text.startsWith('Paracetamol, 500 mg')).toBe(true);
    expect(text).toContain('खुराक: 1 गोली');
    expect(text).toContain('सुबह और शाम');
    expect(text).toContain('खाने के बाद');
    expect(text).toContain('अवधि: 5 दिन');
  });

  it('speaks fractions as words', () => {
    const instruction = createEmptyInstruction();
    instruction.medicineName = { value: 'Cetirizine', status: 'ok', origin: 'manual' };
    instruction.dose = { value: { amount: 0.5, form: 'tablet' }, status: 'ok', origin: 'manual' };
    expect(buildSpokenLabel(snapshotOf(instruction, 'hi'))).toContain('आधी गोली');
    expect(buildSpokenLabel(snapshotOf(instruction, 'en'))).toContain('Dose: half a tablet');
  });

  it('skips missing fields instead of filling them (S6)', () => {
    const instruction = createEmptyInstruction();
    instruction.medicineName = { value: 'Paracetamol', status: 'ok', origin: 'manual' };
    expect(buildSpokenLabel(snapshotOf(instruction, 'en'))).toBe('Paracetamol.');
  });
});

describe('stripRepeatedPrefix (mobile speech dedupe)', () => {
  it('drops text the engine already sent', () => {
    expect(stripRepeatedPrefix('paracetamol', 'Paracetamol 500 mg')).toBe('500 mg');
    expect(stripRepeatedPrefix('paracetamol 500 mg', 'paracetamol 500 mg')).toBe('');
  });

  it('keeps genuinely new text', () => {
    expect(stripRepeatedPrefix('', 'ek tablet')).toBe('ek tablet');
    expect(stripRepeatedPrefix('paracetamol', 'subah shaam')).toBe('subah shaam');
    // "paracetamolx" is not a repeat of "paracetamol"
    expect(stripRepeatedPrefix('paracetamol', 'paracetamolx 500')).toBe('paracetamolx 500');
  });
});

describe('buildSessionTranscript (mobile)', () => {
  const list = (...texts: string[]) =>
    Object.assign(
      texts.map((t) => Object.assign([{ transcript: t }], { isFinal: false })),
      { length: texts.length },
    ) as unknown as Parameters<typeof buildSessionTranscript>[0];

  it('joins separate segments (iOS)', () => {
    expect(buildSessionTranscript(list('Paracetamol 500 mg', 'ek tablet subah aur shaam'))).toBe(
      'Paracetamol 500 mg ek tablet subah aur shaam',
    );
  });

  it('does not double cumulative segments (Android)', () => {
    expect(buildSessionTranscript(list('Paracetamol', 'Paracetamol 500 mg', 'Paracetamol 500 mg ek tablet'))).toBe(
      'Paracetamol 500 mg ek tablet',
    );
  });
});

describe('iPhone dictation: unit glued to the next number', () => {
  it('splits "mg1" into strength unit and dose', () => {
    for (const t of [
      'Paracetamol 500 mg1 tablet morning and evening after meals for 5 days',
      'Paracetamol 500mg1 tablet morning and evening after meals for 5 days',
    ]) {
      const { instruction } = parseInstruction(t);
      expect(instruction.medicineName.value).toBe('Paracetamol');
      expect(instruction.strength.value).toMatchObject({ amount: 500, unit: 'mg' });
      expect(instruction.dose.value).toMatchObject({ amount: 1, form: 'tablet' });
    }
  });

  it('leaves letter+digit medicine names verbatim (S3)', () => {
    expect(parseInstruction('Vitamin B12 500 mcg1 tablet').instruction.medicineName.value).toBe('Vitamin B12');
    expect(parseInstruction('Calcium D3 1 tablet').instruction.medicineName.value).toBe('Calcium D3');
  });
});
