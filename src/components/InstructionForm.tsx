import type { FieldKey } from '../config/validation';
import { WARNING_OPTIONS } from '../data/warningOptions';
import {
  validateManualDose,
  validateManualDuration,
  validateManualFrequency,
  validateManualStrength,
} from '../services/validation';
import type {
  DoseForm,
  DoseValue,
  DurationValue,
  Field,
  FoodKey,
  FrequencyValue,
  MedicationInstruction,
  PhraseKey,
  RouteKey,
  StrengthUnit,
  StrengthValue,
  TimeOfDay,
  UnparsedToken,
} from '../types/medication';
import { FieldRow } from './FieldRow';

interface InstructionFormProps {
  instruction: MedicationInstruction;
  unparsed: UnparsedToken[];
  medicineAlternatives?: string[];
  onUpdateField: (field: FieldKey, value: Field<unknown>) => void;
  onHighlightSpan: (span: [number, number] | null) => void;
}

const DOSE_FORMS: { value: DoseForm; label: string }[] = [
  { value: 'tablet', label: 'tablet' },
  { value: 'capsule', label: 'capsule' },
  { value: 'drop', label: 'drop' },
  { value: 'ml', label: 'ml' },
  { value: 'teaspoon', label: 'teaspoon' },
  { value: 'tablespoon', label: 'tablespoon' },
  { value: 'spoon', label: 'spoon (size not stated)' },
  { value: 'puff', label: 'puff' },
];

const STRENGTH_UNITS: { value: StrengthUnit; label: string }[] = [
  { value: 'mg', label: 'mg' },
  { value: 'mcg', label: 'mcg' },
  { value: 'g', label: 'g' },
  { value: 'IU', label: 'IU' },
  { value: 'percent', label: '%' },
];

const TIME_OPTIONS: { value: TimeOfDay; label: string }[] = [
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
  { value: 'evening', label: 'Evening' },
  { value: 'night', label: 'Night' },
];

const FOOD_OPTIONS: { value: FoodKey; label: string }[] = [
  { value: 'before_food', label: 'Before food' },
  { value: 'after_food', label: 'After food' },
  { value: 'with_food', label: 'With food' },
  { value: 'empty_stomach', label: 'Empty stomach' },
];

const ROUTE_OPTIONS: { value: RouteKey; label: string }[] = [
  { value: 'both_eyes', label: 'In both eyes' },
  { value: 'right_eye', label: 'In the right eye' },
  { value: 'left_eye', label: 'In the left eye' },
  { value: 'both_ears', label: 'In both ears' },
  { value: 'nose', label: 'In the nose' },
  { value: 'skin', label: 'Apply on the skin' },
];

const EXTRA_PHRASE_OPTIONS: { value: PhraseKey; label: string }[] = [
  { value: 'shake_well', label: 'Shake well before use' },
  { value: 'use_as_instructed', label: 'Use only as instructed' },
  { value: 'with_water', label: 'Take with water' },
];

