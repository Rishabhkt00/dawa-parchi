import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from '../App';

describe('Phase 1 & 2 Core Interface + Parsing Integration', () => {
  it('renders header, stepper, voice input shell, and instruction form', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /Dawa Parchi/i })).toBeInTheDocument();
    expect(
      screen.getByText(/Browser printing \(printer not detected by the app\)/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /Workflow progress/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Transcript \(editable\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Medicine name/i)).toBeInTheDocument();
  });

  it('Load demo fills transcript and parses it through the real parser', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Load demo' }));

    const textarea = screen.getByLabelText(/Transcript \(editable\)/i) as HTMLTextAreaElement;
    expect(textarea.value).toBe(
      'Paracetamol 500 mg, ek tablet subah aur shaam, khane ke baad, paanch din.',
    );
    expect(screen.getByText(/Source: Demo input, not from speech/i)).toBeInTheDocument();

    expect((screen.getByLabelText(/Medicine name/i) as HTMLInputElement).value).toBe(
      'Paracetamol',
    );
    expect((screen.getByLabelText(/Strength amount/i) as HTMLInputElement).value).toBe('500');
    expect((screen.getByLabelText(/Strength unit/i) as HTMLSelectElement).value).toBe('mg');
    expect((screen.getByLabelText(/Dose amount/i) as HTMLInputElement).value).toBe('1');
    expect((screen.getByLabelText(/Dose form/i) as HTMLSelectElement).value).toBe('tablet');
    expect((screen.getByLabelText(/Times per day/i) as HTMLInputElement).value).toBe('2');
    expect(screen.getByText(/derived \(D1\)/i)).toBeInTheDocument();
  });

  it('prompts before replacing manual edits on re-process', async () => {
    const user = userEvent.setup();
    render(<App />);

    // 1. First do an initial parse so hasProcessed = true
    await user.click(screen.getByRole('button', { name: 'Load demo' }));

    const medInput = screen.getByLabelText(/Medicine name/i) as HTMLInputElement;
    // 2. Now manually edit a field → hasManualEdits = true, hasProcessed = true
    await user.clear(medInput);
    await user.type(medInput, 'Dolo');

    // 3. Click Process again → should show the reprocess dialog
    await user.click(screen.getByRole('button', { name: 'Process' }));

    expect(
      screen.getByText(/Re-processing will replace all fields, including your edits\./i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Keep my edits' }));
    expect(medInput.value).toBe('Dolo');
  });

  it('supports manual entry in instruction fields and clears on Start new label', async () => {
    const user = userEvent.setup();
    render(<App />);

    const medInput = screen.getByLabelText(/Medicine name/i) as HTMLInputElement;
    await user.type(medInput, 'Paracetamol');
    expect(medInput.value).toBe('Paracetamol');

    await user.click(screen.getByRole('button', { name: /Start new label/i }));
    expect(medInput.value).toBe('');
  });
});
