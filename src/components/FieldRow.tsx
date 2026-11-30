import { AlertTriangle, CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import type { FieldStatus, Origin } from '../types/medication';

interface CandidateOption<T> {
  label: string;
  value: T;
}

interface FieldRowProps<T> {
  id: string;
  label: string;
  htmlFor?: string;
  status: FieldStatus;
  origin?: Origin;
  ruleId?: string;
  note?: string;
  span?: [number, number];
  candidates?: CandidateOption<T>[];
  onSelectCandidate?: (value: T) => void;
  onHighlightSpan?: (span: [number, number] | null) => void;
  children: ReactNode;
}

const STATUS_META: Record<
  FieldStatus,
  { text: string; className: string; Icon: typeof CheckCircle2 }
> = {
  ok: {
    text: 'OK',
    className: 'bg-[var(--ok-bg)] text-[var(--ok-text)]',
    Icon: CheckCircle2,
  },
  missing: {
    text: 'Not stated',
    className: 'bg-[var(--missing-bg)] text-[var(--missing-text)]',
    Icon: AlertTriangle,
  },
  ambiguous: {
    text: 'Unclear',
    className: 'bg-[var(--ambiguous-bg)] text-[var(--ambiguous-text)]',
    Icon: HelpCircle,
  },
  invalid: {
    text: 'Invalid',
    className: 'bg-[var(--invalid-bg)] text-[var(--invalid-text)]',
    Icon: XCircle,
  },
};

const ROW_BORDER: Record<FieldStatus, string> = {
  ok: 'border-[var(--border)] bg-[var(--card)]',
  missing: 'border-[#E6C56A] bg-[#FFFDF7]',
  ambiguous: 'border-[#E79A6B] bg-[#FFF9F4]',
  invalid: 'border-[#E38D88] bg-[#FFF6F6]',
};

export function FieldRow<T>({
  id,
  label,
  htmlFor,
  status,
  origin,
  ruleId,
  note,
  span,
  candidates,
  onSelectCandidate,
  onHighlightSpan,
  children,
}: FieldRowProps<T>) {
  const meta = STATUS_META[status];
  const StatusIcon = meta.Icon;

  return (
    <div
      id={`field-row-${id}`}
      data-status={status}
      onMouseEnter={() => span && onHighlightSpan?.(span)}
      onMouseLeave={() => span && onHighlightSpan?.(null)}
      onFocus={() => span && onHighlightSpan?.(span)}
      onBlur={() => span && onHighlightSpan?.(null)}
      className={`rounded-lg border p-3 transition-colors ${ROW_BORDER[status]}`}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="text-sm font-semibold text-[var(--navy)]">
            {label}
          </label>
        ) : (
          <span className="text-sm font-semibold text-[var(--navy)]">{label}</span>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {origin && (
            <span className="inline-flex items-center rounded bg-[var(--bg)] px-2 py-0.5 text-xs font-medium text-[var(--muted)]">
              {origin === 'derived' && ruleId ? `derived (${ruleId})` : origin}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}
          >
            <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{meta.text}</span>
          </span>
        </div>
      </div>

      <div>{children}</div>

      {note && (
        <p className="mt-1.5 mb-0 text-xs font-medium text-[var(--muted)]">{note}</p>
      )}

      {candidates && candidates.length > 0 && onSelectCandidate && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[var(--muted)]">Choose:</span>
          {candidates.map((cand, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectCandidate(cand.value)}
              className="dp-touch rounded-md border border-[var(--brand)] bg-white px-3 py-1.5 text-sm font-semibold text-[var(--brand)] hover:bg-[var(--ok-bg)]"
            >
              {cand.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
