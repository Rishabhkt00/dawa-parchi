import { AlertTriangle } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ConfirmationCard } from './components/ConfirmationCard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HeroIntro } from './components/HeroIntro';
import { InstructionForm } from './components/InstructionForm';
import { Label } from './components/Label';
import { LabelPreview, RecentLabels } from './components/LabelPreview';
import { SettingsPanel } from './components/SettingsPanel';
import { StatusBanner } from './components/StatusBanner';
import type { TranscriptSpanHighlight } from './components/TranscriptEditor';
import { VoiceInput } from './components/VoiceInput';
import { WorkflowStepper } from './components/WorkflowStepper';
import { PRIMARY_DEMO_SAMPLE } from './data/demoSamples';
import { parseInstruction } from './services/instructionParser';
import { BrowserPrintService, type PrintService } from './services/printing';
import {
  getSpeechErrorMessage,
  WebSpeechService,
  type SpeechService,
  type SpeechState,
} from './services/speechRecognition';
import { translate } from './services/translation';
import { canPrintFromState, createInitialState, workflowReducer } from './services/workflow';
import type { MedicationInstruction, SpeechLanguage, TranscriptSource } from './types/medication';

interface AppProps {
  speechService?: SpeechService;
  printService?: PrintService;
}

const FLAG_ORDER: Array<{ key: keyof MedicationInstruction; inputId: string }> = [
  { key: 'medicineName', inputId: 'input-medicine-name' },
  { key: 'strength', inputId: 'input-strength-amount' },
  { key: 'dose', inputId: 'input-dose-amount' },
  { key: 'frequency', inputId: 'input-frequency-n' },
  { key: 'duration', inputId: 'input-duration-amount' },
  { key: 'route', inputId: 'input-route' },
];

