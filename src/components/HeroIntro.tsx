import { ClipboardCheck, Mic, Play, Printer, X } from 'lucide-react';
import type { InterfaceLanguage } from '../types/medication';

interface HeroIntroProps {
  uiLang: InterfaceLanguage;
  onTryDemo: () => void;
  onDismiss: () => void;
}

const COPY = {
  en: {
    eyebrow: 'For Indian pharmacies',
    headline: 'Speak the instructions. Hand over a clear label.',
    sub: 'Say it in Hindi, Hinglish or English. The fields fill in as you speak, you confirm every one, and the patient gets a printed label they can read or listen to.',
    cta: 'Try a demo instruction',
    hide: 'Hide intro',
    steps: [
      { title: 'Speak', body: 'Hindi, Hinglish or English, the way you would tell the patient.' },
      { title: 'Review', body: 'Every field shows where it came from. Nothing is guessed or filled in for you.' },
      { title: 'Print & read aloud', body: '58 / 80 mm thermal label in Hindi or English, read out for patients who cannot read.' },
    ],
  },
  hi: {
    eyebrow: 'भारतीय फ़ार्मेसियों के लिए',
    headline: 'निर्देश बोलिए। साफ़ पर्ची दीजिए।',
    sub: 'हिंदी, हिंग्लिश या अंग्रेज़ी में बोलें। बोलते ही फ़ील्ड भरते हैं, आप हर फ़ील्ड की पुष्टि करते हैं, और मरीज़ को छपी पर्ची मिलती है जिसे पढ़ा या सुना जा सकता है।',
    cta: 'डेमो आज़माएं',
    hide: 'परिचय छिपाएं',
    steps: [
      { title: 'बोलें', body: 'हिंदी, हिंग्लिश या अंग्रेज़ी में, जैसे आप मरीज़ को बताते हैं।' },
      { title: 'जाँचें', body: 'हर फ़ील्ड का स्रोत दिखता है। कुछ भी अनुमान से नहीं भरा जाता।' },
      { title: 'छापें और सुनाएं', body: '58 / 80 mm थर्मल पर्ची, हिंदी या अंग्रेज़ी में। जो पढ़ नहीं सकते, उन्हें सुनाई जाती है।' },
    ],
  },
} as const;

const STEP_ICONS = [Mic, ClipboardCheck, Printer];

export function HeroIntro({ uiLang, onTryDemo, onDismiss }: HeroIntroProps) {
  const t = COPY[uiLang];

  return (
    <section
      aria-labelledby="hero-heading"
      lang={uiLang}
      className="relative mb-5 overflow-hidden rounded-2xl bg-[var(--brand)] text-white"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/5"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 right-40 h-64 w-64 rounded-full bg-white/5"
      />

      <button
        type="button"
        onClick={onDismiss}
        aria-label={t.hide}
        title={t.hide}
        className="dp-touch absolute right-3 top-3 inline-flex items-center justify-center rounded-md p-2 text-white/70 hover:bg-white/10 hover:text-white"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>

      <div className="relative grid gap-6 p-5 sm:p-7 min-[900px]:grid-cols-12 min-[900px]:items-center">
        <div className="min-[900px]:col-span-5">
          <p className="m-0 text-xs font-semibold uppercase tracking-[0.14em] text-[#A8D5BA]">
            {t.eyebrow}
          </p>
          <h2 id="hero-heading" className="mt-2 mb-0 text-2xl font-bold leading-tight sm:text-3xl">
            {t.headline}
          </h2>
          <p className="mt-3 mb-0 max-w-prose text-[15px] leading-relaxed text-white/85">{t.sub}</p>
          <button
            type="button"
            onClick={onTryDemo}
            className="dp-touch mt-5 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[var(--brand)] shadow-sm hover:bg-[#E7F4EC]"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            {t.cta}
          </button>
        </div>

        <ol className="m-0 grid list-none gap-3 p-0 sm:grid-cols-3 min-[900px]:col-span-7">
          {t.steps.map((step, i) => {
            const Icon = STEP_ICONS[i];
            return (
              <li key={step.title} className="rounded-xl bg-white/10 p-4 ring-1 ring-white/15">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[var(--brand)]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-bold text-[#A8D5BA]">{i + 1}</span>
                  <span className="text-base font-bold">{step.title}</span>
                </div>
                <p className="mt-2.5 mb-0 text-sm leading-relaxed text-white/80">{step.body}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
