import { AlertTriangle } from 'lucide-react';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { InstructionForm } from './components/InstructionForm';
import { StatusBanner } from './components/StatusBanner';
import type { TranscriptSpanHighlight } from './components/TranscriptEditor';
import { VoiceInput } from './components/VoiceInput';
import { WorkflowStepper } from './components/WorkflowStepper';
import { parseInstruction } from './services/instructionParser';
import {
  getSpeechErrorMessage,
  WebSpeechService,
  type SpeechService,
  type SpeechState,
} from './services/speechRecognition';
import { translate } from './services/translation';
import { createInitialState, workflowReducer } from './services/workflow';
import type { MedicationInstruction, SpeechLanguage, TranscriptSource } from './types/medication';

interface AppProps {
  speechService?: SpeechService;
}

const FLAG_ORDER: Array<{ key: keyof MedicationInstruction; inputId: string }> = [
  { key: 'medicineName', inputId: 'input-medicine-name' },
  { key: 'strength', inputId: 'input-strength-amount' },
  { key: 'dose', inputId: 'input-dose-amount' },
  { key: 'frequency', inputId: 'input-frequency-n' },
  { key: 'duration', inputId: 'input-duration-amount' },
  { key: 'route', inputId: 'input-route' },
];

export function App({ speechService: injectedSpeechService }: AppProps) {
  const speechService = useMemo(
    () => injectedSpeechService ?? new WebSpeechService(),
    [injectedSpeechService],
  );

  const [state, dispatch] = useReducer(workflowReducer, undefined, createInitialState);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [speechState, setSpeechState] = useState<SpeechState>('idle');
  const [interimText, setInterimText] = useState('');
  const [speechErrorRetryable, setSpeechErrorRetryable] = useState(false);
  const [pendingReprocess, setPendingReprocess] = useState<{
    transcript: string;
    source: TranscriptSource;
  } | null>(null);

  const transcriptRef = useRef<HTMLTextAreaElement | null>(null);
  const speechLangRef = useRef<SpeechLanguage>(state.settings.speechLanguage);
  const speechStateRef = useRef<SpeechState>(speechState);

  useEffect(() => {
    speechLangRef.current = state.settings.speechLanguage;
  });

  useEffect(() => {
    speechStateRef.current = speechState;
  });

  const speechSupported = speechService.isSupported();

  useEffect(() => {
    speechService.onInterim((text) => setInterimText(text));
    speechService.onFinal((text) => {
      setInterimText('');
      dispatch({ type: 'APPEND_SPEECH_FINAL', text });
    });
    speechService.onState((nextState) => {
      setSpeechState(nextState);
    });
    speechService.onError((code) => {
      setInterimText('');
      const msg = getSpeechErrorMessage(code);
      const retryable =
        code === 'not-allowed' ||
        code === 'service-not-allowed' ||
        code === 'network' ||
        code === 'no-speech' ||
        code === 'unknown';
      setSpeechErrorRetryable(retryable);
      dispatch({ type: 'SET_BANNER', message: msg, tone: 'error' });
    });
    speechService.onEnd?.((reason) => {
      if (reason === 'natural' && speechStateRef.current !== 'error') {
        dispatch({
          type: 'SET_BANNER',
          message: 'Listening stopped. Tap the microphone to continue.',
          tone: 'info',
        });
      }
    });
  }, [speechService]);

  const handleStartSpeech = () => {
    setSpeechErrorRetryable(false);
    dispatch({ type: 'SET_BANNER', message: null });
    speechService.start({ lang: state.settings.speechLanguage });
  };

  const handleStopSpeech = () => {
    speechService.stop();
  };

  const handleChangeSpeechLanguage = (speechLanguage: SpeechLanguage) => {
    const wasListening = speechState === 'listening' || speechState === 'requesting';
    dispatch({ type: 'UPDATE_SETTINGS', patch: { speechLanguage } });
    if (wasListening) {
      speechService.stop();
      speechService.start({ lang: speechLanguage });
    }
  };

  const executeParse = (rawTranscript: string, source: TranscriptSource) => {
    if (!rawTranscript.trim()) {
      dispatch({
        type: 'SET_BANNER',
        message: 'The transcript is empty. Speak or type an instruction first.',
        tone: 'warning',
      });
      transcriptRef.current?.focus();
      return;
    }

    const parsed = parseInstruction(rawTranscript);
    dispatch({
      type: 'PROCESS_RESULT',
      transcript: parsed.transcript,
      instruction: parsed.instruction,
      unparsed: parsed.unparsed,
      warnings: parsed.warnings,
      source,
    });

    // Move focus to the first flagged field after Process
    requestAnimationFrame(() => {
      for (const item of FLAG_ORDER) {
        if (parsed.instruction[item.key].status !== 'ok') {
          const el = document.getElementById(item.inputId);
          el?.focus();
          break;
        }
      }
    });
  };

  const handleProcess = (overrideTranscript?: string, overrideSource?: TranscriptSource) => {
    const targetTranscript = overrideTranscript ?? state.transcript;
    const targetSource = overrideSource ?? state.transcriptSource;

    if (!targetTranscript.trim()) {
      executeParse(targetTranscript, targetSource);
      return;
    }

    if (state.hasManualEdits) {
      setPendingReprocess({ transcript: targetTranscript, source: targetSource });
      return;
    }

    executeParse(targetTranscript, targetSource);
  };

  const handleLoadPrimaryDemo = (demoTranscript: string) => {
    if (state.hasManualEdits) {
      setPendingReprocess({ transcript: demoTranscript, source: 'demo' });
      return;
    }
    dispatch({ type: 'SET_TRANSCRIPT', transcript: demoTranscript, source: 'demo' });
    executeParse(demoTranscript, 'demo');
  };

  const highlights: TranscriptSpanHighlight[] = useMemo(() => {
    if (!state.hasProcessed) return [];
    const list: TranscriptSpanHighlight[] = [];
    const entries: Array<[keyof MedicationInstruction, string]> = [
      ['medicineName', 'Medicine'],
      ['strength', 'Strength'],
      ['dose', 'Dose'],
      ['route', 'Route'],
      ['frequency', 'Frequency'],
      ['times', 'Times'],
      ['food', 'Food'],
      ['duration', 'Duration'],
      ['extra', 'Extra'],
    ];
    for (const [key, label] of entries) {
      const span = state.instruction[key].span;
      if (span) {
        list.push({ field: key, label, span });
      }
    }
    return list;
  }, [state.hasProcessed, state.instruction]);

  const uiLang = state.settings.interfaceLanguage;
  const reviewHeading = translate('ui.instructionReview', uiLang).text;
  const newLabelText = translate('ui.newLabel', uiLang).text;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Header
        uiLang={uiLang}
        onChangeUiLang={(interfaceLanguage) =>
          dispatch({ type: 'UPDATE_SETTINGS', patch: { interfaceLanguage } })
        }
        onOpenSettings={() => setSettingsOpen((o) => !o)}
      />

      <WorkflowStepper current={state.workflow} uiLang={uiLang} />

      <main className="mx-auto max-w-[1320px] px-4 py-5 sm:px-6">
        <StatusBanner
          message={state.bannerMessage}
          tone={state.bannerTone}
          actionLabel={speechErrorRetryable ? 'Retry' : undefined}
          onAction={speechErrorRetryable ? handleStartSpeech : undefined}
          onDismiss={() => {
            setSpeechErrorRetryable(false);
            dispatch({ type: 'SET_BANNER', message: null });
          }}
        />

        {pendingReprocess && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="reprocess-dialog-title"
            className="mb-4 rounded-xl border-2 border-[var(--ambiguous-text)] bg-[var(--ambiguous-bg)] p-4 text-[var(--text)]"
          >
            <h2 id="reprocess-dialog-title" className="m-0 text-base font-bold text-[var(--ambiguous-text)]">
              Replace edited fields?
            </h2>
            <p className="mt-1 mb-3 text-sm">
              Re-processing will replace all fields, including your edits.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const job = pendingReprocess;
                  setPendingReprocess(null);
                  dispatch({
                    type: 'SET_TRANSCRIPT',
                    transcript: job.transcript,
                    source: job.source,
                  });
                  executeParse(job.transcript, job.source);
                }}
                className="dp-touch rounded-md bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-hover)]"
              >
                Re-process and replace
              </button>
              <button
                type="button"
                onClick={() => setPendingReprocess(null)}
                className="dp-touch rounded-md border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-[var(--text)]"
              >
                Keep my edits
              </button>
            </div>
          </div>
        )}

        {settingsOpen && (
          <section
            aria-label="Settings"
            className="mb-4 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="m-0 text-base font-bold text-[var(--navy)]">
                Settings (full panel coming in Phase 4)
              </h2>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="dp-touch rounded-md border border-[var(--border)] px-3 py-1.5 text-sm font-medium"
              >
                Close
              </button>
            </div>
            <p className="mt-2 mb-0 text-sm text-[var(--muted)]">
              Hindi wording pending pharmacist review. No transcript or instruction data is saved to browser storage.
            </p>
          </section>
        )}

        <div className="grid grid-cols-1 gap-5 min-[900px]:grid-cols-12">
          {/* Left Column: Voice & Transcript */}
          <div className="space-y-4 min-[900px]:col-span-5">
            <VoiceInput
              speechSupported={speechSupported}
              speechEnabled={true}
              processEnabled={true}
              speechState={speechState}
              speechLanguage={state.settings.speechLanguage}
              transcript={state.transcript}
              interimText={interimText}
              transcriptSource={state.transcriptSource}
              highlights={highlights}
              activeSpan={state.activeHighlightSpan}
              textareaRef={transcriptRef}
              onChangeSpeechLanguage={handleChangeSpeechLanguage}
              onStartSpeech={handleStartSpeech}
              onStopSpeech={handleStopSpeech}
              onChangeTranscript={(transcript) =>
                dispatch({ type: 'SET_TRANSCRIPT', transcript, source: 'typed' })
              }
              onClearTranscript={() => dispatch({ type: 'CLEAR_TRANSCRIPT' })}
              onProcess={() => handleProcess()}
              onLoadPrimaryDemo={handleLoadPrimaryDemo}
              onSelectDemoSample={(transcript) =>
                dispatch({ type: 'SET_TRANSCRIPT', transcript, source: 'demo' })
              }
            />
          </div>

          {/* Right Column: Instruction Review */}
          <div className="min-[900px]:col-span-7">
            <section
              aria-labelledby="instruction-review-heading"
              className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2
                  id="instruction-review-heading"
                  className="m-0 text-lg font-bold text-[var(--navy)]"
                >
                  {reviewHeading}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setPendingReprocess(null);
                    setInterimText('');
                    setSpeechErrorRetryable(false);
                    dispatch({ type: 'NEW_LABEL' });
                  }}
                  className="dp-touch rounded-md border border-[var(--border)] bg-white px-3.5 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg)]"
                >
                  {newLabelText}
                </button>
              </div>

              {state.warnings.length > 0 && (
                <div
                  role="region"
                  aria-label="Parser warnings"
                  className="mb-4 space-y-1.5 rounded-lg border border-[#E79A6B] bg-[#FFF9F4] p-3"
                >
                  {state.warnings.map((w, idx) => (
                    <div
                      key={`${w.code}-${idx}`}
                      className="flex items-start gap-2 text-sm font-medium text-[var(--ambiguous-text)]"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{w.message}</span>
                    </div>
                  ))}
                </div>
              )}

              <ErrorBoundary
                fallbackTitle="Instruction editor error"
                onReset={() => dispatch({ type: 'NEW_LABEL' })}
              >
                <InstructionForm
                  instruction={state.instruction}
                  unparsed={state.unparsed}
                  onUpdateField={(field, value) =>
                    dispatch({ type: 'UPDATE_FIELD', field, value })
                  }
                  onHighlightSpan={(span) =>
                    dispatch({ type: 'SET_HIGHLIGHT_SPAN', span })
                  }
                />
              </ErrorBoundary>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
