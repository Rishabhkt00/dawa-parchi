import { Globe, Pill, Printer, Settings } from 'lucide-react';
import { translate } from '../services/translation';
import type { InterfaceLanguage } from '../types/medication';

interface HeaderProps {
  uiLang: InterfaceLanguage;
  onChangeUiLang: (lang: InterfaceLanguage) => void;
  onOpenSettings: () => void;
}

export function Header({ uiLang, onChangeUiLang, onOpenSettings }: HeaderProps) {
  const brandName = translate('brand.name', uiLang).text;
  const tagline = translate('brand.tagline', uiLang).text;
  const settingsLabel = translate('ui.settings', uiLang).text;

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3.5">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1B4D3E] to-[#123628] text-white shadow-sm"
            aria-hidden="true"
          >
            <Pill className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <h1 className="m-0 text-xl font-bold tracking-tight text-[var(--navy)]">
                {brandName}
              </h1>
              {uiLang === 'en' && (
                <span lang="hi" className="rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--brand)]">
                  दवा पर्ची
                </span>
              )}
            </div>
            <p className="m-0 text-xs sm:text-sm text-[var(--muted)]">{tagline}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="dp-touch inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text)]"
            title="Browsers cannot detect attached physical printers"
          >
            <Printer className="h-4 w-4 text-[var(--muted)]" aria-hidden="true" />
            <span>Browser printing (printer not detected by the app)</span>
          </div>

          <div
            className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5"
            role="group"
            aria-label="Interface language"
          >
            <button
              type="button"
              onClick={() => onChangeUiLang('en')}
              aria-pressed={uiLang === 'en'}
              className={`dp-touch inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
                uiLang === 'en'
                  ? 'bg-[var(--brand)] text-white shadow-xs'
                  : 'text-[var(--text)] hover:bg-white'
              }`}
            >
              <Globe className="h-4 w-4" aria-hidden="true" />
              <span>EN</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeUiLang('hi')}
              aria-pressed={uiLang === 'hi'}
              lang="hi"
              className={`dp-touch inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
                uiLang === 'hi'
                  ? 'bg-[var(--brand)] text-white shadow-xs'
                  : 'text-[var(--text)] hover:bg-white'
              }`}
            >
              <span>हिन्दी</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="dp-touch inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-white px-3.5 py-2 text-sm font-medium text-[var(--text)] shadow-2xs transition-colors hover:bg-[var(--surface)]"
          >
            <Settings className="h-4 w-4 text-[var(--muted)]" aria-hidden="true" />
            <span>{settingsLabel}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
