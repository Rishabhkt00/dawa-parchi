import { ALL_DICTIONARY_PHRASES } from '../data/instructionDictionary';
import { matchNumberExpression } from '../utils/hindiNumbers';
import { tokeniseTranscript } from '../utils/normalise';

export type SpeechState = 'idle' | 'requesting' | 'listening' | 'error';

export type SpeechErrorCode =
  | 'unsupported'
  | 'not-allowed'
  | 'service-not-allowed'
  | 'no-speech'
  | 'audio-capture'
  | 'network'
  | 'language-not-supported'
  | 'aborted'
  | 'unknown';

export interface SpeechService {
  isSupported(): boolean;
  start(opts: { lang: 'hi-IN' | 'en-IN' }): void;
  stop(): void;
  onInterim(cb: (text: string) => void): void;
  onFinal(cb: (text: string) => void): void;
  onAlternatives?(cb: (alternatives: string[]) => void): void;
  onError(cb: (code: SpeechErrorCode) => void): void;
  onState(cb: (s: SpeechState) => void): void;
  onEnd?(cb: (reason: 'natural' | 'stopped') => void): void;
}

interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionResultItem;
}

interface SpeechRecognitionResultList {
  length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

export interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

/**
 * Scores a speech recognition hypothesis purely by how many medical instruction
 * phrases and number expressions it contains (never matching medicine names — S3).
 */
export function scoreSpeechAlternative(text: string): number {
  const { tokens } = tokeniseTranscript(text);
  let score = 0;
  let i = 0;
  let prevWasNumber = false;

  while (i < tokens.length) {
    let matchedPhrase: (typeof ALL_DICTIONARY_PHRASES)[number] | null = null;
    for (const phrase of ALL_DICTIONARY_PHRASES) {
      if (
        phrase.category === 'strength_unit' &&
        phrase.tokens.length === 1 &&
        phrase.tokens[0] === 'g' &&
        !prevWasNumber
      ) {
        continue;
      }
      if (i + phrase.tokens.length > tokens.length) continue;
      let ok = true;
      for (let k = 0; k < phrase.tokens.length; k++) {
        if (tokens[i + k].norm !== phrase.tokens[k]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        matchedPhrase = phrase;
        break;
      }
    }

    if (matchedPhrase) {
      score += matchedPhrase.tokens.length > 1 ? 3 : 2;
      if (
        prevWasNumber &&
        (matchedPhrase.category === 'strength_unit' ||
          matchedPhrase.category === 'dose_form' ||
          matchedPhrase.category === 'duration' ||
          matchedPhrase.category === 'frequency_repeat')
      ) {
        score += 2;
      }
      i += matchedPhrase.tokens.length;
      prevWasNumber = false;
      continue;
    }

    const num = matchNumberExpression(tokens, i);
    if (num) {
      score += 2;
      i = num.endIndex;
      prevWasNumber = true;
      continue;
    }

    i++;
    prevWasNumber = false;
  }

  return score;
}

/**
 * Phones and tablets. Mobile speech engines (Android Chrome in particular) misbehave
 * in continuous mode: they re-send earlier text inside later final results, or end
 * the session silently. On these devices we listen for one utterance per tap.
 */
export function isMobileSpeechDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  // iPadOS reports itself as a Mac.
  return /Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
}

/**
 * Some mobile engines deliver cumulative finals ("paracetamol", then
 * "paracetamol 500 mg"). Returns only the part of `next` not already sent.
 */
export function stripRepeatedPrefix(previous: string, next: string): string {
  const prev = previous.trim().toLowerCase();
  const nxt = next.trim();
  if (!prev) return nxt;
  if (nxt.toLowerCase() === prev) return '';
  if (nxt.toLowerCase().startsWith(prev + ' ')) return nxt.slice(prev.length).trim();
  return nxt;
}

export function isIOSSpeechDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return /Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
}

/**
 * Rebuilds the whole session's text from the full result list on every event.
 * Mobile engines revise, merge and re-index earlier results (iOS Safari), or
 * repeat earlier text inside later results (Android Chrome), so tracking
 * "already processed" indexes loses or doubles words there.
 */
export function buildSessionTranscript(results: SpeechRecognitionResultList): string {
  let text = '';
  for (let i = 0; i < results.length; i++) {
    const t = (results[i]?.[0]?.transcript ?? '').trim();
    if (!t) continue;
    const fresh = stripRepeatedPrefix(text, t);
    if (fresh) text = text ? `${text} ${fresh}` : fresh;
  }
  return text;
}

