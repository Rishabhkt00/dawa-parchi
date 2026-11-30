import { Download, Eye, X } from 'lucide-react';
import { ErrorBoundary } from './ErrorBoundary';
import { Label } from './Label';
import type { ConfirmedSnapshot, LabelSize, RecentLabelEntry } from '../types/medication';

interface LabelPreviewProps {
  snapshot: ConfirmedSnapshot;
  size: LabelSize;
  onPrint: () => void;
  onEdit: () => void;
  printLock: boolean;
}

export function LabelPreview({ snapshot, size, onPrint, onEdit, printLock }: LabelPreviewProps) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-base font-bold text-[var(--navy)]">Label Preview</h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onEdit}
            className="dp-touch rounded-md border border-[var(--border)] bg-white px-3.5 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg)]"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={onPrint}
            disabled={printLock}
            className="dp-touch inline-flex items-center gap-2 rounded-md bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Print label
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[var(--border)] bg-white p-4">
        <ErrorBoundary fallbackTitle="Label rendering error">
          <Label snapshot={snapshot} size={size} />
        </ErrorBoundary>
      </div>

      <div className="mt-2 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-medium text-[var(--muted)]">
        This app cannot confirm a printer is attached. The operating system print dialog will open. The label will only print if a compatible printer is connected and selected.
      </div>
    </div>
  );
}

interface RecentLabelsProps {
  entries: RecentLabelEntry[];
  viewingId: string | null;
  onView: (id: string | null) => void;
  onClear: () => void;
}

export function RecentLabels({ entries, viewingId, onView, onClear }: RecentLabelsProps) {
  if (entries.length === 0) return null;

  const viewing = viewingId ? entries.find((e) => e.id === viewingId) : null;

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="m-0 text-base font-bold text-[var(--navy)]">Recent Labels</h2>
        <button
          type="button"
          onClick={onClear}
          className="dp-touch rounded-md border border-[var(--border)] bg-white px-3 py-1.5 text-sm font-medium text-[var(--muted)] hover:bg-[var(--bg)]"
        >
          Clear history
        </button>
      </div>
      <p className="mb-3 text-xs text-[var(--muted)]">Session only — cleared when you close the browser tab.</p>

      <div className="space-y-2">
        {entries.map((entry) => {
          const name = entry.snapshot.instruction.medicineName.value ?? '(no name)';
          const date = new Date(entry.snapshot.confirmedAt).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          });
          const isViewing = entry.id === viewingId;

          return (
            <div key={entry.id} className="rounded-lg border border-[var(--border)] bg-white">
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-[var(--navy)]">{name}</div>
                  <div className="text-xs text-[var(--muted)]">{date} · {entry.size}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onView(isViewing ? null : entry.id)}
                  aria-expanded={isViewing}
                  className="dp-touch inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--bg)]"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isViewing ? 'Hide' : 'View'}</span>
                </button>
              </div>

              {isViewing && viewing && (
                <div className="border-t border-[var(--border)] px-3 py-3">
                  <ErrorBoundary fallbackTitle="Recent label rendering error">
                    <Label snapshot={viewing.snapshot} size={viewing.size} />
                  </ErrorBoundary>
                  <p className="mt-2 text-xs text-[var(--muted)]">Read-only. Start a new label to generate a fresh one.</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HistoryEntryModal({
  entry,
  onClose,
}: {
  entry: RecentLabelEntry;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Label history entry"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 pt-12"
    >
      <div className="w-full max-w-sm rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <h2 className="m-0 text-base font-bold text-[var(--navy)]">Label (read-only)</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="dp-touch inline-flex items-center justify-center rounded-md p-2 hover:bg-[var(--bg)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="p-4">
          <ErrorBoundary fallbackTitle="Label rendering error">
            <Label snapshot={entry.snapshot} size={entry.size} />
          </ErrorBoundary>
          <p className="mt-3 text-xs text-[var(--muted)]">Read-only. Start a new label to generate a fresh one.</p>
        </div>
      </div>
    </div>
  );
}
