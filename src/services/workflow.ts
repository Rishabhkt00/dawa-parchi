import type { FieldKey } from '../config/validation';
import type {
  ConfirmedSnapshot,
  Field,
  InterfaceLanguage,
  LabelLanguage,
  LabelSize,
  MedicationInstruction,
  ParseWarning,
  PrintStatus,
  RecentLabelEntry,
  SpeechLanguage,
  TranscriptSource,
  UnparsedToken,
  WorkflowState,
} from '../types/medication';
import { computeSnapshotHash, createConfirmedSnapshot } from './snapshot';
import { createEmptyInstruction, getValidationReport, pruneAcknowledged } from './validation';

export interface AppSettings {
  interfaceLanguage: InterfaceLanguage;
  labelLanguage: LabelLanguage;
  speechLanguage: SpeechLanguage;
  labelSize: LabelSize;
}

export interface AppState {
  workflow: WorkflowState;
  transcript: string;
  transcriptSource: TranscriptSource;
  hasProcessed: boolean;
  hasManualEdits: boolean;
  instruction: MedicationInstruction;
  unparsed: UnparsedToken[];
  warnings: ParseWarning[];
  acknowledged: string[];
  snapshot: ConfirmedSnapshot | null;
  printStatus: PrintStatus;
  printLock: boolean;
  recentLabels: RecentLabelEntry[];
  viewingRecentId: string | null;
  settings: AppSettings;
  bannerMessage: string | null;
  bannerTone: 'info' | 'warning' | 'error';
  activeHighlightSpan: [number, number] | null;
}

export type AppAction =
  | { type: 'SET_TRANSCRIPT'; transcript: string; source?: TranscriptSource }
  | { type: 'APPEND_SPEECH_FINAL'; text: string }
  | { type: 'CLEAR_TRANSCRIPT' }
  | {
      type: 'PROCESS_RESULT';
      transcript: string;
      instruction: MedicationInstruction;
      unparsed: UnparsedToken[];
      warnings: ParseWarning[];
      source?: TranscriptSource;
      preserveBanner?: boolean;
    }
  | {
      type: 'UPDATE_FIELD';
      field: FieldKey;
      value: Field<unknown>;
    }
  | { type: 'TOGGLE_ACK'; key: string }
  | { type: 'CONFIRM'; now?: number }
  | { type: 'EDIT_FROM_PREVIEW' }
  | { type: 'PRINT_REQUEST' }
  | { type: 'PRINT_COMPLETED'; status: PrintStatus }
  | { type: 'NEW_LABEL' }
  | { type: 'UPDATE_SETTINGS'; patch: Partial<AppSettings> }
  | { type: 'VIEW_RECENT'; id: string | null }
  | { type: 'CLEAR_RECENT' }
  | { type: 'SET_BANNER'; message: string | null; tone?: 'info' | 'warning' | 'error' }
  | { type: 'SET_HIGHLIGHT_SPAN'; span: [number, number] | null };

export function createInitialState(): AppState {
  return {
    workflow: 'draft',
    transcript: '',
    transcriptSource: 'typed',
    hasProcessed: false,
    hasManualEdits: false,
    instruction: createEmptyInstruction(),
    unparsed: [],
    warnings: [],
    acknowledged: [],
    snapshot: null,
    printStatus: 'not_requested',
    printLock: false,
    recentLabels: [],
    viewingRecentId: null,
    settings: {
      interfaceLanguage: 'en',
      labelLanguage: 'en',
      speechLanguage: 'en-IN',
      labelSize: '58mm',
    },
    bannerMessage: null,
    bannerTone: 'info',
    activeHighlightSpan: null,
  };
}

function deriveReviewWorkflow(
  instruction: MedicationInstruction,
  acknowledged: string[],
): 'needs_clarification' | 'ready_for_review' {
  const report = getValidationReport(instruction, acknowledged);
  return report.canConfirm ? 'ready_for_review' : 'needs_clarification';
}

export function canPrintFromState(state: AppState): boolean {
  if (state.workflow !== 'confirmed') return false;
  if (!state.snapshot) return false;
  if (state.printLock) return false;
  const currentHash = computeSnapshotHash(
    state.instruction,
    state.settings.labelLanguage,
    state.acknowledged,
  );
  return currentHash === state.snapshot.hash;
}