function pickBestAlternative(result: SpeechRecognitionResult): string {
  const first = (result[0]?.transcript ?? '').trim();
  if (result.length <= 1) return first;

  let bestText = first;
  let bestScore = scoreSpeechAlternative(first);

  for (let k = 1; k < result.length; k++) {
    const candidate = (result[k]?.transcript ?? '').trim();
    if (!candidate) continue;
    const candidateScore = scoreSpeechAlternative(candidate);
    if (candidateScore > bestScore) {
      bestScore = candidateScore;
      bestText = candidate;
    }
  }

  return bestText;
}

function collectAlternatives(result: SpeechRecognitionResult, limit = 5): string[] {
  const seen = new Set<string>();
  const alts: string[] = [];
  for (let k = 0; k < result.length && alts.length < limit; k++) {
    const t = (result[k]?.transcript ?? '').trim();
    if (!t || seen.has(t)) continue;
    seen.add(t);
    alts.push(t);
  }
  return alts;
}

export function mapSpeechErrorToCode(rawError: string): SpeechErrorCode {
  switch (rawError) {
    case 'not-allowed':
      return 'not-allowed';
    case 'service-not-allowed':
      return 'service-not-allowed';
    case 'no-speech':
      return 'no-speech';
    case 'audio-capture':
      return 'audio-capture';
    case 'network':
      return 'network';
    case 'language-not-supported':
      return 'language-not-supported';
    case 'aborted':
      return 'aborted';
    default:
      return 'unknown';
  }
}

export function getSpeechErrorMessage(code: SpeechErrorCode): string {
  switch (code) {
    case 'unsupported':
      return 'This browser does not support speech recognition. Use Safari, Chrome, or Edge, or type the instruction.';
    case 'not-allowed':
    case 'service-not-allowed':
      return "Microphone access was blocked. Allow it in the browser's site settings, or type the instruction.";
    case 'audio-capture':
      return 'No microphone was found on this device.';
    case 'network':
      return "The browser's speech service could not be reached.";
    case 'no-speech':
      return 'No speech was detected. Tap the microphone and try again.';
    case 'language-not-supported':
      return 'That language is not available yet.';
    case 'aborted':
      return 'Listening stopped. Tap the microphone to continue.';
    case 'unknown':
    default:
      return 'Speech recognition could not continue. Tap the microphone to retry or type the instruction.';
  }
}

export class WebSpeechService implements SpeechService {
  private recognition: SpeechRecognitionInstance | null = null;
  private interimCb: ((text: string) => void) | null = null;
  private finalCb: ((text: string) => void) | null = null;
  private alternativesCb: ((alternatives: string[]) => void) | null = null;
  private errorCb: ((code: SpeechErrorCode) => void) | null = null;
  private stateCb: ((s: SpeechState) => void) | null = null;
  private endCb: ((reason: 'natural' | 'stopped') => void) | null = null;
  private stopRequested = false;
  private hadError = false;
  private currentState: SpeechState = 'idle';
  /** Mobile: commits the heard text if the browser never fires `end` after stop(). */
  private stopFallback: (() => void) | null = null;

  isSupported(): boolean {
    return getSpeechRecognitionCtor() !== null;
  }

  private setState(next: SpeechState) {
    this.currentState = next;
    this.stateCb?.(next);
  }

  start(opts: { lang: 'hi-IN' | 'en-IN' }): void {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      this.setState('error');
      this.errorCb?.('unsupported');
      return;
    }

    if (this.recognition) {
      const prev = this.recognition;
      this.recognition = null;
      try {
        prev.abort();
      } catch {
        // Ignore cleanup errors on previous instance.
      }
    }

    this.stopRequested = false;
    this.hadError = false;
    this.setState('requesting');

    const mobile = isMobileSpeechDevice();
    const instance = new Ctor();
    // Desktop: continuous with live finals. iPhone: continuous too, so a short pause
    // between "Paracetamol 500 mg" and "ek tablet" does not end listening. Android
    // Chrome: one utterance per tap, because its continuous mode repeats text.
    instance.continuous = !mobile || isIOSSpeechDevice();
    instance.interimResults = true;
    // Mobile stays at maxAlternatives = 1: multi-alternative mobile engines cannot be verified without real devices.
    instance.maxAlternatives = mobile ? 1 : 5;
    instance.lang = opts.lang;

    let processedFinalCount = 0;
    let pendingInterim = '';
    // Mobile only: the whole session's text, committed once when listening ends.
    let sessionText = '';
    let sessionCommitted = false;
    const commitSession = () => {
      if (sessionCommitted) return;
      sessionCommitted = true;
      const text = sessionText.trim();
      sessionText = '';
      this.interimCb?.('');
      if (text) this.finalCb?.(text);
    };
    this.stopFallback = mobile
      ? () => {
          if (this.recognition !== instance) return;
          commitSession();
          this.recognition = null;
          if (this.currentState !== 'error') this.setState('idle');
          this.endCb?.('stopped');
        }
      : null;

