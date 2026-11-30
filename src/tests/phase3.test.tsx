import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Label } from '../components/Label';
import { createConfirmedSnapshot, computeSnapshotHash } from '../services/snapshot';
import { createInitialState, workflowReducer } from '../services/workflow';
import type { ConfirmedSnapshot, MedicationInstruction } from '../types/medication';
import App from '../App';

// ─── Helpers ────────────────────────────────────────────────────────────────

function makeFullInstruction(): MedicationInstruction {
  return {
    medicineName: { value: 'Paracetamol', status: 'ok', origin: 'spoken', span: [0, 11] },
    strength: { value: { amount: 500, unit: 'mg' }, status: 'ok', origin: 'spoken', span: [12, 18] },
    dose: { value: { amount: 1, form: 'tablet' }, status: 'ok', origin: 'spoken', span: [20, 30] },
    route: { value: null, status: 'missing' },
    frequency: { value: { kind: 'times_per_day', n: 2 }, status: 'ok', origin: 'derived', ruleId: 'D1' },
    times: { value: ['morning', 'evening'], status: 'ok', origin: 'spoken', span: [31, 50] },
    food: { value: 'after_food', status: 'ok', origin: 'spoken', span: [51, 68] },
    duration: { value: { amount: 5, unit: 'day' }, status: 'ok', origin: 'spoken', span: [69, 79] },
    extra: { value: null, status: 'missing' },
    warning: { value: null, status: 'missing' },
  };
}

function makeSnapshot(instruction: MedicationInstruction, lang: 'hi' | 'en' = 'en'): ConfirmedSnapshot {
  return createConfirmedSnapshot(instruction, lang, [], 1700000000000);
}

// ─── Snapshot hash tests ─────────────────────────────────────────────────────

describe('Snapshot hash (FNV-1a)', () => {
  it('is stable for the same inputs', () => {
    const instr = makeFullInstruction();
    const h1 = computeSnapshotHash(instr, 'en', []);
    const h2 = computeSnapshotHash(instr, 'en', []);
    expect(h1).toBe(h2);
  });

  it('changes when labelLanguage changes', () => {
    const instr = makeFullInstruction();
    expect(computeSnapshotHash(instr, 'en', [])).not.toBe(
      computeSnapshotHash(instr, 'hi', [])
    );
  });

  it('changes when acknowledged changes', () => {
    const instr = makeFullInstruction();
    expect(computeSnapshotHash(instr, 'en', [])).not.toBe(
      computeSnapshotHash(instr, 'en', ['dose:missing'])
    );
  });

  it('is order-insensitive for acknowledged', () => {
    const instr = makeFullInstruction();
    expect(computeSnapshotHash(instr, 'en', ['a', 'b'])).toBe(
      computeSnapshotHash(instr, 'en', ['b', 'a'])
    );
  });
});

// ─── Reducer / workflow state machine ────────────────────────────────────────

describe('Workflow reducer — S7 post-confirmation invalidation', () => {
  it('invalidates snapshot on UPDATE_FIELD after CONFIRM', () => {
    let state = createInitialState();

    // Simulate having a confirmed state
    state = workflowReducer(state, {
      type: 'PROCESS_RESULT',
      transcript: 'Paracetamol',
      instruction: makeFullInstruction(),
      unparsed: [],
      warnings: [],
    });
    state = workflowReducer(state, { type: 'CONFIRM' });
    expect(state.workflow).toBe('confirmed');
    expect(state.snapshot).not.toBeNull();

    // Any edit must invalidate
    state = workflowReducer(state, {
      type: 'UPDATE_FIELD',
      field: 'dose',
      value: { value: { amount: 2, form: 'tablet' }, status: 'ok', origin: 'manual' },
    });
    expect(state.snapshot).toBeNull();
    expect(state.workflow).not.toBe('confirmed');
  });

  it('NEW_LABEL resets to draft with empty instruction', () => {
    let state = createInitialState();
    state = workflowReducer(state, { type: 'SET_TRANSCRIPT', transcript: 'Paracetamol 500 mg', source: 'typed' });
    state = workflowReducer(state, { type: 'NEW_LABEL' });
    expect(state.workflow).toBe('draft');
    expect(state.transcript).toBe('');
    expect(state.instruction.medicineName.value).toBeNull();
    expect(state.snapshot).toBeNull();
  });

  it('EDIT_FROM_PREVIEW returns to review when confirmed', () => {
    let state = createInitialState();
    state = workflowReducer(state, {
      type: 'PROCESS_RESULT',
      transcript: 'Paracetamol',
      instruction: makeFullInstruction(),
      unparsed: [],
      warnings: [],
    });
    state = workflowReducer(state, { type: 'CONFIRM' });
    expect(state.workflow).toBe('confirmed');

    state = workflowReducer(state, { type: 'EDIT_FROM_PREVIEW' });
    expect(state.snapshot).toBeNull();
    expect(['needs_clarification', 'ready_for_review'].includes(state.workflow)).toBe(true);
  });
});

// ─── Label component ─────────────────────────────────────────────────────────

