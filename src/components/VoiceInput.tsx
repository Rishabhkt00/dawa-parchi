import { ChevronDown, Mic, MicOff, Play, RotateCcw, Square, Trash2 } from 'lucide-react';
import { useState, type RefObject } from 'react';
import { EXTRA_DEMO_SAMPLES, PRIMARY_DEMO_SAMPLE } from '../data/demoSamples';
import { isMobileSpeechDevice, type SpeechState } from '../services/speechRecognition';
import type { SpeechLanguage, TranscriptSource } from '../types/medication';
import { TranscriptEditor, type TranscriptSpanHighlight } from './TranscriptEditor';

interface VoiceInputProps {
  speechSupported: boolean;
  speechEnabled: boolean;
  processEnabled: boolean;
  speechState: SpeechState;
  speechLanguage: SpeechLanguage;
  transcript: string;
  interimText: string;
  transcriptSource: TranscriptSource;
  highlights: TranscriptSpanHighlight[];
  activeSpan: [number, number] | null;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
  onChangeSpeechLanguage: (lang: SpeechLanguage) => void;
  onStartSpeech: () => void;
  onStopSpeech: () => void;
  onChangeTranscript: (text: string) => void;
  onClearTranscript: () => void;
  onProcess: () => void;
  onLoadPrimaryDemo: (transcript: string) => void;
  onSelectDemoSample: (transcript: string) => void;
}

const SPEECH_STATUS_TEXT: Record<SpeechState, string> = {
  idle: 'Microphone ready. Tap Start or click the mic button.',
  requesting: 'Requesting microphone permission...',
  listening: 'Listening... speak clearly near the counter microphone.',
  error: 'Speech input stopped due to an error. You can retry or type below.',
};

