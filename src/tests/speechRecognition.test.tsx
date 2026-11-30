import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import {
  getSpeechErrorMessage,
  WebSpeechService,
  type SpeechErrorCode,
  type SpeechService,
  type SpeechState,
} from '../services/speechRecognition';

class MockWebSpeechApi {
  static latestInstance: MockWebSpeechApi | null = null;
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  lang = '';
  onstart: (() => void) | null = null;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn(() => {
    MockWebSpeechApi.latestInstance = this;
    this.onstart?.();
  });
  stop = vi.fn(() => {
    this.onend?.();
  });
  abort = vi.fn();
}

describe('WebSpeechService', () => {
  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
    delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    MockWebSpeechApi.latestInstance = null;
  });

  it('reports unsupported when SpeechRecognition is absent', () => {
    const service = new WebSpeechService();
    expect(service.isSupported()).toBe(false);
    const onError = vi.fn();
    service.onError(onError);
    service.start({ lang: 'hi-IN' });
    expect(onError).toHaveBeenCalledWith('unsupported');
  });

  it('configures continuous, interimResults, maxAlternatives and forwards interim/final', () => {
    (window as unknown as Record<string, unknown>).SpeechRecognition = MockWebSpeechApi;
    const service = new WebSpeechService();
    expect(service.isSupported()).toBe(true);

    const onInterim = vi.fn();
    const onFinal = vi.fn();
    const onState = vi.fn();
    service.onInterim(onInterim);
    service.onFinal(onFinal);
    service.onState(onState);

    service.start({ lang: 'hi-IN' });
    const inst = MockWebSpeechApi.latestInstance!;
    expect(inst.continuous).toBe(true);
    expect(inst.interimResults).toBe(true);
    expect(inst.maxAlternatives).toBe(5);
    expect(inst.lang).toBe('hi-IN');
    expect(onState).toHaveBeenCalledWith('listening');

    inst.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: false, length: 1, 0: { transcript: 'Paracetamol' } }],
    });
    expect(onInterim).toHaveBeenCalledWith('Paracetamol');

    inst.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, length: 1, 0: { transcript: 'Paracetamol 500 mg' } }],
    });
    expect(onFinal).toHaveBeenCalledWith('Paracetamol 500 mg');
  });

  it('maps every SpeechErrorCode to a plain-language message', () => {
    const codes: SpeechErrorCode[] = [
      'unsupported',
      'not-allowed',
      'service-not-allowed',
      'no-speech',
      'audio-capture',
      'network',
      'language-not-supported',
      'aborted',
      'unknown',
    ];
    for (const code of codes) {
      expect(getSpeechErrorMessage(code).length).toBeGreaterThan(10);
    }
  });

  it('ignores stale onend/onerror from an aborted previous instance', () => {
    (window as unknown as Record<string, unknown>).SpeechRecognition = MockWebSpeechApi;
    const service = new WebSpeechService();
    const onError = vi.fn();
    const states: SpeechState[] = [];
    service.onError(onError);
    service.onState((s) => states.push(s));

    service.start({ lang: 'hi-IN' });
    const first = MockWebSpeechApi.latestInstance!;

    service.start({ lang: 'en-IN' });
    const second = MockWebSpeechApi.latestInstance!;
    expect(second).not.toBe(first);

    // Late async events from aborted first instance must not clobber second instance
    first.onerror?.({ error: 'aborted' });
    first.onend?.();

    expect(onError).not.toHaveBeenCalled();
    expect(states[states.length - 1]).toBe('listening');
  });

  it('picks the speech alternative with more pharmacy instruction matches and keeps alt[0] on ties', () => {
    (window as unknown as Record<string, unknown>).SpeechRecognition = MockWebSpeechApi;
    const service = new WebSpeechService();
    const onFinal = vi.fn();
    service.onFinal(onFinal);

    service.start({ lang: 'hi-IN' });
    const inst = MockWebSpeechApi.latestInstance!;

    inst.onresult?.({
      resultIndex: 0,
      results: [
        {
          isFinal: true,
          length: 2,
          0: { transcript: 'एक बोली गाने के बाद' },
          1: { transcript: 'एक गोली खाने के बाद' },
        },
      ],
    });
    expect(onFinal).toHaveBeenNthCalledWith(1, 'एक गोली खाने के बाद');

    // Medicine-name-only differences tie at score 0 -> keeps engine's primary hypothesis
    inst.onresult?.({
      resultIndex: 1,
      results: [
        {
          isFinal: true,
          length: 2,
          0: { transcript: 'एक बोली गाने के बाद' },
          1: { transcript: 'एक गोली खाने के बाद' },
        },
        {
          isFinal: true,
          length: 2,
          0: { transcript: 'Paracetamol' },
          1: { transcript: 'Dolo' },
        },
      ],
    });
    expect(onFinal).toHaveBeenNthCalledWith(2, 'Paracetamol');
  });

  it('deduplicates repeated final results when resultIndex stays 0 and flushes trailing interim on onend', () => {
    (window as unknown as Record<string, unknown>).SpeechRecognition = MockWebSpeechApi;
    const service = new WebSpeechService();
    const onFinal = vi.fn();
    service.onFinal(onFinal);

    service.start({ lang: 'hi-IN' });
    const inst = MockWebSpeechApi.latestInstance!;

    inst.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, length: 1, 0: { transcript: 'Paracetamol 500 mg' } }],
    });
    expect(onFinal).toHaveBeenNthCalledWith(1, 'Paracetamol 500 mg');

    // Second event with stale resultIndex: 0 must not re-emit index 0
    inst.onresult?.({
      resultIndex: 0,
      results: [
        { isFinal: true, length: 1, 0: { transcript: 'Paracetamol 500 mg' } },
        { isFinal: false, length: 1, 0: { transcript: 'ek tablet' } },
      ],
    });
    expect(onFinal).toHaveBeenCalledTimes(1);

    // Safari ends without finalizing trailing interim -> flushed cleanly to final
    inst.onend?.();
    expect(onFinal).toHaveBeenCalledTimes(2);
    expect(onFinal).toHaveBeenNthCalledWith(2, 'ek tablet');
  });

  it('Task 3: exposes up to 5 alternatives via onAlternatives on desktop and keeps maxAlternatives = 1 on mobile', () => {
    (window as unknown as Record<string, unknown>).SpeechRecognition = MockWebSpeechApi;
    const service = new WebSpeechService();
    const onAlternatives = vi.fn();
    service.onAlternatives(onAlternatives);

    service.start({ lang: 'en-IN' });
    const desktopInst = MockWebSpeechApi.latestInstance!;
    expect(desktopInst.maxAlternatives).toBe(5);

    desktopInst.onresult?.({
      resultIndex: 0,
      results: [
        {
          isFinal: true,
          length: 6,
          0: { transcript: 'Paracetamol 500 mg' },
          1: { transcript: 'Paracetmol 500 mg' },
          2: { transcript: 'Paracetamol 500 mg' }, // duplicate
          3: { transcript: 'Parasitamol 500 mg' },
          4: { transcript: 'Para setamol 500 mg' },
          5: { transcript: 'Sixth alternative ignored' },
        },
      ],
    });

    expect(onAlternatives).toHaveBeenCalledTimes(1);
    expect(onAlternatives).toHaveBeenCalledWith([
      'Paracetamol 500 mg',
      'Paracetmol 500 mg',
      'Parasitamol 500 mg',
      'Para setamol 500 mg',
      'Sixth alternative ignored',
    ].slice(0, 5));

    // Mobile device keeps maxAlternatives = 1
    const uaSpy = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)');
    try {
      service.start({ lang: 'en-IN' });
      const mobileInst = MockWebSpeechApi.latestInstance!;
      expect(mobileInst.maxAlternatives).toBe(1);
    } finally {
      uaSpy.mockRestore();
    }
  });
});

