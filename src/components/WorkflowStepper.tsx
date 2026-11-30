import { Check } from 'lucide-react';
import { translate } from '../services/translation';
import type { InterfaceLanguage, WorkflowState } from '../types/medication';

interface WorkflowStepperProps {
  current: WorkflowState;
  uiLang: InterfaceLanguage;
}

const STEPS: WorkflowState[] = [
  'draft',
  'needs_clarification',
  'ready_for_review',
  'confirmed',
  'print_requested',
];

export function WorkflowStepper({ current, uiLang }: WorkflowStepperProps) {
  const currentIndex = STEPS.indexOf(current);
  const currentLabel = translate(`ui.step.${current}`, uiLang).text;

  return (
    <nav
      aria-label="Workflow progress"
      className="border-b border-[var(--border)] bg-[var(--card)]"
    >
      <div className="mx-auto max-w-[1320px] px-4 py-2.5 sm:px-6">
        <div className="dp-sr-only" aria-live="polite">
          Current step: {currentLabel}
        </div>
        <ol className="m-0 flex list-none flex-wrap items-center gap-2 p-0 sm:gap-3">
          {STEPS.map((step, index) => {
            const label = translate(`ui.step.${step}`, uiLang).text;
            const isCurrent = step === current;
            const isCompleted = index < currentIndex;

            return (
              <li key={step} className="flex items-center gap-2">
                <span
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ${
                    isCurrent
                      ? 'bg-[var(--brand)] text-white'
                      : isCompleted
                        ? 'bg-[var(--ok-bg)] text-[var(--ok-text)]'
                        : 'bg-[var(--bg)] text-[var(--muted)]'
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <span className="text-xs font-bold">{index + 1}.</span>
                  )}
                  <span>{label}</span>
                </span>
                {index < STEPS.length - 1 && (
                  <span aria-hidden="true" className="text-xs text-[var(--muted)]">
                    ›
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