export function InstructionForm({
  instruction,
  unparsed,
  medicineAlternatives = [],
  onUpdateField,
  onHighlightSpan,
}: InstructionFormProps) {
  const handleMedicineNameChange = (raw: string) => {
    const trimmed = raw;
    if (!trimmed.trim()) {
      onUpdateField('medicineName', {
        value: null,
        status: 'missing',
        origin: 'manual',
        note: 'Enter the medicine name.',
      });
      return;
    }
    onUpdateField('medicineName', {
      value: trimmed,
      status: 'ok',
      origin: 'manual',
    });
  };

  const handleStrengthChange = (patch: Partial<StrengthValue>) => {
    const current = instruction.strength.value ?? { amount: null, unit: null };
    const next: StrengthValue = { ...current, ...patch };
    const hasAnything =
      next.amount !== null || next.unit !== null || Boolean(next.text?.trim());
    if (!hasAnything) {
      onUpdateField('strength', {
        value: null,
        status: 'missing',
        origin: 'manual',
      });
      return;
    }
    const validation = validateManualStrength(next);
    onUpdateField('strength', {
      value: next,
      status: validation.status,
      origin: 'manual',
      note: validation.note,
    });
  };

  const handleDoseChange = (amountRaw: string, formRaw: DoseForm | '') => {
    if (!amountRaw.trim() && !formRaw) {
      onUpdateField('dose', { value: null, status: 'missing', origin: 'manual' });
      return;
    }
    const parsedAmount = Number(amountRaw);
    const form: DoseForm | null = formRaw || null;
    if (!amountRaw.trim()) {
      onUpdateField('dose', {
        value: null,
        status: 'invalid',
        origin: 'manual',
        note: 'Enter a number greater than zero.',
      });
      return;
    }
    const next: DoseValue = { amount: parsedAmount, form };
    const validation = validateManualDose(next);
    onUpdateField('dose', {
      value: next,
      status: validation.status,
      origin: 'manual',
      note: validation.note,
    });
  };

  const handleFrequencyChange = (kind: 'none' | 'times_per_day' | 'as_needed', nRaw?: string) => {
    if (kind === 'none') {
      onUpdateField('frequency', { value: null, status: 'missing', origin: 'manual' });
      return;
    }
    if (kind === 'as_needed') {
      onUpdateField('frequency', {
        value: { kind: 'as_needed' },
        status: 'ok',
        origin: 'manual',
      });
      return;
    }
    const n = Number(nRaw ?? '');
    if (nRaw !== undefined && !nRaw.trim()) {
      onUpdateField('frequency', {
        value: null,
        status: 'invalid',
        origin: 'manual',
        note: 'Enter a number greater than zero.',
      });
      return;
    }
    const next: FrequencyValue = { kind: 'times_per_day', n: Number.isNaN(n) ? 0 : n };
    const validation = validateManualFrequency(next);
    onUpdateField('frequency', {
      value: next,
      status: validation.status,
      origin: 'manual',
      note: validation.note,
    });
  };

  const handleToggleTime = (time: TimeOfDay) => {
    const current = instruction.times.value ?? [];
    const exists = current.includes(time);
    const next = exists ? current.filter((t) => t !== time) : [...current, time];
    if (next.length === 0) {
      onUpdateField('times', { value: null, status: 'missing', origin: 'manual' });
      return;
    }
    onUpdateField('times', {
      value: next,
      status: 'ok',
      origin: 'manual',
    });
  };

  const handleFoodChange = (food: FoodKey | '') => {
    if (!food) {
      onUpdateField('food', { value: null, status: 'missing', origin: 'manual' });
      return;
    }
    onUpdateField('food', {
      value: food,
      status: 'ok',
      origin: 'manual',
    });
  };

  const handleDurationChange = (amountRaw: string, unit: DurationValue['unit']) => {
    if (!amountRaw.trim()) {
      onUpdateField('duration', { value: null, status: 'missing', origin: 'manual' });
      return;
    }
    const amount = Number(amountRaw);
    const next: DurationValue = { amount, unit };
    const validation = validateManualDuration(next);
    onUpdateField('duration', {
      value: next,
      status: validation.status,
      origin: 'manual',
      note: validation.note,
    });
  };

  const handleRouteChange = (route: RouteKey | '') => {
    if (!route) {
      onUpdateField('route', { value: null, status: 'missing', origin: 'manual' });
      return;
    }
    onUpdateField('route', {
      value: route,
      status: 'ok',
      origin: 'manual',
    });
  };

  const handleExtraToggle = (phrase: PhraseKey) => {
    const current = instruction.extra.value ?? { phrases: [] };
    const exists = current.phrases.includes(phrase);
    const phrases = exists
      ? current.phrases.filter((p) => p !== phrase)
      : [...current.phrases, phrase];
    if (phrases.length === 0 && !current.customText?.trim()) {
      onUpdateField('extra', { value: null, status: 'missing', origin: 'manual' });
      return;
    }
    onUpdateField('extra', {
      value: { ...current, phrases },
      status: 'ok',
      origin: 'manual',
    });
  };

  const handleExtraCustomText = (customText: string) => {
    const current = instruction.extra.value ?? { phrases: [] };
    if (current.phrases.length === 0 && !customText.trim()) {
      onUpdateField('extra', { value: null, status: 'missing', origin: 'manual' });
      return;
    }
    onUpdateField('extra', {
      value: { ...current, customText },
      status: 'ok',
      origin: 'manual',
    });
  };

  const handleWarningChange = (customText: string) => {
    if (!customText.trim()) {
      onUpdateField('warning', { value: null, status: 'missing', origin: 'manual' });
      return;
    }
    onUpdateField('warning', {
      value: { customText },
      status: 'ok',
      origin: 'manual',
    });
  };

  const strengthCandidates = (instruction.strength.candidates ?? []).map((cand, idx) => ({
    label: cand.text
      ? cand.text
      : `${cand.amount ?? '?'} ${cand.unit ?? '(unit not stated)'}`,
    value: cand,
    span: instruction.strength.candidateSpans?.[idx],
  }));

  const doseCandidates = (instruction.dose.candidates ?? []).map((cand, idx) => ({
    label: cand.form ? `${cand.amount} ${cand.form}` : `${cand.amount} (select form)`,
    value: cand,
    span: instruction.dose.candidateSpans?.[idx],
  }));

  const frequencyCandidates = (instruction.frequency.candidates ?? []).map((cand, idx) => ({
    label: cand.kind === 'as_needed' ? 'When needed (SOS)' : `${cand.n} per day`,
    value: cand,
    span: instruction.frequency.candidateSpans?.[idx],
  }));

  const foodCandidates = (instruction.food.candidates ?? []).map((cand, idx) => ({
    label: FOOD_OPTIONS.find((f) => f.value === cand)?.label ?? cand,
    value: cand,
    span: instruction.food.candidateSpans?.[idx],
  }));

  const durationCandidates = (instruction.duration.candidates ?? []).map((cand, idx) => ({
    label: `${cand.amount} ${cand.unit}${cand.amount === 1 ? '' : 's'}`,
    value: cand,
    span: instruction.duration.candidateSpans?.[idx],
  }));

  const routeCandidates = (instruction.route.candidates ?? []).map((cand, idx) => ({
    label: ROUTE_OPTIONS.find((r) => r.value === cand)?.label ?? cand,
    value: cand,
    span: instruction.route.candidateSpans?.[idx],
  }));

  return (
    <div className="space-y-3">
      {/* Medicine Name */}
      <FieldRow
        id="medicineName"
        label="Medicine name (exact as spoken / typed)"
        htmlFor="input-medicine-name"
        status={instruction.medicineName.status}
        origin={instruction.medicineName.origin}
        note={instruction.medicineName.note}
        span={instruction.medicineName.span}
        onHighlightSpan={onHighlightSpan}
      >
        <input
          id="input-medicine-name"
          type="text"
          value={instruction.medicineName.value ?? ''}
          onChange={(e) => handleMedicineNameChange(e.target.value)}
          placeholder="e.g. Paracetamol or पैरासिटामोल"
          className="dp-touch w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-[20px] font-semibold text-[var(--text)]"
        />
        {(() => {
          const otherAlts = medicineAlternatives.filter(
            (alt) => alt.trim() && alt !== instruction.medicineName.value,
          );
          if (otherAlts.length === 0) return null;
          return (
            <div
              className="mt-2 flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Other spoken drug alternatives"
            >
              <span className="text-xs font-medium text-[var(--muted)]">Heard alternatives:</span>
              {otherAlts.map((alt) => (
                <button
                  key={alt}
                  type="button"
                  onClick={() =>
                    onUpdateField('medicineName', {
                      value: alt,
                      status: 'ok',
                      origin: 'manual',
                      note: 'chosen from speech alternatives',
                    })
                  }
                  className="dp-touch rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--navy)] transition-colors hover:border-[var(--brand)] hover:bg-[var(--ok-bg)] hover:text-[var(--brand)]"
                >
                  {alt}
                </button>
              ))}
            </div>
          );
        })()}
      </FieldRow>

      {/* Strength */}
      <FieldRow
        id="strength"
        label="Strength"
        htmlFor="input-strength-amount"
        status={instruction.strength.status}
        origin={instruction.strength.origin}
        note={instruction.strength.note}
        span={instruction.strength.span}
        candidates={strengthCandidates}
        onSelectCandidate={(val, selectedSpan) => {
          const validation = validateManualStrength(val);
          onUpdateField('strength', {
            value: val,
            status: validation.status,
            origin: 'manual',
            span: selectedSpan,
            spans: instruction.strength.spans,
            note: validation.note,
          });
        }}
        onHighlightSpan={onHighlightSpan}
      >
        <div className="flex flex-wrap items-center gap-2">
          <input
            id="input-strength-amount"
            type="number"
            min="0"
            step="any"
            aria-label="Strength amount"
            value={instruction.strength.value?.amount ?? ''}
            onChange={(e) => {
              const raw = e.target.value;
              handleStrengthChange({ amount: raw === '' ? null : Number(raw) });
            }}
            placeholder="500"
            className="dp-touch w-32 rounded-md border border-[var(--border)] bg-white px-3 py-1.5 text-[28px] font-bold text-[var(--text)]"
          />
          <select
            id="input-strength-unit"
            aria-label="Strength unit"
            value={instruction.strength.value?.unit ?? ''}
            onChange={(e) =>
              handleStrengthChange({
                unit: (e.target.value || null) as StrengthUnit | null,
              })
            }
            className="dp-touch rounded-md border border-[var(--border)] bg-white px-3 py-2 text-[20px] text-[var(--text)]"
          >
            <option value="">Unit not stated</option>
            {STRENGTH_UNITS.map((u) => (
              <option key={u.value} value={u.value}>
                {u.label}
              </option>
            ))}
          </select>
          <input
            id="input-strength-text"
            type="text"
            aria-label="Concentration or custom strength text"
            value={instruction.strength.value?.text ?? ''}
            onChange={(e) => handleStrengthChange({ text: e.target.value })}
            placeholder="or e.g. 250 mg/5 ml"
            className="dp-touch min-w-[180px] flex-1 rounded-md border border-[var(--border)] bg-white px-3 py-2 text-[16px] text-[var(--text)]"
          />
        </div>
      </FieldRow>

      {/* Dose */}
      <FieldRow
        id="dose"
        label="Dose"
        htmlFor="input-dose-amount"
        status={instruction.dose.status}
        origin={instruction.dose.origin}
        note={instruction.dose.note}
        span={instruction.dose.span}
        candidates={doseCandidates}
        onSelectCandidate={(val, selectedSpan) => {
          const validation = validateManualDose(val);
          onUpdateField('dose', {
            value: val,
            status: validation.status,
            origin: 'manual',
            span: selectedSpan,
            spans: instruction.dose.spans,
            note: validation.note,
          });
        }}
        onHighlightSpan={onHighlightSpan}
      >
        <div className="flex flex-wrap items-center gap-2">
          <input
            id="input-dose-amount"
            type="number"
            min="0"
            step="any"
            aria-label="Dose amount"
            value={instruction.dose.value?.amount ?? ''}
            onChange={(e) =>
              handleDoseChange(
                e.target.value,
                instruction.dose.value?.form ?? '',
              )
            }
            placeholder="1"
            className="dp-touch w-28 rounded-md border border-[var(--border)] bg-white px-3 py-1.5 text-[28px] font-bold text-[var(--text)]"
          />
          <select
            id="input-dose-form"
            aria-label="Dose form"
            value={instruction.dose.value?.form ?? ''}
            onChange={(e) =>
              handleDoseChange(
                String(instruction.dose.value?.amount ?? ''),
                e.target.value as DoseForm | '',
              )
            }
            className="dp-touch flex-1 rounded-md border border-[var(--border)] bg-white px-3 py-2 text-[20px] text-[var(--text)]"
          >
            <option value="">Select form</option>
            {DOSE_FORMS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
      </FieldRow>

      {/* Frequency */}
      <FieldRow
        id="frequency"
        label="Frequency"
        htmlFor="input-frequency-n"
        status={instruction.frequency.status}
        origin={instruction.frequency.origin}
        ruleId={instruction.frequency.ruleId}
        note={instruction.frequency.note}
        span={instruction.frequency.span}
        candidates={frequencyCandidates}
        onSelectCandidate={(val, selectedSpan) => {
          const validation = validateManualFrequency(val);
          onUpdateField('frequency', {
            value: val,
            status: validation.status,
            origin: 'manual',
            span: selectedSpan,
            spans: instruction.frequency.spans,
            note: validation.note,
          });
        }}
        onHighlightSpan={onHighlightSpan}
      >
        <div className="flex flex-wrap items-center gap-2">
          <input
            id="input-frequency-n"
            type="number"
            min="1"
            step="1"
            aria-label="Times per day"
            value={
              instruction.frequency.value?.kind === 'times_per_day'
                ? instruction.frequency.value.n
                : ''
            }
            onChange={(e) => {
              const raw = e.target.value;
              if (!raw) {
                handleFrequencyChange('none');
              } else {
                handleFrequencyChange('times_per_day', raw);
              }
            }}
            placeholder="2"
            className="dp-touch w-24 rounded-md border border-[var(--border)] bg-white px-3 py-2 text-[20px] font-semibold text-[var(--text)]"
          />
          <span className="text-sm font-medium text-[var(--muted)]">times per day</span>
          <button
            type="button"
            onClick={() =>
              handleFrequencyChange(
                instruction.frequency.value?.kind === 'as_needed' ? 'none' : 'as_needed',
              )
            }
            aria-pressed={instruction.frequency.value?.kind === 'as_needed'}
            className={`dp-touch rounded-md border px-3 py-2 text-sm font-semibold ${
              instruction.frequency.value?.kind === 'as_needed'
                ? 'border-[var(--brand)] bg-[var(--brand)] text-white'
                : 'border-[var(--border)] bg-white text-[var(--text)] hover:bg-[var(--bg)]'
            }`}
          >
            When needed (SOS)
          </button>
        </div>
      </FieldRow>

      {/* Times */}
      <FieldRow
        id="times"
        label="Times of day"
        status={instruction.times.status}
        origin={instruction.times.origin}
        note={instruction.times.note}
        span={instruction.times.span}
        onHighlightSpan={onHighlightSpan}
      >
        <div className="flex flex-wrap gap-2">
          {TIME_OPTIONS.map((t) => {
            const checked = (instruction.times.value ?? []).includes(t.value);
            return (
              <label
                key={t.value}
                className={`dp-touch inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold ${
                  checked
                    ? 'border-[var(--brand)] bg-[var(--ok-bg)] text-[var(--brand)]'
                    : 'border-[var(--border)] bg-white text-[var(--text)]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => handleToggleTime(t.value)}
                  className="h-4 w-4 accent-[var(--brand)]"
                />
                <span>{t.label}</span>
              </label>
            );
          })}
        </div>
      </FieldRow>

      {/* Food */}
      <FieldRow
        id="food"
        label="Food timing"
        status={instruction.food.status}
        origin={instruction.food.origin}
        note={instruction.food.note}
        span={instruction.food.span}
        candidates={foodCandidates}
        onSelectCandidate={(val, selectedSpan) => {
          onUpdateField('food', {
            value: val,
            status: 'ok',
            origin: 'manual',
            span: selectedSpan,
            spans: instruction.food.spans,
          });
        }}
        onHighlightSpan={onHighlightSpan}
      >
        <div className="flex flex-wrap gap-2">
          {FOOD_OPTIONS.map((opt) => {
            const selected = instruction.food.value === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={selected}
                onClick={() => handleFoodChange(selected ? '' : opt.value)}
                className={`dp-touch rounded-md border px-3 py-2 text-sm font-semibold ${
                  selected
                    ? 'border-[var(--brand)] bg-[var(--brand)] text-white'
                    : 'border-[var(--border)] bg-white text-[var(--text)] hover:bg-[var(--bg)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </FieldRow>

      {/* Duration & Route paired on wider screens */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Duration */}
        <FieldRow
          id="duration"
          label="Duration"
          htmlFor="input-duration-amount"
          status={instruction.duration.status}
          origin={instruction.duration.origin}
          note={instruction.duration.note}
          span={instruction.duration.span}
          candidates={durationCandidates}
          onSelectCandidate={(val, selectedSpan) => {
            const validation = validateManualDuration(val);
            onUpdateField('duration', {
              value: val,
              status: validation.status,
              origin: 'manual',
              span: selectedSpan,
              spans: instruction.duration.spans,
              note: validation.note,
            });
          }}
          onHighlightSpan={onHighlightSpan}
        >
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="input-duration-amount"
              type="number"
              min="1"
              step="1"
              aria-label="Duration amount"
              value={instruction.duration.value?.amount ?? ''}
              onChange={(e) =>
                handleDurationChange(
                  e.target.value,
                  instruction.duration.value?.unit ?? 'day',
                )
              }
              placeholder="5"
              className="dp-touch w-24 rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[20px] font-semibold tabular-nums text-[var(--text)]"
            />
            <select
              id="input-duration-unit"
              aria-label="Duration unit"
              value={instruction.duration.value?.unit ?? 'day'}
              onChange={(e) =>
                handleDurationChange(
                  String(instruction.duration.value?.amount ?? ''),
                  e.target.value as DurationValue['unit'],
                )
              }
              className="dp-touch flex-1 rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[18px] text-[var(--text)]"
            >
              <option value="day">days</option>
              <option value="week">weeks</option>
              <option value="month">months</option>
            </select>
          </div>
        </FieldRow>

        {/* Route */}
        <FieldRow
          id="route"
          label="Route (if specified)"
          htmlFor="input-route"
          status={instruction.route.status}
          origin={instruction.route.origin}
          note={instruction.route.note}
          span={instruction.route.span}
          candidates={routeCandidates}
          onSelectCandidate={(val, selectedSpan) => {
            onUpdateField('route', {
              value: val,
              status: 'ok',
              origin: 'manual',
              span: selectedSpan,
              spans: instruction.route.spans,
            });
          }}
          onHighlightSpan={onHighlightSpan}
        >
          <select
            id="input-route"
            value={instruction.route.value ?? ''}
            onChange={(e) => handleRouteChange(e.target.value as RouteKey | '')}
            className="dp-touch w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[18px] text-[var(--text)]"
          >
            <option value="">Not specified</option>
            {ROUTE_OPTIONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </FieldRow>
      </div>

      {/* Extra */}
      <FieldRow
        id="extra"
        label="Extra instructions"
        htmlFor="input-extra-custom"
        status={instruction.extra.status}
        origin={instruction.extra.origin}
        note={instruction.extra.note}
        span={instruction.extra.span}
        onHighlightSpan={onHighlightSpan}
      >
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {EXTRA_PHRASE_OPTIONS.map((p) => {
              const checked = (instruction.extra.value?.phrases ?? []).includes(p.value);
              return (
                <label
                  key={p.value}
                  className={`dp-touch inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold ${
                    checked
                      ? 'border-[var(--brand)] bg-[var(--ok-bg)] text-[var(--brand)]'
                      : 'border-[var(--border)] bg-white text-[var(--text)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleExtraToggle(p.value)}
                    className="h-4 w-4 accent-[var(--brand)]"
                  />
                  <span>{p.label}</span>
                </label>
              );
            })}
          </div>
          <input
            id="input-extra-custom"
            type="text"
            value={instruction.extra.value?.customText ?? ''}
            onChange={(e) => handleExtraCustomText(e.target.value)}
            placeholder="Other pharmacist-entered instruction (printed verbatim)"
            className="dp-touch w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-[16px] text-[var(--text)]"
          />
        </div>
      </FieldRow>

      {/* Warning */}
      <FieldRow
        id="warning"
        label="Warning (never preselected)"
        htmlFor="input-warning"
        status={instruction.warning.status}
        origin={instruction.warning.origin}
        note={instruction.warning.note}
      >
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {WARNING_OPTIONS.map((opt) => {
              const selected = instruction.warning.value?.customText === opt.en;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleWarningChange(selected ? '' : opt.en)}
                  className={`dp-touch rounded-md border px-3 py-1.5 text-xs font-semibold ${
                    selected
                      ? 'border-[var(--brand)] bg-[var(--brand)] text-white'
                      : 'border-[var(--border)] bg-white text-[var(--text)] hover:bg-[var(--bg)]'
                  }`}
                >
                  {opt.en}
                </button>
              );
            })}
          </div>
          <input
            id="input-warning"
            type="text"
            value={instruction.warning.value?.customText ?? ''}
            onChange={(e) => handleWarningChange(e.target.value)}
            placeholder="Or type custom warning text"
            className="dp-touch w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-[16px] text-[var(--text)]"
          />
        </div>
      </FieldRow>

      {/* Unparsed text */}
      {unparsed.length > 0 && (
        <div
          role="region"
          aria-label="Unparsed transcript text"
          className="rounded-lg border border-[#E79A6B] bg-[#FFF9F4] p-3 text-sm"
        >
          <div className="font-semibold text-[var(--ambiguous-text)]">
            Unparsed text (ignored by parser — check nothing important was missed):
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {unparsed.map((tok, i) => (
              <span
                key={i}
                onMouseEnter={() => onHighlightSpan(tok.span)}
                onMouseLeave={() => onHighlightSpan(null)}
                className="rounded border border-[#E79A6B] bg-white px-2 py-0.5 text-sm font-medium text-[var(--text)]"
              >
                {tok.text}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