export function workflowReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'SET_TRANSCRIPT': {
      return {
        ...state,
        transcript: action.transcript,
        transcriptSource: action.source ?? 'typed',
        viewingRecentId: null,
      };
    }

    case 'APPEND_SPEECH_FINAL': {
      const addition = action.text.trim();
      if (!addition) return state;
      const prefix = state.transcript.trimEnd();
      const next = prefix ? `${prefix} ${addition}` : addition;
      return {
        ...state,
        transcript: next,
        transcriptSource: 'speech',
        viewingRecentId: null,
      };
    }

    case 'CLEAR_TRANSCRIPT': {
      return {
        ...state,
        transcript: '',
        transcriptSource: 'typed',
        activeHighlightSpan: null,
      };
    }

    case 'PROCESS_RESULT': {
      const prunedAck = pruneAcknowledged(action.instruction, []);
      const nextWorkflow = deriveReviewWorkflow(action.instruction, prunedAck);
      return {
        ...state,
        workflow: nextWorkflow,
        transcript: action.transcript,
        transcriptSource: action.source ?? state.transcriptSource,
        hasProcessed: true,
        hasManualEdits: false,
        instruction: action.instruction,
        unparsed: action.unparsed,
        warnings: action.warnings,
        acknowledged: prunedAck,
        snapshot: null,
        printStatus: 'not_requested',
        printLock: false,
        viewingRecentId: null,
        bannerMessage: action.preserveBanner ? state.bannerMessage : null,
      };
    }

    case 'UPDATE_FIELD': {
      const nextInstruction = {
        ...state.instruction,
        [action.field]: action.value,
      } as MedicationInstruction;
      const nextAck = pruneAcknowledged(nextInstruction, state.acknowledged);
      const nextWorkflow =
        state.workflow === 'draft' && !state.hasProcessed
          ? deriveReviewWorkflow(nextInstruction, nextAck)
          : deriveReviewWorkflow(nextInstruction, nextAck);

      // S7: Any edit after confirmation invalidates the confirmation snapshot.
      const wasConfirmedOrPrint =
        state.workflow === 'confirmed' || state.workflow === 'print_requested';

      return {
        ...state,
        workflow: nextWorkflow,
        instruction: nextInstruction,
        acknowledged: nextAck,
        hasManualEdits: true,
        snapshot: wasConfirmedOrPrint ? null : state.snapshot,
        printStatus: wasConfirmedOrPrint ? 'not_requested' : state.printStatus,
        printLock: false,
        viewingRecentId: null,
      };
    }

    case 'TOGGLE_ACK': {
      const exists = state.acknowledged.includes(action.key);
      const nextAck = exists
        ? state.acknowledged.filter((k) => k !== action.key)
        : [...state.acknowledged, action.key];
      const prunedAck = pruneAcknowledged(state.instruction, nextAck);
      const nextWorkflow = deriveReviewWorkflow(state.instruction, prunedAck);
      const wasConfirmedOrPrint =
        state.workflow === 'confirmed' || state.workflow === 'print_requested';

      return {
        ...state,
        workflow: nextWorkflow,
        acknowledged: prunedAck,
        snapshot: wasConfirmedOrPrint ? null : state.snapshot,
        printStatus: wasConfirmedOrPrint ? 'not_requested' : state.printStatus,
        printLock: false,
      };
    }

    case 'CONFIRM': {
      if (state.workflow !== 'ready_for_review') {
        return state;
      }
      const report = getValidationReport(state.instruction, state.acknowledged);
      if (!report.canConfirm) {
        return {
          ...state,
          workflow: 'needs_clarification',
        };
      }
      const now = action.now ?? Date.now();
      const snapshot = createConfirmedSnapshot(
        state.instruction,
        state.settings.labelLanguage,
        state.acknowledged,
        now,
      );
      const entry: RecentLabelEntry = {
        id: `${snapshot.hash}-${now}`,
        snapshot,
        size: state.settings.labelSize,
      };
      const recentLabels = [entry, ...state.recentLabels].slice(0, 10);

      return {
        ...state,
        workflow: 'confirmed',
        snapshot,
        printStatus: 'not_requested',
        printLock: false,
        recentLabels,
        viewingRecentId: null,
      };
    }

    case 'EDIT_FROM_PREVIEW': {
      if (state.workflow !== 'confirmed' && state.workflow !== 'print_requested') {
        return state;
      }
      return {
        ...state,
        workflow: deriveReviewWorkflow(state.instruction, state.acknowledged),
        snapshot: null,
        printStatus: 'not_requested',
        printLock: false,
        viewingRecentId: null,
      };
    }

    case 'PRINT_REQUEST': {
      if (!canPrintFromState(state)) {
        return state;
      }
      return {
        ...state,
        workflow: 'print_requested',
        printStatus: 'dialog_requested',
        printLock: true,
      };
    }

    case 'PRINT_COMPLETED': {
      if (state.workflow !== 'print_requested' && action.status !== 'unavailable') {
        return {
          ...state,
          printLock: false,
        };
      }
      return {
        ...state,
        workflow: state.snapshot ? 'confirmed' : state.workflow,
        printStatus: action.status,
        printLock: false,
      };
    }

    case 'NEW_LABEL': {
      return {
        ...state,
        workflow: 'draft',
        transcript: '',
        transcriptSource: 'typed',
        hasProcessed: false,
        hasManualEdits: false,
        instruction: createEmptyInstruction(),
        unparsed: [],
        warnings: [],
        acknowledged: [],
        snapshot: null,
        printStatus: 'not_requested',
        printLock: false,
        viewingRecentId: null,
        bannerMessage: null,
        activeHighlightSpan: null,
      };
    }

    case 'UPDATE_SETTINGS': {
      const nextSettings = {
        ...state.settings,
        ...action.patch,
      };
      const languageChanged =
        action.patch.labelLanguage !== undefined &&
        action.patch.labelLanguage !== state.settings.labelLanguage;
      const wasConfirmedOrPrint =
        state.workflow === 'confirmed' || state.workflow === 'print_requested';

      // S7: changing labelLanguage invalidates confirmation because the pharmacist
      // must review and confirm the wording in the target language.
      // Label size is layout only and does NOT invalidate confirmation.
      if (languageChanged && wasConfirmedOrPrint) {
        return {
          ...state,
          settings: nextSettings,
          workflow: deriveReviewWorkflow(state.instruction, state.acknowledged),
          snapshot: null,
          printStatus: 'not_requested',
          printLock: false,
        };
      }

      return {
        ...state,
        settings: nextSettings,
      };
    }

    case 'VIEW_RECENT': {
      return {
        ...state,
        viewingRecentId: action.id,
      };
    }

    case 'CLEAR_RECENT': {
      return {
        ...state,
        recentLabels: [],
        viewingRecentId: null,
      };
    }

    case 'SET_BANNER': {
      return {
        ...state,
        bannerMessage: action.message,
        bannerTone: action.tone ?? 'info',
      };
    }

    case 'SET_HIGHLIGHT_SPAN': {
      return {
        ...state,
        activeHighlightSpan: action.span,
      };
    }

    default:
      return state;
  }
}
