import type {
  ConfirmedSnapshot,
  Field,
  LabelLanguage,
  MedicationInstruction,
} from '../types/medication';

function stripFieldForHash<T>(field: Field<T>) {
  return {
    value: field.value,
    status: field.status,
  };
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(',')}}`;
}

export function fnv1aHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function computeSnapshotHash(
  instruction: MedicationInstruction,
  labelLanguage: LabelLanguage,
  acknowledged: string[],
): string {
  const normalizedInstruction = {
    medicineName: stripFieldForHash(instruction.medicineName),
    strength: stripFieldForHash(instruction.strength),
    dose: stripFieldForHash(instruction.dose),
    route: stripFieldForHash(instruction.route),
    frequency: stripFieldForHash(instruction.frequency),
    times: stripFieldForHash(instruction.times),
    food: stripFieldForHash(instruction.food),
    duration: stripFieldForHash(instruction.duration),
    extra: stripFieldForHash(instruction.extra),
    warning: stripFieldForHash(instruction.warning),
  };

  const payload = stableStringify({
    instruction: normalizedInstruction,
    labelLanguage,
    acknowledged: [...acknowledged].sort(),
  });

  return fnv1aHash(payload);
}

export function createConfirmedSnapshot(
  instruction: MedicationInstruction,
  labelLanguage: LabelLanguage,
  acknowledged: string[],
  confirmedAt = Date.now(),
): ConfirmedSnapshot {
  const sortedAck = [...acknowledged].sort();
  const clonedInstruction = structuredClone(instruction);
  return {
    instruction: clonedInstruction,
    labelLanguage,
    acknowledged: sortedAck,
    hash: computeSnapshotHash(clonedInstruction, labelLanguage, sortedAck),
    confirmedAt,
  };
}
