import { PrinterIcon, Settings2 } from 'lucide-react';
import type { AppSettings } from '../services/workflow';
import type { LabelSize } from '../types/medication';

interface SettingsPanelProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClose: () => void;
}

export function SettingsPanel({ settings, onUpdateSettings, onClose }: SettingsPanelProps) {
  return (
    <section
      aria-labelledby="settings-panel-heading"
      className="dp-card mb-5 p-4 sm:p-5"
      style={{ boxShadow: 'var(--shadow-raised)' }}
    >
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
        <h2
          id="settings-panel-heading"
          className="m-0 flex items-center gap-2 text-base font-bold text-[var(--navy)]"
        >
          <Settings2 className="h-5 w-5 text-[var(--brand)]" aria-hidden="true" />
          Settings
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="dp-touch rounded-lg border border-[var(--border)] bg-white px-3.5 py-1.5 text-sm font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface)]"
        >
          Close
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {/* Label Language */}
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-[var(--navy)]">
            Label language
          </label>
          <div
            role="group"
            aria-label="Label language"
            className="inline-flex rounded-md border border-[var(--border)] bg-[var(--bg)] p-0.5"
          >
            <button
              type="button"
              onClick={() => onUpdateSettings({ labelLanguage: 'hi' })}
              aria-pressed={settings.labelLanguage === 'hi'}
              className={`dp-touch rounded px-4 py-1.5 text-sm font-medium ${
                settings.labelLanguage === 'hi'
                  ? 'bg-[var(--brand)] text-white'
                  : 'text-[var(--text)] hover:bg-white'
              }`}
            >
              Hindi (hi)
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ labelLanguage: 'en' })}
              aria-pressed={settings.labelLanguage === 'en'}
              className={`dp-touch rounded px-4 py-1.5 text-sm font-medium ${
                settings.labelLanguage === 'en'
                  ? 'bg-[var(--brand)] text-white'
                  : 'text-[var(--text)] hover:bg-white'
              }`}
            >
              English (en)
            </button>
          </div>
          {settings.labelLanguage === 'hi' && (
            <p className="mt-1.5 text-xs text-[var(--ambiguous-text)]">
              ⚠ Hindi wording has not yet been reviewed by a pharmacist. Use with care.
            </p>
          )}
        </div>

        {/* Label Size */}
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-[var(--navy)]">
            Label size
          </label>
          <div
            role="group"
            aria-label="Label size"
            className="inline-flex rounded-md border border-[var(--border)] bg-[var(--bg)] p-0.5"
          >
            {(['58mm', '80mm'] as LabelSize[]).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onUpdateSettings({ labelSize: sz })}
                aria-pressed={settings.labelSize === sz}
                className={`dp-touch rounded px-4 py-1.5 text-sm font-medium ${
                  settings.labelSize === sz
                    ? 'bg-[var(--brand)] text-white'
                    : 'text-[var(--text)] hover:bg-white'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>

        {/* Printing method */}
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-[var(--navy)]">
            Printing method
          </label>
          <div
            role="group"
            aria-label="Printing method"
            className="inline-flex rounded-md border border-[var(--border)] bg-[var(--bg)] p-0.5"
          >
            <button
              type="button"
              aria-pressed={true}
              className="dp-touch rounded px-4 py-1.5 text-sm font-medium bg-[var(--brand)] text-white"
            >
              <span className="flex items-center gap-1.5">
                <PrinterIcon className="h-4 w-4" aria-hidden="true" />
                Browser (OS dialog)
              </span>
            </button>
            <button
              type="button"
              disabled
              aria-pressed={false}
              title="ESC/POS direct printing is planned for a future release."
              className="dp-touch cursor-not-allowed rounded px-4 py-1.5 text-sm font-medium text-[var(--muted)] opacity-50"
            >
              ESC/POS (Planned)
            </button>
          </div>
          <p className="mt-1.5 text-xs text-[var(--muted)]">
            The app opens the browser&apos;s OS print dialog. No printer can be detected automatically — select your label printer in the dialog.
          </p>
        </div>

      </div>

      {/* Privacy */}
      <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs text-[var(--muted)]">
        <span className="font-semibold text-[var(--navy)]">Privacy: </span>
        Dawa Parchi stores no patient or medication data. All information entered stays in browser memory and is cleared when you close or refresh the tab.
      </div>
    </section>
  );
}