describe('Label component (Phase 3)', () => {
  it('renders medicine name verbatim (S3)', () => {
    const snap = makeSnapshot(makeFullInstruction(), 'en');
    const { getByTestId } = render(<Label snapshot={snap} size="58mm" />);
    const label = getByTestId('dp-label');
    expect(label).toBeInTheDocument();
    expect(label.textContent).toContain('Paracetamol');
  });

  it('renders strength "500 mg" in label', () => {
    const snap = makeSnapshot(makeFullInstruction(), 'en');
    render(<Label snapshot={snap} size="58mm" />);
    expect(screen.getByTestId('dp-label').textContent).toContain('500 mg');
  });

  it('renders Hindi label with lang="hi" on root', () => {
    const snap = makeSnapshot(makeFullInstruction(), 'hi');
    const { getByTestId } = render(<Label snapshot={snap} size="58mm" />);
    expect(getByTestId('dp-label').getAttribute('lang')).toBe('hi');
  });

  it('renders 80mm variant with dp-label--80mm class', () => {
    const snap = makeSnapshot(makeFullInstruction(), 'en');
    const { getByTestId } = render(<Label snapshot={snap} size="80mm" />);
    expect(getByTestId('dp-label').className).toContain('dp-label--80mm');
  });

  it('S6: does not render strength row when strength is missing', () => {
    const instr = makeFullInstruction();
    instr.strength = { value: null, status: 'missing' };
    const snap = makeSnapshot(instr, 'en');
    render(<Label snapshot={snap} size="58mm" />);
    // Should still render medicine name, but no "mg" text
    expect(screen.getByTestId('dp-label').textContent).not.toContain('mg');
  });

  it('S8: label footer says "Confirmed by pharmacist" not "verified" or "correct"', () => {
    const snap = makeSnapshot(makeFullInstruction(), 'en');
    render(<Label snapshot={snap} size="58mm" />);
    const text = screen.getByTestId('dp-label').textContent ?? '';
    expect(text.toLowerCase()).toContain('confirmed by pharmacist');
    expect(text.toLowerCase()).not.toContain('verified');
    expect(text.toLowerCase()).not.toContain('clinically correct');
    expect(text.toLowerCase()).not.toContain('safe');
  });
});

// ─── Confirmation flow in App ─────────────────────────────────────────────────

describe('Confirmation flow — App integration', () => {
  it('Load demo -> auto-parses -> shows confirmation card -> confirm -> label preview', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Load demo triggers parse
    await user.click(screen.getByRole('button', { name: 'Load demo' }));

    // All fields should be ok after full demo parse, so we see CONFIRM button
    expect(screen.getByRole('button', { name: /CONFIRM & GENERATE LABEL/i })).toBeInTheDocument();

    // Confirm
    await user.click(screen.getByRole('button', { name: /CONFIRM & GENERATE LABEL/i }));

    // Label preview appears with medicine name
    expect(screen.getByRole('button', { name: 'Print label' })).toBeInTheDocument();
    // "Confirmed by pharmacist" badge (S8)
    expect(screen.getByRole('status')).toHaveTextContent('Confirmed by pharmacist');
  });

  it('S7: editing after confirm invalidates snapshot', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Load demo' }));
    await user.click(screen.getByRole('button', { name: /CONFIRM & GENERATE LABEL/i }));
    expect(screen.getByRole('status')).toHaveTextContent('Confirmed by pharmacist');

    // Edit from preview -> goes back to form
    await user.click(screen.getByRole('button', { name: 'Edit instructions (will require re-confirmation)' }));
    // Now CONFIRM button should be back (not in confirmed state)
    expect(screen.getByRole('button', { name: /CONFIRM & GENERATE LABEL/i })).toBeInTheDocument();
  });

  it('changing label language in settings invalidates confirmation', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Load demo' }));
    await user.click(screen.getByRole('button', { name: /CONFIRM & GENERATE LABEL/i }));
    expect(screen.getByRole('status')).toHaveTextContent('Confirmed by pharmacist');

    // Open settings
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    // Switch label language to Hindi (from default English)
    await user.click(screen.getByRole('button', { name: 'Hindi (hi)' }));

    // Confirmation should be gone
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /CONFIRM & GENERATE LABEL/i })).toBeInTheDocument();
  });

  it('Task 1 UI: highlights all conflicting spans, blocks confirm until resolved, and lets pharmacist pick a candidate', async () => {
    const user = userEvent.setup();
    render(<App />);

    const textarea = screen.getByLabelText(/Transcript \(editable\)/i);
    await user.type(
      textarea,
      'paracetamol 500 mg subah ek goli shaam do goli khane ke baad 3 din aur 1 hafte',
    );
    await user.click(screen.getByRole('button', { name: 'Process' }));

    // Both conflicting dose and duration spans stay highlighted in Matched phrases
    const matchedRegion = screen.getByLabelText('Matched transcript phrases');
    expect(matchedRegion).toHaveTextContent('ek goli');
    expect(matchedRegion).toHaveTextContent('do goli');
    expect(matchedRegion).toHaveTextContent('3 din');
    expect(matchedRegion).toHaveTextContent('1 hafte');

    // Confirm must be disabled while dose & duration are unacknowledged ambiguous fields
    const confirmBtn = screen.getByRole('button', { name: /CONFIRM & GENERATE LABEL/i });
    expect(confirmBtn).toBeDisabled();

    // Pick candidates directly in InstructionForm
    await user.click(screen.getByRole('button', { name: '2 tablet' }));
    await user.click(screen.getByRole('button', { name: '1 week' }));

    expect(confirmBtn).toBeEnabled();
    await user.click(confirmBtn);
    const label = screen.getByTestId('dp-label');
    expect(label).toHaveTextContent('2 tablets');
    expect(label).toHaveTextContent('1 week');
  });
});