export function VoiceInput({
  speechSupported,
  speechEnabled,
  processEnabled,
  speechState,
  speechLanguage,
  transcript,
  interimText,
  transcriptSource,
  highlights,
  activeSpan,
  textareaRef,
  onChangeSpeechLanguage,
  onStartSpeech,
  onStopSpeech,
  onChangeTranscript,
  onClearTranscript,
  onProcess,
  onLoadPrimaryDemo,
  onSelectDemoSample,
}: VoiceInputProps) {
  const [demoMenuOpen, setDemoMenuOpen] = useState(false);

  const isListening = speechState === 'listening';
  const isRequesting = speechState === 'requesting';
  const canToggleMic = speechEnabled && speechSupported;

  return (
    <section
      aria-labelledby="voice-panel-heading"
      className="dp-card p-4 sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 id="voice-panel-heading" className="m-0 text-lg font-bold tracking-tight text-[var(--navy)]">
          Voice &amp; Transcript Input
        </h2>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[var(--muted)]">Speech language:</span>
          <div
            role="group"
            aria-label="Speech language"
            className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5"
          >
            <button
              type="button"
              onClick={() => onChangeSpeechLanguage('hi-IN')}
              aria-pressed={speechLanguage === 'hi-IN'}
              className={`dp-touch whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
                speechLanguage === 'hi-IN'
                  ? 'bg-[var(--brand)] text-white shadow-xs'
                  : 'text-[var(--text)] hover:bg-white'
              }`}
            >
              Hindi (hi-IN)
            </button>
            <button
              type="button"
              onClick={() => onChangeSpeechLanguage('en-IN')}
              aria-pressed={speechLanguage === 'en-IN'}
              className={`dp-touch whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
                speechLanguage === 'en-IN'
                  ? 'bg-[var(--brand)] text-white shadow-xs'
                  : 'text-[var(--text)] hover:bg-white'
              }`}
            >
              English (en-IN)
            </button>
          </div>
        </div>
      </div>

      {/* Big Mic Button + Live Status */}
      <div className="mb-4 flex flex-wrap items-center gap-4 rounded-xl border border-[var(--border)] bg-gradient-to-br from-[#F7FAF8] to-[#EEF3EE] p-4">
        <button
          type="button"
          onClick={isListening ? onStopSpeech : onStartSpeech}
          disabled={!canToggleMic || isRequesting}
          aria-label={isListening ? 'Stop listening' : 'Start listening'}
          className={`flex h-22 w-22 shrink-0 flex-col items-center justify-center rounded-full border-2 text-xs font-bold shadow-md transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
            isListening
              ? 'dp-mic-listening border-[#B3261E] bg-[#B3261E] text-white'
              : speechState === 'error'
                ? 'border-[var(--ambiguous-text)] bg-[var(--ambiguous-bg)] text-[var(--ambiguous-text)]'
                : 'border-[#123628] bg-gradient-to-br from-[#1B4D3E] to-[#123628] text-white hover:brightness-110'
          }`}
        >
          {isListening ? (
            <MicOff className="mb-1 h-7 w-7" aria-hidden="true" />
          ) : (
            <Mic className="mb-1 h-7 w-7" aria-hidden="true" />
          )}
          <span>
            {isListening ? 'Listening' : isRequesting ? 'Waiting...' : 'Speak'}
          </span>
        </button>

        <div className="min-w-0 flex-1">
          <div aria-live="polite" className="text-base font-semibold text-[var(--navy)]">
            {!speechEnabled
              ? 'Voice recognition engine pending Phase 2 — manual entry & Load Demo ready.'
              : !speechSupported
                ? 'This browser does not support speech recognition. Use Safari, Chrome, or Edge, or type the instruction.'
                : SPEECH_STATUS_TEXT[speechState]}
          </div>
          <p className="mt-1 mb-0 text-xs text-[var(--muted)]">
            {speechLanguage === 'hi-IN'
              ? 'Hindi (hi-IN) is for instructions spoken fully in Hindi. For Hinglish (English medicine names + Hindi instructions), English (en-IN) is more accurate.'
              : 'English (en-IN) works best for Hinglish: English medicine names with Hindi instructions. Switch to Hindi (hi-IN) for instructions spoken fully in Hindi.'}
          </p>
          {isMobileSpeechDevice() && (
            <p className="mt-1 mb-0 text-xs font-semibold text-[var(--brand)]">
              On phones: say the whole instruction, then tap Stop. The fields fill in when you stop.
            </p>
          )}
          <p className="mt-0.5 mb-0 text-xs text-[var(--muted)]">
            Browser speech recognition may send audio to the browser vendor&apos;s service. Dawa Parchi never stores raw audio.
          </p>
        </div>
      </div>

      <TranscriptEditor
        transcript={transcript}
        interimText={interimText}
        source={transcriptSource}
        highlights={highlights}
        activeSpan={activeSpan}
        textareaRef={textareaRef}
        onChange={onChangeTranscript}
        onProcessShortcut={() => {
          if (processEnabled) onProcess();
        }}
      />

      {/* Action Row */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onStartSpeech}
            disabled={!canToggleMic || isListening || isRequesting}
            className="dp-touch inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-white px-3.5 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>Start</span>
          </button>

          <button
            type="button"
            onClick={onStopSpeech}
            disabled={!canToggleMic || (!isListening && !isRequesting)}
            className="dp-touch inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-white px-3.5 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Square className="h-4 w-4" aria-hidden="true" />
            <span>Stop</span>
          </button>

          <button
            type="button"
            onClick={onClearTranscript}
            disabled={!transcript}
            className="dp-touch inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-white px-3.5 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Clear</span>
          </button>

          <button
            type="button"
            onClick={onProcess}
            disabled={!processEnabled}
            title={
              processEnabled
                ? 'Parse transcript into structured fields (Cmd/Ctrl+Enter)'
                : 'Parser pending Phase 2'
            }
            className="dp-touch inline-flex items-center gap-1.5 rounded-md bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Process</span>
          </button>
        </div>

        {/* Quiet Load Demo + menu */}
        <div className="relative flex items-center">
          <button
            type="button"
            onClick={() => {
              setDemoMenuOpen(false);
              onLoadPrimaryDemo(PRIMARY_DEMO_SAMPLE.transcript);
            }}
            className="dp-touch rounded-l-md px-3 py-2 text-sm font-semibold text-[var(--brand)] underline-offset-2 hover:bg-[var(--bg)] hover:underline"
          >
            Load demo
          </button>
          <button
            type="button"
            onClick={() => setDemoMenuOpen((o) => !o)}
            aria-expanded={demoMenuOpen}
            aria-haspopup="menu"
            aria-label="More demo samples"
            className="dp-touch inline-flex items-center rounded-r-md px-2 py-2 text-[var(--brand)] hover:bg-[var(--bg)]"
          >
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          </button>

          {demoMenuOpen && (
            <div
              role="menu"
              aria-label="Demo sample transcripts"
              className="absolute right-0 bottom-full z-20 mb-2 max-h-72 w-80 overflow-y-auto rounded-lg border border-[var(--border)] bg-white p-1.5 shadow-md"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setDemoMenuOpen(false);
                  onLoadPrimaryDemo(PRIMARY_DEMO_SAMPLE.transcript);
                }}
                className="dp-touch block w-full rounded px-3 py-2 text-left text-sm hover:bg-[var(--bg)]"
              >
                <div className="font-semibold text-[var(--navy)]">{PRIMARY_DEMO_SAMPLE.label}</div>
                <div className="truncate text-xs text-[var(--muted)]">{PRIMARY_DEMO_SAMPLE.transcript}</div>
              </button>
              <div className="my-1 border-t border-[var(--border)]" />
              {EXTRA_DEMO_SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setDemoMenuOpen(false);
                    onSelectDemoSample(sample.transcript);
                  }}
                  className="dp-touch block w-full rounded px-3 py-2 text-left text-sm hover:bg-[var(--bg)]"
                >
                  <div className="font-semibold text-[var(--navy)]">{sample.label}</div>
                  <div className="truncate text-xs text-[var(--muted)]">{sample.transcript}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