export function App({ speechService: injectedSpeechService, printService: injectedPrintService }: AppProps) {
  const speechService = useMemo(
    () => injectedSpeechService ?? new WebSpeechService(),
    [injectedSpeechService],
  );
  const printService = useMemo(
    () => injectedPrintService ?? new BrowserPrintService(),
    [injectedPrintService],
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
  const [isPrinting, setIsPrinting] = useState(false);
  const [heroHidden, setHeroHidden] = useState(false);
  const [medicineAlternatives, setMedicineAlternatives] = useState<string[]>([]);

  const transcriptRef = useRef<HTMLTextAreaElement | null>(null);
  const speechLangRef = useRef<SpeechLanguage>(state.settings.speechLanguage);
  const speechStateRef = useRef<SpeechState>(speechState);
  const latestInstructionRef = useRef(state.instruction);
  const latestHasManualEditsRef = useRef(state.hasManualEdits);
  const latestTranscriptRef = useRef(state.transcript);
  const lastAutoParsedTranscriptRef = useRef('');

  useEffect(() => { speechLangRef.current = state.settings.speechLanguage; });
  useEffect(() => { speechStateRef.current = speechState; });
  useEffect(() => {
    latestInstructionRef.current = state.instruction;
    latestHasManualEditsRef.current = state.hasManualEdits;
    latestTranscriptRef.current = state.transcript;
    if (!state.transcript) {
      lastAutoParsedTranscriptRef.current = '';
    }
  });

  const focusFirstFlagged = useCallback((instruction: MedicationInstruction) => {
    requestAnimationFrame(() => {
      for (const item of FLAG_ORDER) {
        if (instruction[item.key].status !== 'ok') {
          document.getElementById(item.inputId)?.focus();
          break;
        }
      }
    });
  }, []);

  const speechSupported = speechService.isSupported();

  // Auto-parse spoken final results as they arrive unless manual field edits exist.
  useEffect(() => {
    if (
      state.transcriptSource === 'speech' &&
      !state.hasManualEdits &&
      state.transcript.trim() &&
      lastAutoParsedTranscriptRef.current !== state.transcript
    ) {
      const parsed = parseInstruction(state.transcript);
      lastAutoParsedTranscriptRef.current = parsed.transcript;
      dispatch({
        type: 'PROCESS_RESULT',
        transcript: parsed.transcript,
        instruction: parsed.instruction,
        unparsed: parsed.unparsed,
        warnings: parsed.warnings,
        source: 'speech',
        preserveBanner: true,
      });
    }
  }, [state.transcript, state.transcriptSource, state.hasManualEdits]);

  useEffect(() => {
    speechService.onInterim((text) => setInterimText(text));
    speechService.onFinal((text) => {
      setInterimText('');
      dispatch({ type: 'APPEND_SPEECH_FINAL', text });
    });
    speechService.onAlternatives?.((alts) => {
      const names: string[] = [];
      const seen = new Set<string>();
      for (const alt of alts) {
        const parsedAlt = parseInstruction(alt);
        const cand = parsedAlt.instruction.medicineName.value?.trim();
        if (cand && !seen.has(cand)) {
          seen.add(cand);
          names.push(cand);
        }
      }
      if (names.length > 0) {
        setMedicineAlternatives(names.slice(0, 5));
      }
    });
    speechService.onState((nextState) => setSpeechState(nextState));
    speechService.onError((code) => {
      setInterimText('');
      const retryable = ['not-allowed', 'service-not-allowed', 'network', 'no-speech', 'unknown'].includes(code);
      setSpeechErrorRetryable(retryable);
      dispatch({ type: 'SET_BANNER', message: getSpeechErrorMessage(code), tone: 'error' });
    });
    speechService.onEnd?.((reason) => {
      if (reason === 'natural' && speechStateRef.current !== 'error') {
        dispatch({ type: 'SET_BANNER', message: 'Listening stopped. Tap the microphone to continue.', tone: 'info' });
      }
      if (!latestHasManualEditsRef.current && latestTranscriptRef.current.trim()) {
        focusFirstFlagged(latestInstructionRef.current);
      }
    });
  }, [speechService, focusFirstFlagged]);

  const handleStartSpeech = useCallback(() => {
    setSpeechErrorRetryable(false);
    dispatch({ type: 'SET_BANNER', message: null });
    speechService.start({ lang: speechLangRef.current });
  }, [speechService]);

  const handleStopSpeech = useCallback(() => { speechService.stop(); }, [speechService]);

  const handleChangeSpeechLanguage = useCallback((speechLanguage: SpeechLanguage) => {
    const wasListening = speechStateRef.current === 'listening' || speechStateRef.current === 'requesting';
    dispatch({ type: 'UPDATE_SETTINGS', patch: { speechLanguage } });
    if (wasListening) {
      speechService.stop();
      speechService.start({ lang: speechLanguage });
    }
  }, [speechService]);

  const executeParse = useCallback((rawTranscript: string, source: TranscriptSource) => {
    if (!rawTranscript.trim()) {
      dispatch({ type: 'SET_BANNER', message: 'The transcript is empty. Speak or type an instruction first.', tone: 'warning' });
      transcriptRef.current?.focus();
      return;
    }
    const parsed = parseInstruction(rawTranscript);
    lastAutoParsedTranscriptRef.current = parsed.transcript;
    dispatch({ type: 'PROCESS_RESULT', transcript: parsed.transcript, instruction: parsed.instruction, unparsed: parsed.unparsed, warnings: parsed.warnings, source });
    focusFirstFlagged(parsed.instruction);
  }, [focusFirstFlagged]);

  const handleProcess = useCallback((overrideTranscript?: string, overrideSource?: TranscriptSource) => {
    const targetTranscript = overrideTranscript ?? state.transcript;
    const targetSource = overrideSource ?? state.transcriptSource;
    if (state.hasManualEdits && state.hasProcessed) {
      setPendingReprocess({ transcript: targetTranscript, source: targetSource });
      return;
    }
    executeParse(targetTranscript, targetSource);
  }, [state.transcript, state.transcriptSource, state.hasManualEdits, state.hasProcessed, executeParse]);

  const handleLoadPrimaryDemo = useCallback((demoTranscript: string) => {
    if (state.hasManualEdits && state.hasProcessed) {
      setPendingReprocess({ transcript: demoTranscript, source: 'demo' });
      return;
    }
    dispatch({ type: 'SET_TRANSCRIPT', transcript: demoTranscript, source: 'demo' });
    executeParse(demoTranscript, 'demo');
  }, [state.hasManualEdits, state.hasProcessed, executeParse]);

  const handlePrint = useCallback(async () => {
    if (!canPrintFromState(state) || isPrinting) return;
    setIsPrinting(true);
    dispatch({ type: 'PRINT_REQUEST' });
    try {
      const result = await printService.print({ labelSize: state.settings.labelSize });
      dispatch({ type: 'PRINT_COMPLETED', status: result.status });
    } catch {
      dispatch({ type: 'PRINT_COMPLETED', status: 'unavailable' });
    } finally {
      setIsPrinting(false);
    }
  }, [state, isPrinting, printService]);

  const highlights: TranscriptSpanHighlight[] = useMemo(() => {
    if (!state.hasProcessed) return [];
    const list: TranscriptSpanHighlight[] = [];
    const seenSpans = new Set<string>();
    const addSpan = (field: string, label: string, span: [number, number] | undefined) => {
      if (!span) return;
      const key = `${span[0]}:${span[1]}`;
      if (seenSpans.has(key)) return;
      seenSpans.add(key);
      list.push({ field, label, span });
    };
    const entries: Array<[keyof MedicationInstruction, string]> = [
      ['medicineName', 'Medicine'], ['strength', 'Strength'], ['dose', 'Dose'],
      ['route', 'Route'], ['frequency', 'Frequency'], ['times', 'Times'],
      ['food', 'Food'], ['duration', 'Duration'], ['extra', 'Extra'],
    ];
    for (const [key, label] of entries) {
      const f = state.instruction[key];
      addSpan(key, label, f.span);
      for (const s of f.spans ?? []) addSpan(key, label, s);
      for (const s of f.candidateSpans ?? []) addSpan(key, label, s);
    }
    return list;
  }, [state.hasProcessed, state.instruction]);

  const uiLang = state.settings.interfaceLanguage;
  const reviewHeading = translate('ui.instructionReview', uiLang).text;
  const newLabelText = translate('ui.newLabel', uiLang).text;
  const isConfirmed = state.workflow === 'confirmed' || state.workflow === 'print_requested';
  const canPrint = canPrintFromState(state);
  const printRoot = document.getElementById('print-root');

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Header
        uiLang={uiLang}
        onChangeUiLang={(interfaceLanguage) => dispatch({ type: 'UPDATE_SETTINGS', patch: { interfaceLanguage } })}
        onOpenSettings={() => setSettingsOpen((o) => !o)}
      />
      <WorkflowStepper current={state.workflow} uiLang={uiLang} />

      <main className="mx-auto max-w-[1320px] px-4 py-5 sm:px-6">
        <StatusBanner
          message={state.bannerMessage}
          tone={state.bannerTone}
          actionLabel={speechErrorRetryable ? 'Retry' : undefined}
          onAction={speechErrorRetryable ? handleStartSpeech : undefined}
          onDismiss={() => { setSpeechErrorRetryable(false); dispatch({ type: 'SET_BANNER', message: null }); }}
        />

        {!heroHidden && (
          <HeroIntro
            uiLang={uiLang}
            onTryDemo={() => handleLoadPrimaryDemo(PRIMARY_DEMO_SAMPLE.transcript)}
            onDismiss={() => setHeroHidden(true)}
          />
        )}

        {pendingReprocess && (
          <div role="alertdialog" aria-modal="true" aria-labelledby="reprocess-dialog-title" className="mb-4 rounded-xl border-2 border-[var(--ambiguous-text)] bg-[var(--ambiguous-bg)] p-4">
            <h2 id="reprocess-dialog-title" className="m-0 text-base font-bold text-[var(--ambiguous-text)]">Replace edited fields?</h2>
            <p className="mt-1 mb-3 text-sm">Re-processing will replace all fields, including your edits.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => { const job = pendingReprocess; setPendingReprocess(null); dispatch({ type: 'SET_TRANSCRIPT', transcript: job.transcript, source: job.source }); executeParse(job.transcript, job.source); }} className="dp-touch rounded-md bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-hover)]">Re-process and replace</button>
              <button type="button" onClick={() => setPendingReprocess(null)} className="dp-touch rounded-md border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-[var(--text)]">Keep my edits</button>
            </div>
          </div>
        )}

        {settingsOpen && (
          <SettingsPanel
            settings={state.settings}
            onUpdateSettings={(patch) => dispatch({ type: 'UPDATE_SETTINGS', patch })}
            onClose={() => setSettingsOpen(false)}
          />
        )}

        <div className="grid grid-cols-1 gap-5 min-[900px]:grid-cols-12">
          {/* Left: Voice & Transcript */}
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
              onChangeTranscript={(transcript) => dispatch({ type: 'SET_TRANSCRIPT', transcript, source: 'typed' })}
              onClearTranscript={() => { setMedicineAlternatives([]); dispatch({ type: 'CLEAR_TRANSCRIPT' }); }}
              onProcess={() => handleProcess()}
              onLoadPrimaryDemo={(t) => { setMedicineAlternatives([]); handleLoadPrimaryDemo(t); }}
              onSelectDemoSample={(transcript) => { setMedicineAlternatives([]); dispatch({ type: 'SET_TRANSCRIPT', transcript, source: 'demo' }); }}
            />

            {/* Recent labels */}
            <RecentLabels
              entries={state.recentLabels}
              viewingId={state.viewingRecentId}
              onView={(id) => dispatch({ type: 'VIEW_RECENT', id })}
              onClear={() => dispatch({ type: 'CLEAR_RECENT' })}
            />
          </div>

          {/* Right: Instruction Review + Confirmation + Preview */}
          <div className="space-y-4 min-[900px]:col-span-7">
            <section aria-labelledby="instruction-review-heading" className="dp-card p-4 sm:p-5">
              <div className={`flex flex-wrap items-center justify-between gap-2 ${!isConfirmed || state.warnings.length > 0 ? 'mb-4 border-b border-[var(--border)] pb-3' : ''}`}>
                <h2 id="instruction-review-heading" className="m-0 text-lg font-bold tracking-tight text-[var(--navy)]">{reviewHeading}</h2>
                <button type="button" onClick={() => { setPendingReprocess(null); setInterimText(''); setSpeechErrorRetryable(false); setMedicineAlternatives([]); dispatch({ type: 'NEW_LABEL' }); }} className="dp-touch rounded-lg border border-[var(--border)] bg-white px-3.5 py-2 text-sm font-semibold text-[var(--text)] shadow-2xs transition-colors hover:bg-[var(--surface)]">{newLabelText}</button>
              </div>

              {state.warnings.length > 0 && (
                <div role="region" aria-label="Parser warnings" className="mb-4 space-y-1.5 rounded-lg border border-[#E79A6B] bg-[#FFF9F4] p-3">
                  {state.warnings.map((w, idx) => (
                    <div key={`${w.code}-${idx}`} className="flex items-start gap-2 text-sm font-medium text-[var(--ambiguous-text)]">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{w.message}</span>
                    </div>
                  ))}
                </div>
              )}

              {!isConfirmed && (
                <ErrorBoundary fallbackTitle="Instruction editor error" onReset={() => dispatch({ type: 'NEW_LABEL' })}>
                  <InstructionForm
                    instruction={state.instruction}
                    unparsed={state.unparsed}
                    medicineAlternatives={medicineAlternatives}
                    onUpdateField={(field, value) => dispatch({ type: 'UPDATE_FIELD', field, value })}
                    onHighlightSpan={(span) => dispatch({ type: 'SET_HIGHLIGHT_SPAN', span })}
                  />
                </ErrorBoundary>
              )}
            </section>

            {/* Confirmation Card */}
            {state.hasProcessed || state.hasManualEdits || state.workflow !== 'draft' ? (
              <ConfirmationCard
                instruction={state.instruction}
                acknowledged={state.acknowledged}
                snapshot={state.snapshot}
                onToggleAck={(key) => dispatch({ type: 'TOGGLE_ACK', key })}
                onConfirm={() => dispatch({ type: 'CONFIRM' })}
                onEditFromPreview={() => dispatch({ type: 'EDIT_FROM_PREVIEW' })}
              />
            ) : null}

            {/* Label Preview */}
            {isConfirmed && state.snapshot && (
              <LabelPreview
                snapshot={state.snapshot}
                size={state.settings.labelSize}
                onPrint={handlePrint}
                onEdit={() => dispatch({ type: 'EDIT_FROM_PREVIEW' })}
                printLock={!canPrint || isPrinting}
              />
            )}
          </div>
        </div>
      </main>

      {/* Print Root portal — renders label for browser print only */}
      {isConfirmed && state.snapshot && printRoot
        ? createPortal(
            <div id="dp-print-label-mount" style={{ padding: 0, margin: 0 }}>
              <style id="dp-page-size">{`
                @page {
                  size: ${state.settings.labelSize === '80mm' ? '80mm' : '58mm'} auto;
                  margin: 0;
                }
              `}</style>
              <Label snapshot={state.snapshot} size={state.settings.labelSize} />
            </div>,
            printRoot,
          )
        : null}
    </div>
  );
}

export default App;
