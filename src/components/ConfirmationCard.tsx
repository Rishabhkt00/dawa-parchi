import { Check, Shield, XCircle } from 'lucide-react';
import type { FieldKey } from '../config/validation';
import { VALIDATION } from '../config/validation';
import { getValidationReport, type UnresolvedItem } from '../services/validation';
import type { ConfirmedSnapshot, MedicationInstruction } from '../types/medication';
import {
  formatDoseEn,
  formatDurationEn,
  formatFrequencyEn,
  formatTimesEn,
} from '../utils/formatters';

interface ConfirmationCardProps {
  instruction: MedicationInstruction;
  acknowledged: string[];
  snapshot: ConfirmedSnapshot | null;
  onToggleAck: (key: string) => void;
  onConfirm: () => void;
  onEditFromPreview: () => void;
}

function fieldLabel(field: FieldKey): string {
  const labels: Record<FieldKey, string> = {
    medicineName: 'Medicine',
    strength: 'Strength',
    dose: 'Dose',
    route: 'Route',
    frequency: 'Frequency',
    times: 'Times',
    food: 'Food timing',
    duration: 'Duration',
    extra: 'Extra instructions',
    warning: 'Warning',
  };
  return labels[field];
}

function fieldSummary(field: FieldKey, instruction: MedicationInstruction): string {
  switch (field) {
    case 'medicineName': return instruction.medicineName.value ?? '';
    case 'strength': {
      const sv = instruction.strength.value;
      if (!sv) return '';
      if (sv.text) return sv.text;
      return `${sv.amount ?? '?'} ${sv.unit ?? '(no unit)'}`;
    }
    case 'dose': {
      const dv = instruction.dose.value;
      return dv ? formatDoseEn(dv) : '';
    }
    case 'route': return instruction.route.value ?? '';
    case 'frequency': {
      const fv = instruction.frequency.value;
      return fv ? formatFrequencyEn(fv) : '';
    }
    case 'times': {
      const tv = instruction.times.value;
      return tv ? formatTimesEn(tv) : '';
    }
    case 'food': return instruction.food.value?.replace('_', ' ') ?? '';
    case 'duration': {
      const dur = instruction.duration.value;
      return dur ? formatDurationEn(dur) : '';
    }
    case 'extra': {
      const ev = instruction.extra.value;
      if (!ev) return '';
      const parts: string[] = [];
      if (ev.phrases.includes('shake_well')) parts.push('Shake well');
      if (ev.phrases.includes('use_as_instructed')) parts.push('As instructed');
      if (ev.phrases.includes('with_water')) parts.push('Take with water');
      if (ev.customText?.trim()) parts.push(ev.customText.trim());
      return parts.join(', ');
    }
    case 'warning': return instruction.warning.value?.customText ?? '';
  }
}

function AcknowledgeItem({
  item,
  instruction,
  acknowledged,
  onToggle,
}: {
  item: UnresolvedItem;
  instruction: MedicationInstruction;
  acknowledged: string[];
  onToggle: (key: string) => void;
}) {
  const isAcked = acknowledged.includes(item.key);
  const summary = fieldSummary(item.field, instruction);
  const label = fieldLabel(item.field);
  const statusText = item.status === 'ambiguous' ? 'unclear' : item.status;

  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${
        isAcked
          ? 'border-[var(--ok-text)] bg-[var(--ok-bg)]'
          : 'border-[#E79A6B] bg-[#FFF9F4]'
      }`}
    >
      <input
        type="checkbox"
        checked={isAcked}
        onChange={() => onToggle(item.key)}
        className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]"
        aria-label={`Acknowledge ${label} is ${statusText}`}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-bold text-[var(--navy)]">{label}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
              isAcked
                ? 'bg-[var(--ok-bg)] text-[var(--ok-text)]'
                : 'bg-[var(--ambiguous-bg)] text-[var(--ambiguous-text)]'
            }`}
          >
            {statusText}
          </span>
          {item.note && (
            <span className="text-xs text-[var(--muted)]">— {item.note}</span>
          )}
        </div>
        {summary && (
          <div className="mt-0.5 text-sm text-[var(--muted)]">{summary}</div>
        )}
        {!isAcked && (
          <div className="mt-1 text-xs font-medium text-[var(--ambiguous-text)]">
            Tick to acknowledge you have seen and accepted this.
          </div>
        )}
      </div>
    </label>
  );
}

