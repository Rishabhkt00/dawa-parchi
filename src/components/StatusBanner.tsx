import { AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

interface StatusBannerProps {
  message: string | null;
  tone: 'info' | 'warning' | 'error';
  onDismiss?: () => void;
  actionLabel?: string;
  onAction?: () => void;
}

export function StatusBanner({
  message,
  tone,
  onDismiss,
  actionLabel,
  onAction,
}: StatusBannerProps) {
  if (!message) {
    return <div className="dp-sr-only" aria-live="polite" />;
  }

  const styles =
    tone === 'error'
      ? 'border-[var(--invalid-text)] bg-[var(--invalid-bg)] text-[var(--invalid-text)]'
      : tone === 'warning'
        ? 'border-[var(--ambiguous-text)] bg-[var(--ambiguous-bg)] text-[var(--ambiguous-text)]'
        : 'border-[var(--border)] bg-[var(--card)] text-[var(--text)]';

  const Icon =
    tone === 'error' ? AlertCircle : tone === 'warning' ? AlertTriangle : Info;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 ${styles}`}
    >
      <div className="flex items-center gap-2.5 text-sm font-medium">
        <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      <div className="flex items-center gap-2">
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="dp-touch rounded-md border border-current px-3 py-1.5 text-sm font-semibold hover:opacity-85"
          >
            {actionLabel}
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss message"
            className="dp-touch inline-flex items-center justify-center rounded-md p-2 hover:opacity-80"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