    instance.onstart = () => {
      if (this.recognition !== instance) return;
      this.setState('listening');
    };

    instance.onresult = (event) => {
      if (this.recognition !== instance) return;
      if (mobile) {
        sessionText = buildSessionTranscript(event.results);
        this.interimCb?.(sessionText);
        return;
      }
      const interimParts: string[] = [];
      const finalParts: string[] = [];
      const startIndex = Math.max(0, event.resultIndex ?? 0);

      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        if (!result) continue;
        if (result.isFinal) {
          if (i >= startIndex && i >= processedFinalCount) {
            const best = pickBestAlternative(result);
            if (best) finalParts.push(best);
            const alts = collectAlternatives(result, 5);
            if (alts.length > 0) this.alternativesCb?.(alts);
            processedFinalCount = i + 1;
          }
        } else if (i >= startIndex) {
          const transcript = (result[0]?.transcript ?? '').trim();
          if (transcript) interimParts.push(transcript);
        }
      }

      if (interimParts.length === 0) {
        const trailingInterim: string[] = [];
        for (let i = processedFinalCount; i < event.results.length; i++) {
          const r = event.results[i];
          if (r && !r.isFinal) {
            const t = (r[0]?.transcript ?? '').trim();
            if (t) trailingInterim.push(t);
          }
        }
        pendingInterim = trailingInterim.join(' ');
      } else {
        pendingInterim = interimParts.join(' ');
      }

      this.interimCb?.(pendingInterim);
      if (finalParts.length > 0) {
        this.finalCb?.(finalParts.join(' '));
      }
    };

    instance.onerror = (event) => {
      if (this.recognition !== instance) return;
      const code = mapSpeechErrorToCode(event.error);
      // Browsers may fire 'aborted' when stop() was explicitly requested; don't surface as an error.
      if (code === 'aborted' && this.stopRequested) {
        return;
      }
      this.hadError = true;
      // Keep words already heard on mobile; the pharmacist reviews them anyway.
      if (mobile) commitSession();
      pendingInterim = '';
      this.interimCb?.('');
      this.setState('error');
      this.errorCb?.(code);
    };

    instance.onend = () => {
      if (this.recognition !== instance) return;
      if (mobile) {
        commitSession();
      } else if (!this.hadError && pendingInterim) {
        // Rescue unfinalized interim text on Safari/WebKit when recognition ends cleanly.
        const flushed = pendingInterim;
        pendingInterim = '';
        this.interimCb?.('');
        this.finalCb?.(flushed);
      } else {
        pendingInterim = '';
        this.interimCb?.('');
      }
      this.recognition = null;
      const reason = this.stopRequested ? 'stopped' : 'natural';
      if (!this.hadError && this.currentState !== 'error') {
        this.setState('idle');
      }
      this.endCb?.(reason);
    };

    this.recognition = instance;
    try {
      instance.start();
    } catch (err) {
      if (this.recognition === instance) {
        this.recognition = null;
      }
      this.setState('error');
      const name = err instanceof Error ? err.name : '';
      this.errorCb?.(name === 'NotAllowedError' ? 'not-allowed' : 'unknown');
    }
  }

  stop(): void {
    this.stopRequested = true;
    if (this.recognition) {
      if (this.currentState === 'requesting') {
        const pending = this.recognition;
        this.recognition = null;
        this.interimCb?.('');
        this.setState('idle');
        try {
          pending.abort();
        } catch {
          // Ignore abort failures during permission request.
        }
        return;
      }
      try {
        this.recognition.stop();
      } catch {
        this.setState('idle');
      }
      // iOS Safari sometimes never fires `end` after stop(); don't lose what was heard.
      const fallback = this.stopFallback;
      if (fallback) setTimeout(fallback, 1500);
    } else {
      this.setState('idle');
    }
  }

  onInterim(cb: (text: string) => void): void {
    this.interimCb = cb;
  }

  onFinal(cb: (text: string) => void): void {
    this.finalCb = cb;
  }

  onAlternatives(cb: (alternatives: string[]) => void): void {
    this.alternativesCb = cb;
  }

  onError(cb: (code: SpeechErrorCode) => void): void {
    this.errorCb = cb;
  }

  onState(cb: (s: SpeechState) => void): void {
    this.stateCb = cb;
  }

  onEnd(cb: (reason: 'natural' | 'stopped') => void): void {
    this.endCb = cb;
  }
}
