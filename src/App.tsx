import { useReducer, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { InstructionForm } from './components/InstructionForm';
import { StatusBanner } from './components/StatusBanner';
import { VoiceInput } from './components/VoiceInput';
import { WorkflowStepper } from './components/WorkflowStepper';
import { translate } from './services/translation';
import { createInitialState, workflowReducer } from './services/workflow';

export function App() {
  const [state, dispatch] = useReducer(workflowReducer, undefined, createInitialState);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const transcriptRef = useRef<HTMLTextAreaElement | null>(null);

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
          onDismiss={() => dispatch({ type: 'SET_BANNER', message: null })}
        />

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
              speechSupported={false}
              speechEnabled={false}
              processEnabled={false}
              speechState="idle"
              speechLanguage={state.settings.speechLanguage}
              transcript={state.transcript}
              interimText=""
              transcriptSource={state.transcriptSource}
              highlights={[]}
              activeSpan={state.activeHighlightSpan}
              textareaRef={transcriptRef}
              onChangeSpeechLanguage={(speechLanguage) =>
                dispatch({ type: 'UPDATE_SETTINGS', patch: { speechLanguage } })
              }
              onStartSpeech={() => {}}
              onStopSpeech={() => {}}
              onChangeTranscript={(transcript) =>
                dispatch({ type: 'SET_TRANSCRIPT', transcript, source: 'typed' })
              }
              onClearTranscript={() => dispatch({ type: 'CLEAR_TRANSCRIPT' })}
              onProcess={() => {}}
              onLoadDemo={(transcript) =>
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
                  onClick={() => dispatch({ type: 'NEW_LABEL' })}
                  className="dp-touch rounded-md border border-[var(--border)] bg-white px-3.5 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg)]"
                >
                  {newLabelText}
                </button>
              </div>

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