describe('Speech integration in App', () => {
  function createFakeSpeechService() {
    let interimCb: (t: string) => void = () => {};
    let finalCb: (t: string) => void = () => {};
    let altsCb: (a: string[]) => void = () => {};
    let errorCb: (c: SpeechErrorCode) => void = () => {};
    let stateCb: (s: SpeechState) => void = () => {};
    const startedLangs: Array<'hi-IN' | 'en-IN'> = [];

    const service: SpeechService = {
      isSupported: () => true,
      start: ({ lang }) => {
        startedLangs.push(lang);
        stateCb('listening');
      },
      stop: () => {
        stateCb('idle');
      },
      onInterim: (cb) => {
        interimCb = cb;
      },
      onFinal: (cb) => {
        finalCb = cb;
      },
      onAlternatives: (cb) => {
        altsCb = cb;
      },
      onError: (cb) => {
        errorCb = cb;
      },
      onState: (cb) => {
        stateCb = cb;
      },
    };

    return {
      service,
      startedLangs,
      emitInterim: (t: string) => interimCb(t),
      emitFinal: (t: string) => finalCb(t),
      emitAlternatives: (a: string[]) => altsCb(a),
      emitError: (c: SpeechErrorCode) => {
        stateCb('error');
        errorCb(c);
      },
    };
  }

  it('appends final speech without clobbering manual edits and restarts on language switch', async () => {
    const user = userEvent.setup();
    const fake = createFakeSpeechService();
    render(<App speechService={fake.service} />);

    const textarea = screen.getByLabelText(/Transcript \(editable\)/i) as HTMLTextAreaElement;
    await user.type(textarea, 'Paracetamol');

    await user.click(screen.getByRole('button', { name: 'Start listening' }));
    expect(fake.startedLangs).toEqual(['en-IN']);

    await act(async () => { fake.emitInterim('500'); });
    expect(screen.getByText(/Hearing: 500/i)).toBeInTheDocument();

    await act(async () => { fake.emitFinal('500 mg'); });
    expect(textarea.value).toBe('Paracetamol 500 mg');
    // Auto-parsed fields immediately after speech finishes
    expect((screen.getByLabelText(/Medicine name/i) as HTMLInputElement).value).toBe('Paracetamol');
    expect((screen.getByLabelText(/Strength amount/i) as HTMLInputElement).value).toBe('500');

    // Change language mid-recording -> stops and restarts with hi-IN
    await user.click(screen.getByRole('button', { name: 'Hindi (hi-IN)' }));
    expect(fake.startedLangs).toEqual(['en-IN', 'hi-IN']);

    // Emit error -> shows message & Retry button
    await act(async () => { fake.emitError('not-allowed'); });
    expect(screen.getByText(/Microphone access was blocked/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('Task 3 UI: displays non-binding medicine name chips from alternatives and lets pharmacist pick one (S2/S3)', async () => {
    const user = userEvent.setup();
    const fake = createFakeSpeechService();
    render(<App speechService={fake.service} />);

    await user.click(screen.getByRole('button', { name: 'Start listening' }));
    await act(async () => {
      fake.emitFinal('Azithromicin 500 mg ek tablet');
      fake.emitAlternatives([
        'Azithromicin 500 mg ek tablet',
        'Azithromycin 500 mg ek tablet',
        'Azithro 500 mg ek tablet',
      ]);
    });

    const medInput = screen.getByLabelText(/Medicine name/i) as HTMLInputElement;
    // Never auto-corrected (S3)
    expect(medInput.value).toBe('Azithromicin');

    // Non-binding chips appear for other hearings
    const chipGroup = screen.getByRole('group', {
      name: 'Other spoken drug alternatives',
    });
    expect(chipGroup).toBeInTheDocument();
    const altChip = screen.getByRole('button', { name: 'Azithromycin' });
    expect(screen.getByRole('button', { name: 'Azithro' })).toBeInTheDocument();

    // Clicking chip updates medicine name and records manual provenance (S2)
    await user.click(altChip);
    expect(medInput.value).toBe('Azithromycin');
    expect(screen.getByText(/chosen from speech alternatives/i)).toBeInTheDocument();
  });
});
