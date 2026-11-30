export type Origin = 'spoken' | 'derived' | 'manual';

export type FieldStatus = 'ok' | 'missing' | 'ambiguous' | 'invalid';

export interface Field<T> {
  value: T | null;
  status: FieldStatus;
  origin?: Origin;
  span?: [start: number, end: number]; // offsets into the NFC-normalised transcript
  spans?: Array<[start: number, end: number]>; // all matched transcript spans (including repeats)
  ruleId?: string;                      // required when origin === 'derived', e.g. 'D1'
  note?: string;                        // human-readable reason shown in the UI
  candidates?: T[];                     // optional one-click choices when ambiguous
  candidateSpans?: Array<[start: number, end: number]>; // parallel spans for each candidate
}

export type StrengthUnit = 'mg' | 'mcg' | 'g' | 'IU' | 'percent';

export type DoseForm =
  | 'tablet'
  | 'capsule'
  | 'drop'
  | 'ml'
  | 'teaspoon'
  | 'tablespoon'
  | 'spoon' // size not stated
  | 'puff';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

export type FoodKey = 'before_food' | 'after_food' | 'with_food' | 'empty_stomach';

export type RouteKey = 'both_eyes' | 'right_eye' | 'left_eye' | 'both_ears' | 'nose' | 'skin';

export type PhraseKey = 'shake_well' | 'use_as_instructed' | 'with_water';

export interface StrengthValue {
  amount: number | null;
  unit: StrengthUnit | null;
  text?: string;
}

export interface DoseValue {
  amount: number; // may be 0.25, 0.5, 1.5 ...
  form: DoseForm | null;
}

export type FrequencyValue =
  | { kind: 'times_per_day'; n: number }
  | { kind: 'as_needed' };

export interface DurationValue {
  amount: number;
  unit: 'day' | 'week' | 'month';
}

export interface ExtraValue {
  phrases: PhraseKey[];
  customText?: string;
}

export interface WarningValue {
  customText: string;
}

export interface MedicationInstruction {
  medicineName: Field<string>;
  strength: Field<StrengthValue>;
  dose: Field<DoseValue>;
  route: Field<RouteKey>;
  frequency: Field<FrequencyValue>;
  times: Field<TimeOfDay[]>;
  food: Field<FoodKey>;
  duration: Field<DurationValue>;
  extra: Field<ExtraValue>;
  warning: Field<WarningValue>;
}

export interface ParseWarning {
  code: string;
  message: string;
  span?: [number, number];
}

export interface UnparsedToken {
  text: string;
  span: [number, number];
}

export interface ParseResult {
  transcript: string; // NFC-normalised, the coordinate system for spans
  instruction: MedicationInstruction;
  unparsed: UnparsedToken[];
  warnings: ParseWarning[];
}

export type WorkflowState =
  | 'draft'
  | 'needs_clarification'
  | 'ready_for_review'
  | 'confirmed'
  | 'print_requested';

export type PrintStatus =
  | 'not_requested'
  | 'dialog_requested'
  | 'dialog_closed'
  | 'unavailable';

export type LabelLanguage = 'hi' | 'en';

export type InterfaceLanguage = 'en' | 'hi';

export type SpeechLanguage = 'hi-IN' | 'en-IN';

export type LabelSize = '58mm' | '80mm';

export type TranscriptSource = 'speech' | 'typed' | 'demo';

export interface ConfirmedSnapshot {
  instruction: MedicationInstruction;
  labelLanguage: LabelLanguage;
  acknowledged: string[]; // e.g. ['dose:missing', 'frequency:ambiguous']
  hash: string;           // stable hash of everything above
  confirmedAt: number;
}

export interface RecentLabelEntry {
  id: string;
  snapshot: ConfirmedSnapshot;
  size: LabelSize;
}
