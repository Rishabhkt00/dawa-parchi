import type { LabelLanguage } from '../types/medication';

/*
 * Read-aloud for confirmed labels, using the browser's built-in text-to-speech
 * (window.speechSynthesis). No audio or text is sent anywhere by this app.
 * S9: the UI only shows "Reading…" after the browser reports it actually started.
 */

export type ReadAloudState = 'idle' | 'starting' | 'speaking';

export interface ReadAloudService {
  isSupported(): boolean;
  /** True when the device has a voice installed for this language. */
  hasVoiceFor(lang: LabelLanguage): boolean;
  speak(text: string, lang: LabelLanguage, onState: (s: ReadAloudState) => void): void;
  stop(): void;
  /** Subscribe to the browser's voice list loading (it loads asynchronously). */
  onVoicesChanged(cb: () => void): () => void;
}

const BCP47: Record<LabelLanguage, string> = { hi: 'hi-IN', en: 'en-IN' };

function synth(): SpeechSynthesis | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  return window.speechSynthesis;
}

function pickVoice(lang: LabelLanguage): SpeechSynthesisVoice | null {
  const s = synth();
  if (!s) return null;
  const voices = s.getVoices();
  const exact = BCP47[lang].toLowerCase();
  const prefix = lang === 'hi' ? 'hi' : 'en';
  const matches = voices.filter((v) => v.lang.toLowerCase().replace('_', '-') === exact);
  const loose = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  const pool = matches.length > 0 ? matches : lang === 'hi' ? loose : [];
  if (pool.length === 0) {
    // English fallback: any English voice is understandable.
    return lang === 'en' ? (loose[0] ?? null) : null;
  }
  // Prefer higher-quality "natural"/online voices when the platform offers them.
  return (
    pool.find((v) => /natural|online|google/i.test(v.name)) ??
    pool[0]
  );
}

export class BrowserReadAloudService implements ReadAloudService {
  private current: SpeechSynthesisUtterance | null = null;

  isSupported(): boolean {
    return synth() !== null && typeof SpeechSynthesisUtterance !== 'undefined';
  }

  hasVoiceFor(lang: LabelLanguage): boolean {
    return pickVoice(lang) !== null;
  }

  speak(text: string, lang: LabelLanguage, onState: (s: ReadAloudState) => void): void {
    const s = synth();
    if (!s || !text.trim()) {
      onState('idle');
      return;
    }
    this.stop();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = BCP47[lang];
    const voice = pickVoice(lang);
    if (voice) utterance.voice = voice;
    utterance.rate = 0.9; // a little slower, for patients
    utterance.pitch = 1;

    const finish = () => {
      if (this.current !== utterance) return;
      this.current = null;
      onState('idle');
    };
    utterance.onstart = () => {
      if (this.current === utterance) onState('speaking');
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    this.current = utterance;
    onState('starting');
    s.speak(utterance);
  }

  stop(): void {
    const s = synth();
    this.current = null;
    if (s && (s.speaking || s.pending)) s.cancel();
  }

  onVoicesChanged(cb: () => void): () => void {
    const s = synth();
    if (!s) return () => {};
    s.addEventListener('voiceschanged', cb);
    return () => s.removeEventListener('voiceschanged', cb);
  }
}
