import type { RefObject } from 'react';
import type { TranscriptSource } from '../types/medication';

export interface TranscriptSpanHighlight {
  field: string;
  label: string;
  span: [number, number];
}

interface TranscriptEditorProps {
  transcript: string;
  interimText: string;
  source: TranscriptSource;
  highlights: TranscriptSpanHighlight[];
  activeSpan: [number, number] | null;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
  onChange: (value: string) => void;
  onProcessShortcut: () => void;
}

const SOURCE_LABELS: Record<TranscriptSource, string> = {
  speech: 'Speech',
  typed: 'Typed',
  demo: 'Demo input, not from speech',
};

function renderHighlightedSegments(
  transcript: string,
  highlights: TranscriptSpanHighlight[],
  activeSpan: [number, number] | null,
) {
  if (!transcript || highlights.length === 0) return null;

  const sorted = [...highlights]
    .filter((h) => h.span[0] >= 0 && h.span[1] <= transcript.length && h.span[0] < h.span[1])
    .sort((a, b) => a.span[0] - b.span[0]);

  const segments: Array<{
    text: string;
    highlight?: TranscriptSpanHighlight;
  }> = [];

  let cursor = 0;
  for (const item of sorted) {
    if (item.span[0] < cursor) continue; // skip overlapping span
    if (item.span[0] > cursor) {
      segments.push({ text: transcript.slice(cursor, item.span[0]) });
    }
    segments.push({
      text: transcript.slice(item.span[0], item.span[1]),
      highlight: item,
    });
    cursor = item.span[1];
  }
  if (cursor < transcript.length) {
    segments.push({ text: transcript.slice(cursor) });
  }

  return (
    <div
      aria-label="Matched transcript phrases"
      className="mt-2 rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 text-base leading-relaxed"
    >
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
        Matched phrases in transcript
      </div>
      <p className="m-0 whitespace-pre-wrap break-words">
        {segments.map((seg, idx) => {
          if (!seg.highlight) {
            return <span key={idx}>{seg.text}</span>;
          }
          const isActive =
            activeSpan !== null &&
            activeSpan[0] === seg.highlight.span[0] &&
            activeSpan[1] === seg.highlight.span[1];

          return (
            <mark
              key={idx}
              title={seg.highlight.label}
              className={`rounded px-1 py-0.5 ${
                isActive
                  ? 'bg-[var(--brand)] text-white'
                  : 'bg-[var(--ok-bg)] text-[var(--ok-text)]'
              }`}
            >
              {seg.text}
            </mark>
          );
        })}
      </p>
    </div>
  );
}

export function TranscriptEditor({
  transcript,
  interimText,
  source,
  highlights,
  activeSpan,
  textareaRef,
  onChange,
  onProcessShortcut,
}: TranscriptEditorProps) {
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="transcript-input" className="text-sm font-semibold text-[var(--navy)]">
          Transcript (editable)
        </label>
        <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--text)]">
          Source: {SOURCE_LABELS[source]}
        </span>
      </div>

      <textarea
        id="transcript-input"
        ref={textareaRef}
        rows={5}
        value={transcript}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            onProcessShortcut();
          }
        }}
        placeholder="Speak or type instructions here, e.g. Paracetamol 500 mg, ek tablet subah aur shaam, khane ke baad, paanch din."
        className="w-full rounded-xl border border-[var(--border)] bg-white p-3.5 text-[18px] leading-relaxed text-[var(--text)] shadow-2xs transition-shadow placeholder:text-[var(--muted)]/80"
      />

      {interimText && (
        <div
          aria-live="polite"
          className="mt-2 rounded-md border border-dashed border-[var(--brand)] bg-[var(--bg)] px-3 py-2 text-base italic text-[var(--muted)]"
        >
          Hearing: {interimText}
        </div>
      )}

      {renderHighlightedSegments(transcript, highlights, activeSpan)}

      <p className="mt-1.5 mb-0 text-xs text-[var(--muted)]">
        Tip: Press Cmd/Ctrl + Enter to process. Medicine names are often misrecognised by speech engines — verify and edit here if needed.
      </p>
    </div>
  );
}
