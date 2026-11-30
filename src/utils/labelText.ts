import type { ConfirmedSnapshot, DoseForm, FoodKey, RouteKey, TimeOfDay } from '../types/medication';
import {
  formatDurationEn,
  formatDurationHi,
  formatFormEn,
  formatFormHi,
  formatFrequencyEn,
  formatFrequencyHi,
} from './formatters';

/*
 * Shared label wording. Used by the printed <Label> and by the read-aloud text,
 * so the spoken version can never say anything the printed label does not (S1).
 */

export const FOOD_EN: Record<FoodKey, string> = {
  before_food: 'Before food',
  after_food: 'After food',
  with_food: 'With food',
  empty_stomach: 'Empty stomach',
};

export const FOOD_HI: Record<FoodKey, string> = {
  before_food: 'खाने से पहले',
  after_food: 'खाने के बाद',
  with_food: 'खाने के साथ',
  empty_stomach: 'खाली पेट',
};

export const TIME_EN: Record<TimeOfDay, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  night: 'Night',
};

export const TIME_HI: Record<TimeOfDay, string> = {
  morning: 'सुबह',
  afternoon: 'दोपहर',
  evening: 'शाम',
  night: 'रात',
};

export const ROUTE_EN: Record<RouteKey, string> = {
  both_eyes: 'In both eyes',
  right_eye: 'In the right eye',
  left_eye: 'In the left eye',
  both_ears: 'In both ears',
  nose: 'In the nose',
  skin: 'Apply on the skin',
};

export const ROUTE_HI: Record<RouteKey, string> = {
  both_eyes: 'दोनों आँखों में',
  right_eye: 'दाहिनी आँख में',
  left_eye: 'बाईं आँख में',
  both_ears: 'दोनों कानों में',
  nose: 'नाक में',
  skin: 'त्वचा पर लगाएं',
};

export const EXTRA_EN = {
  shake_well: 'Shake well before use',
  use_as_instructed: 'Use only as instructed',
  with_water: 'Take with water',
} as const;

export const EXTRA_HI = {
  shake_well: 'उपयोग से पहले अच्छी तरह हिलाएं',
  use_as_instructed: 'केवल निर्देशानुसार उपयोग करें',
  with_water: 'पानी के साथ लें', // TODO-review
} as const;

/** Fractions spoken as words; "½" is read badly (or skipped) by most TTS voices. */
function spokenAmountEn(n: number): string {
  if (n === 0.25) return 'a quarter';
  if (n === 0.5) return 'half';
  if (n === 0.75) return 'three quarters';
  if (n === 1.5) return 'one and a half';
  if (n === 2.5) return 'two and a half';
  return String(n);
}

function spokenDoseEn(n: number, form: DoseForm | null): string {
  if (!form) return spokenAmountEn(n);
  const one = formatFormEn(1, form);
  if (n === 0.25) return `a quarter of a ${one}`;
  if (n === 0.5) return `half a ${one}`;
  if (n === 0.75) return `three quarters of a ${one}`;
  const many = formatFormEn(n, form);
  if (n === 1.5) return `one and a half ${many}`;
  if (n === 2.5) return `two and a half ${many}`;
  return `${n} ${many}`;
}

function spokenAmountHi(n: number): string {
  if (n === 0.25) return 'चौथाई';
  if (n === 0.5) return 'आधी';
  if (n === 0.75) return 'पौनी';
  if (n === 1.5) return 'डेढ़';
  if (n === 2.5) return 'ढाई';
  return String(n);
}

function joinWords(items: string[], and: string): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${and} ${items[items.length - 1]}`;
}

/**
 * Builds the read-aloud text from a confirmed snapshot only.
 * Every sentence maps to a section of the printed label; missing fields are
 * skipped, never filled in (S6). The medicine name is passed through verbatim (S3).
 */
export function buildSpokenLabel(snapshot: ConfirmedSnapshot): string {
  const { instruction, labelLanguage } = snapshot;
  const isHi = labelLanguage === 'hi';
  const { medicineName, strength, dose, route, frequency, times, food, duration, extra, warning } =
    instruction;
  const parts: string[] = [];

  if (medicineName.value) {
    let strengthText: string | null = null;
    if (strength.value) {
      strengthText =
        strength.value.text ??
        (strength.value.amount !== null
          ? `${strength.value.amount}${strength.value.unit ? ` ${strength.value.unit}` : ''}`
          : null);
    }
    parts.push(strengthText ? `${medicineName.value}, ${strengthText}` : medicineName.value);
  }

  if (dose.value) {
    parts.push(
      isHi
        ? `खुराक: ${spokenAmountHi(dose.value.amount)}${dose.value.form ? ` ${formatFormHi(dose.value.form)}` : ''}`
        : `Dose: ${spokenDoseEn(dose.value.amount, dose.value.form)}`,
    );
  }

  if (times.value && times.value.length > 0) {
    parts.push(
      isHi
        ? joinWords(times.value.map((t) => TIME_HI[t]), 'और')
        : joinWords(times.value.map((t) => TIME_EN[t]), 'and'),
    );
  }

  if (frequency.value) {
    parts.push(isHi ? formatFrequencyHi(frequency.value) : formatFrequencyEn(frequency.value));
  }

  if (food.value) parts.push(isHi ? FOOD_HI[food.value] : FOOD_EN[food.value]);
  if (route.value) parts.push(isHi ? ROUTE_HI[route.value] : ROUTE_EN[route.value]);

  if (duration.value) {
    parts.push(
      isHi
        ? `अवधि: ${formatDurationHi(duration.value)}`
        : `Duration: ${formatDurationEn(duration.value)}`,
    );
  }

  if (extra.value) {
    const extraText = isHi ? EXTRA_HI : EXTRA_EN;
    if (extra.value.phrases.includes('shake_well')) parts.push(extraText.shake_well);
    if (extra.value.phrases.includes('use_as_instructed')) parts.push(extraText.use_as_instructed);
    if (extra.value.phrases.includes('with_water')) parts.push(extraText.with_water);
    if (extra.value.customText?.trim()) parts.push(extra.value.customText.trim());
  }

  if (warning.value?.customText?.trim()) parts.push(warning.value.customText.trim());

  return parts.map((p) => p.replace(/[.।]\s*$/, '')).join(isHi ? '। ' : '. ') + (isHi ? '।' : '.');
}
