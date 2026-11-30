import { SANITY_LIMITS, VALIDATION, type FieldKey, type Level } from '../config/validation';
import type {
  DoseValue,
  DurationValue,
  Field,
  FrequencyValue,
  MedicationInstruction,
  StrengthValue,
} from '../types/medication';

export function createMissingField<T>(): Field<T> {
  return {
    value: null,
    status: 'missing',
  };
}

export function createEmptyInstruction(): MedicationInstruction {
  return {
    medicineName: createMissingField(),
    strength: createMissingField(),
    dose: createMissingField(),
    route: createMissingField(),
    frequency: createMissingField(),
    times: createMissingField(),
    food: createMissingField(),
    duration: createMissingField(),
    extra: createMissingField(),
    warning: createMissingField(),
  };
}

export interface UnresolvedItem {
  field: FieldKey;
  status: 'missing' | 'ambiguous' | 'invalid';
  key: string; // `${field}:${status}`
  level: Level;
  note?: string;
}

export function validateManualStrength(
  value: StrengthValue | null,
): Pick<Field<StrengthValue>, 'status' | 'note'> {
  if (!value || (value.amount === null && !value.text?.trim())) {
    return { status: 'missing' };
  }
  if (value.text?.trim() && value.amount === null) {
    return { status: 'ok' };
  }
  if (value.amount !== null) {
    if (!Number.isFinite(value.amount) || value.amount <= 0) {
      return { status: 'invalid', note: 'Enter a number greater than zero.' };
    }
    if (value.amount > SANITY_LIMITS.strengthAmountMax) {
      return { status: 'ambiguous', note: 'unusually large, please check' };
    }
    if (!value.unit && !value.text?.trim()) {
      return { status: 'ambiguous', note: 'unit not stated' };
    }
  }
  return { status: 'ok' };
}

export function validateManualDose(
  value: DoseValue | null,
): Pick<Field<DoseValue>, 'status' | 'note'> {
  if (!value) {
    return { status: 'missing' };
  }
  if (!Number.isFinite(value.amount) || value.amount <= 0) {
    return { status: 'invalid', note: 'Enter a number greater than zero.' };
  }
  if (value.amount > SANITY_LIMITS.doseAmountMax) {
    return { status: 'ambiguous', note: 'unusually large, please check' };
  }
  if (!value.form) {
    return { status: 'ambiguous', note: 'dose form not stated, please select' };
  }
  if (value.form === 'spoon') {
    return {
      status: 'ambiguous',
      note: 'spoon size not stated (teaspoon or tablespoon)',
    };
  }
  return { status: 'ok' };
}

export function validateManualFrequency(
  value: FrequencyValue | null,
): Pick<Field<FrequencyValue>, 'status' | 'note'> {
  if (!value) {
    return { status: 'missing' };
  }
  if (value.kind === 'times_per_day') {
    if (!Number.isFinite(value.n) || value.n <= 0) {
      return { status: 'invalid', note: 'Enter a number greater than zero.' };
    }
    if (value.n > SANITY_LIMITS.frequencyTimesPerDayMax) {
      return { status: 'ambiguous', note: 'unusually large, please check' };
    }
  }
  return { status: 'ok' };
}

export function validateManualDuration(
  value: DurationValue | null,
): Pick<Field<DurationValue>, 'status' | 'note'> {
  if (!value) {
    return { status: 'missing' };
  }
  if (!Number.isFinite(value.amount) || value.amount <= 0) {
    return { status: 'invalid', note: 'Enter a number greater than zero.' };
  }
  const days =
    value.unit === 'day'
      ? value.amount
      : value.unit === 'week'
        ? value.amount * 7
        : value.amount * 30;
  if (days > SANITY_LIMITS.durationDaysMax) {
    return { status: 'ambiguous', note: 'unusually large, please check' };
  }
  return { status: 'ok' };
}

export function getValidationReport(
  instruction: MedicationInstruction,
  acknowledged: string[],
): {
  blocks: UnresolvedItem[];
  unacknowledged: UnresolvedItem[];
  allAcknowledgeItems: UnresolvedItem[];
  canConfirm: boolean;
} {
  const blocks: UnresolvedItem[] = [];
  const unacknowledged: UnresolvedItem[] = [];
  const allAcknowledgeItems: UnresolvedItem[] = [];

  const keys = Object.keys(VALIDATION) as FieldKey[];
  for (const field of keys) {
    const f = instruction[field];
    if (f.status === 'ok') continue;
    const status = f.status;
    const level = VALIDATION[field][status];
    const key = `${field}:${status}`;
    const item: UnresolvedItem = {
      field,
      status,
      key,
      level,
      note: f.note,
    };
    if (level === 'block') {
      blocks.push(item);
    } else if (level === 'acknowledge') {
      allAcknowledgeItems.push(item);
      if (!acknowledged.includes(key)) {
        unacknowledged.push(item);
      }
    }
  }

  return {
    blocks,
    unacknowledged,
    allAcknowledgeItems,
    canConfirm: blocks.length === 0 && unacknowledged.length === 0,
  };
}

export function pruneAcknowledged(
  instruction: MedicationInstruction,
  acknowledged: string[],
): string[] {
  const validKeys = new Set<string>();
  const keys = Object.keys(VALIDATION) as FieldKey[];
  for (const field of keys) {
    const status = instruction[field].status;
    if (status !== 'ok' && VALIDATION[field][status] === 'acknowledge') {
      validKeys.add(`${field}:${status}`);
    }
  }
  return acknowledged.filter((k) => validKeys.has(k));
}
