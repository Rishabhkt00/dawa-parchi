import type { MedicationInstruction } from '../types/medication';

export type Level = 'block' | 'acknowledge' | 'optional';

export type FieldKey = keyof MedicationInstruction;

export const VALIDATION: Record<FieldKey, Record<'missing' | 'ambiguous' | 'invalid', Level>> = {
  medicineName: { missing: 'block',       ambiguous: 'block',       invalid: 'block' },
  strength:     { missing: 'optional',    ambiguous: 'acknowledge', invalid: 'block' },
  dose:         { missing: 'acknowledge', ambiguous: 'acknowledge', invalid: 'block' },
  frequency:    { missing: 'acknowledge', ambiguous: 'acknowledge', invalid: 'block' },
  route:        { missing: 'optional',    ambiguous: 'acknowledge', invalid: 'block' },
  times:        { missing: 'optional',    ambiguous: 'acknowledge', invalid: 'block' },
  food:         { missing: 'optional',    ambiguous: 'acknowledge', invalid: 'block' },
  duration:     { missing: 'optional',    ambiguous: 'acknowledge', invalid: 'block' },
  extra:        { missing: 'optional',    ambiguous: 'acknowledge', invalid: 'block' },
  warning:      { missing: 'optional',    ambiguous: 'acknowledge', invalid: 'block' },
} as const;

export const SANITY_LIMITS = {
  strengthAmountMax: 100000,
  doseAmountMax: 100,
  frequencyTimesPerDayMax: 12,
  durationDaysMax: 365,
} as const;
