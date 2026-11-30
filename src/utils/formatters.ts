import type { DoseForm, DoseValue, DurationValue, FrequencyValue, TimeOfDay } from '../types/medication';

export function formatFraction(n: number): string {
  if (n === 0.25) return '¼';
  if (n === 0.5) return '½';
  if (n === 0.75) return '¾';
  if (n === 1.25) return '1¼';
  if (n === 1.5) return '1½';
  if (n === 1.75) return '1¾';
  if (n === 2.5) return '2½';
  if (Number.isInteger(n)) return String(n);
  return String(n);
}

export function formatDoseEn(dose: DoseValue): string {
  const amount = formatFraction(dose.amount);
  if (!dose.form) return amount;
  const form = formatFormEn(dose.amount, dose.form);
  return `${amount} ${form}`;
}

export function formatFormEn(amount: number, form: DoseForm): string {
  const plural = amount !== 1;
  switch (form) {
    case 'tablet': return plural ? 'tablets' : 'tablet';
    case 'capsule': return plural ? 'capsules' : 'capsule';
    case 'drop': return plural ? 'drops' : 'drop';
    case 'ml': return 'ml';
    case 'teaspoon': return plural ? 'teaspoons' : 'teaspoon';
    case 'tablespoon': return plural ? 'tablespoons' : 'tablespoon';
    case 'spoon': return plural ? 'spoons' : 'spoon';
    case 'puff': return plural ? 'puffs' : 'puff';
  }
}

// Hindi dose forms are invariable (no plural inflection)
export function formatFormHi(form: DoseForm): string {
  switch (form) {
    case 'tablet': return 'गोली';
    case 'capsule': return 'कैप्सूल';
    case 'drop': return 'बूँद';
    case 'ml': return 'मि.ली.';
    case 'teaspoon': return 'छोटा चम्मच';
    case 'tablespoon': return 'बड़ा चम्मच';
    case 'spoon': return 'चम्मच';
    case 'puff': return 'पफ';
  }
}

export function formatDoseHi(dose: DoseValue): string {
  const amount = formatFraction(dose.amount);
  if (!dose.form) return amount;
  const form = formatFormHi(dose.form);
  return `${amount} ${form}`;
}

export function formatFrequencyEn(freq: FrequencyValue): string {
  if (freq.kind === 'as_needed') return 'When needed';
  if (freq.n === 1) return 'Once a day';
  if (freq.n === 2) return 'Twice a day';
  return `${freq.n} times a day`;
}

export function formatFrequencyHi(freq: FrequencyValue): string {
  if (freq.kind === 'as_needed') return 'ज़रूरत पड़ने पर';
  if (freq.n === 1) return 'दिन में 1 बार';
  if (freq.n === 2) return 'दिन में 2 बार';
  return `दिन में ${freq.n} बार`;
}

export function formatTimesEn(times: TimeOfDay[]): string {
  const labels: Record<TimeOfDay, string> = {
    morning: 'Morning',
    afternoon: 'Afternoon',
    evening: 'Evening',
    night: 'Night',
  };
  return times.map((t) => labels[t]).join(' + ');
}

export function formatTimesHi(times: TimeOfDay[]): string {
  const labels: Record<TimeOfDay, string> = {
    morning: 'सुबह',
    afternoon: 'दोपहर',
    evening: 'शाम',
    night: 'रात',
  };
  return times.map((t) => labels[t]).join(' + ');
}

export function formatDurationEn(d: DurationValue): string {
  const { amount, unit } = d;
  if (unit === 'day') return amount === 1 ? '1 day' : `${amount} days`;
  if (unit === 'week') return amount === 1 ? '1 week' : `${amount} weeks`;
  return amount === 1 ? '1 month' : `${amount} months`;
}

export function formatDurationHi(d: DurationValue): string {
  const { amount, unit } = d;
  if (unit === 'day') return `${amount} दिन`;
  if (unit === 'week') return `${amount} सप्ताह`;
  return amount === 1 ? `${amount} महीना` : `${amount} महीने`;
}
