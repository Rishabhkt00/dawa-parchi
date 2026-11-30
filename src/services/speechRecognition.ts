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
      return 'This browser does not support speech recognition. Use Chrome or Edge, or type the instruction.';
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
  private errorCb: ((code: SpeechErrorCode) => void) | null = null;
  private stateCb: ((s: SpeechState) => void) | null = null;
  private endCb: ((reason: 'natural' | 'stopped') => void) | null = null;
  private stopRequested = false;
  private hadError = false;
  private currentState: SpeechState = 'idle';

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

    const instance = new Ctor();
    instance.continuous = true;
    instance.interimResults = true;
    instance.maxAlternatives = 1;
    instance.lang = opts.lang;

    instance.onstart = () => {
      if (this.recognition !== instance) return;
      this.setState('listening');
    };

    instance.onresult = (event) => {
      if (this.recognition !== instance) return;
      const interimParts: string[] = [];
      const finalParts: string[] = [];

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = (result[0]?.transcript ?? '').trim();
        if (!transcript) continue;
        if (result.isFinal) {
          finalParts.push(transcript);
        } else {
          interimParts.push(transcript);
        }
      }

      this.interimCb?.(interimParts.join(' '));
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
      this.interimCb?.('');
      this.setState('error');
      this.errorCb?.(code);
    };

    instance.onend = () => {
      if (this.recognition !== instance) return;
      this.recognition = null;
      this.interimCb?.('');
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
      try {
        this.recognition.stop();
      } catch {
        this.setState('idle');
      }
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