export function ConfirmationCard({
  instruction,
  acknowledged,
  snapshot,
  onToggleAck,
  onConfirm,
  onEditFromPreview,
}: ConfirmationCardProps) {
  const report = getValidationReport(instruction, acknowledged);
  const isConfirmed = !!snapshot;

  // Build "Will print" list from ok and optional fields
  const willPrint: Array<{ label: string; value: string }> = [];
  const willNotPrint: string[] = [];

  const fieldKeys = Object.keys(VALIDATION) as FieldKey[];
  for (const field of fieldKeys) {
    const f = instruction[field];
    if (f.status === 'ok') {
      const val = fieldSummary(field, instruction);
      if (val) {
        willPrint.push({ label: fieldLabel(field), value: val });
      }
    } else {
      const level = VALIDATION[field][f.status];
      if (level === 'optional') {
        willNotPrint.push(fieldLabel(field));
      }
    }
  }

  if (isConfirmed) {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-[var(--ok-text)] bg-[var(--ok-bg)] px-4 py-3"
        >
          <Shield className="h-5 w-5 shrink-0 text-[var(--ok-text)]" aria-hidden="true" />
          <div>
            <div className="text-base font-bold text-[var(--ok-text)]">
              Confirmed by pharmacist
            </div>
            <div className="text-xs font-medium text-[var(--ok-text)] opacity-75">
              Label ready. This app does not verify clinical correctness.
            </div>
          </div>
        </div>

        <div className="dp-card p-4">
          <div className="mb-2.5 text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
            Will be printed
          </div>
          <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
            {willPrint.map(({ label, value }) => (
              <div key={label} className="flex flex-wrap items-baseline gap-x-2 rounded-md bg-[var(--surface)] px-2.5 py-1.5 text-sm">
                <dt className="font-semibold text-[var(--navy)]">{label}:</dt>
                <dd className="m-0 font-medium text-[var(--text)]">{value}</dd>
              </div>
            ))}
          </dl>
          {willNotPrint.length > 0 && (
            <div className="mt-2.5 text-xs text-[var(--muted)]">
              Not printed (not stated): {willNotPrint.join(', ')}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onEditFromPreview}
          className="dp-touch w-full rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg)]"
        >
          Edit instructions (will require re-confirmation)
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Blocks */}
      {report.blocks.length > 0 && (
        <div className="rounded-lg border border-[var(--invalid-text)] bg-[var(--invalid-bg)] p-3">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold text-[var(--invalid-text)]">
            <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Cannot confirm — required fields missing or invalid:
          </div>
          <ul className="list-inside list-disc space-y-0.5 text-sm text-[var(--invalid-text)]">
            {report.blocks.map((b) => (
              <li key={b.key}>
                {fieldLabel(b.field)}: {b.status}
                {b.note ? ` — ${b.note}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Acknowledge items */}
      {report.allAcknowledgeItems.length > 0 && (
        <div className="space-y-2">
          <div className="text-sm font-bold text-[var(--navy)]">
            Review and acknowledge each item:
          </div>
          {report.allAcknowledgeItems.map((item) => (
            <AcknowledgeItem
              key={item.key}
              item={item}
              instruction={instruction}
              acknowledged={acknowledged}
              onToggle={onToggleAck}
            />
          ))}
        </div>
      )}

      {/* Will print preview */}
      {willPrint.length > 0 && (
        <div className="dp-card p-4">
          <div className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
            Will be printed
          </div>
          <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
            {willPrint.map(({ label, value }) => (
              <div key={label} className="flex flex-wrap items-baseline gap-x-2 rounded-md bg-[var(--surface)] px-2.5 py-1.5 text-sm">
                <dt className="font-semibold text-[var(--navy)]">{label}:</dt>
                <dd className="m-0 font-medium text-[var(--text)]">{value}</dd>
              </div>
            ))}
          </dl>
          {willNotPrint.length > 0 && (
            <div className="mt-2.5 text-xs text-[var(--muted)]">
              Will NOT be printed (not stated): {willNotPrint.join(', ')}
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={onConfirm}
        disabled={!report.canConfirm}
        className="dp-touch w-full rounded-xl bg-gradient-to-r from-[#1B4D3E] to-[#13392D] px-4 py-3.5 text-base font-bold tracking-wide text-white shadow-md transition-all hover:shadow-lg hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
      >
        <span className="flex items-center justify-center gap-2">
          <Check className="h-5 w-5" aria-hidden="true" />
          CONFIRM &amp; GENERATE LABEL
        </span>
      </button>
    </div>
  );
}
