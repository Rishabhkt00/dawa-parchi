export interface TranscriptToken {
  raw: string;       // exact slice from NFC transcript
  norm: string;      // lowercase, Devanagari digits -> ASCII
  start: number;     // UTF-16 start offset in NFC transcript
  end: number;       // UTF-16 end offset in NFC transcript
}

export function devanagariDigitsToAscii(input: string): string {
  return input.replace(/[\u0966-\u096F]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x0966 + 48),
  );
}

export function normaliseTokenText(raw: string): string {
  return devanagariDigitsToAscii(raw.normalize('NFC')).toLowerCase();
}

const SEPARATOR_CHARS = new Set([
  ' ',
  '\t',
  '\n',
  '\r',
  ',',
  ';',
  ':',
  '!',
  '?',
  '(',
  ')',
  '[',
  ']',
  '{',
  '}',
  '"',
  "'",
  '“',
  '”',
  '‘',
  '’',
  '।',
  '॥',
  '-',
  '–',
  '—',
]);

function isWordSeparator(ch: string, prev: string | undefined, next: string | undefined): boolean {
  if (SEPARATOR_CHARS.has(ch)) return true;
  if (ch === '.') {
    // Keep decimal dots inside numbers (e.g. 0.5, 1.5) and internal abbreviation dots (e.g. मि.ली.)
    const isDigitPrev = prev !== undefined && /[\d\u0966-\u096F]/.test(prev);
    const isDigitNext = next !== undefined && /[\d\u0966-\u096F]/.test(next);
    if (isDigitPrev && isDigitNext) return false;
    const isDevanagariPrev = prev !== undefined && /[\u0900-\u097F]/.test(prev);
    const isDevanagariNext = next !== undefined && /[\u0900-\u097F]/.test(next);
    if (isDevanagariPrev && isDevanagariNext) return false;
    return true;
  }
  return false;
}

/**
 * Normalises raw input to NFC and tokenises with exact UTF-16 offsets
 * into the NFC transcript string.
 */
export function tokeniseTranscript(rawInput: string): {
  transcript: string;
  tokens: TranscriptToken[];
} {
  const transcript = rawInput.normalize('NFC');
  const tokens: TranscriptToken[] = [];

  let i = 0;
  const len = transcript.length;

  const pushToken = (raw: string, start: number, end: number) => {
    // Preserve standard fraction tokens
    if (raw === '1/2' || raw === '1/4' || raw === '3/4') {
      tokens.push({ raw, norm: raw, start, end });
      return;
    }

    // Split '/' inside non-fraction tokens (e.g. "mg/5" -> "mg", "/", "5")
    const slashIdx = raw.indexOf('/');
    if (slashIdx !== -1) {
      if (slashIdx > 0) {
        pushToken(raw.slice(0, slashIdx), start, start + slashIdx);
      }
      tokens.push({
        raw: '/',
        norm: '/',
        start: start + slashIdx,
        end: start + slashIdx + 1,
      });
      if (slashIdx + 1 < raw.length) {
        pushToken(raw.slice(slashIdx + 1), start + slashIdx + 1, end);
      }
      return;
    }

    // Split trailing '%' as its own token (e.g. "1%" -> "1", "%")
    if (raw.length > 1 && raw.endsWith('%')) {
      const base = raw.slice(0, -1);
      tokens.push({
        raw: base,
        norm: normaliseTokenText(base),
        start,
        end: end - 1,
      });
      tokens.push({
        raw: '%',
        norm: '%',
        start: end - 1,
        end,
      });
      return;
    }

    // Split a strength unit glued to the NEXT number, as iPhone dictation writes
    // "500 mg, 1 tablet" -> "500 mg1 tablet" or "500mg1 tablet": "mg1" -> "mg" + "1".
    // Only these unit letters are split; other letter+digit words (e.g. "B12", "D3")
    // are left untouched so medicine names stay verbatim (S3).
    const unitThenNumber = /^((?:\d+(?:\.\d+)?)?(?:mg|mcg|gm|iu|ml))(\d+(?:\.\d+)?)$/i.exec(raw);
    if (unitThenNumber) {
      const headLen = unitThenNumber[1].length;
      pushToken(raw.slice(0, headLen), start, start + headLen);
      pushToken(raw.slice(headLen), start + headLen, end);
      return;
    }

    // Split attached numeric + known strength/dose/duration suffix like "500mg", "5ml", "5din", "1tab", "500एमजी"
    const norm = normaliseTokenText(raw);
    const attachedMatch =
      /^(\d+(?:\.\d+)?)(mg|mcg|gm|g|iu|ml|days|day|din|weeks|week|months|month|tablets|tablet|tab|goliyan|goli|capsules|capsule|cap|drops|drop|tsp|tbsp|puffs|puff|एमजी|मिग्रा|मिलीग्राम|एमसीजी|एमएल|मिली|जीएम|ग्राम|दिन|गोली|गोलियां|टैबलेट|टेबलेट|कैप्सूल|बूंद)$/i.exec(
        norm,
      );
    if (attachedMatch) {
      const numLen = attachedMatch[1].length;
      const numRaw = raw.slice(0, numLen);
      const unitRaw = raw.slice(numLen);
      tokens.push({
        raw: numRaw,
        norm: normaliseTokenText(numRaw),
        start,
        end: start + numLen,
      });
      tokens.push({
        raw: unitRaw,
        norm: normaliseTokenText(unitRaw),
        start: start + numLen,
        end,
      });
      return;
    }

    // Split glued conjunction + time-of-day (e.g. "aurshaam", "औरशाम") or glued time-of-day pairs (e.g. "subahshaam", "सुबहशाम")
    const gluedPairMatch =
      /^(aur)(subah|subha|savere|dopahar|shaam|sham|raat)$/i.exec(norm) ??
      /^(और)(सुबह|सवेरे|दोपहर|शाम|रात)$/.exec(norm) ??
      /^(subah|subha|savere|dopahar|shaam|sham)(dopahar|shaam|sham|raat)$/i.exec(norm) ??
      /^(सुबह|सवेरे|दोपहर|शाम)(दोपहर|शाम|रात)$/.exec(norm);
    if (gluedPairMatch) {
      const prefixLen = gluedPairMatch[1].length;
      const prefixRaw = raw.slice(0, prefixLen);
      const restRaw = raw.slice(prefixLen);
      tokens.push({
        raw: prefixRaw,
        norm: normaliseTokenText(prefixRaw),
        start,
        end: start + prefixLen,
      });
      tokens.push({
        raw: restRaw,
        norm: normaliseTokenText(restRaw),
        start: start + prefixLen,
        end,
      });
      return;
    }

    tokens.push({
      raw,
      norm,
      start,
      end,
    });
  };

  while (i < len) {
    const ch = transcript[i];
    const prev = i > 0 ? transcript[i - 1] : undefined;
    const next = i + 1 < len ? transcript[i + 1] : undefined;

    if (isWordSeparator(ch, prev, next)) {
      i++;
      continue;
    }

    // Standalone '%' symbol
    if (ch === '%') {
      pushToken('%', i, i + 1);
      i++;
      continue;
    }

    // Preserve exact 3- or 4-part 0/1/2 dosing notation (e.g. 1-0-1, 1-1-1-1, 1-0-2)
    if (prev !== '-' && prev !== '–' && prev !== '—') {
      const rest = transcript.slice(i);
      const notationMatch =
        /^([012\u0966-\u0968](?:-[012\u0966-\u0968]){2,3})(?=$|[\s,.;:!?()[\]{}"'“”‘’।॥–—])/.exec(
          rest,
        );
      if (notationMatch) {
        const matched = notationMatch[1];
        pushToken(matched, i, i + matched.length);
        i += matched.length;
        continue;
      }
    }

    const start = i;
    while (i < len) {
      const curr = transcript[i];
      const p = i > 0 ? transcript[i - 1] : undefined;
      const n = i + 1 < len ? transcript[i + 1] : undefined;
      if (isWordSeparator(curr, p, n)) break;
      i++;
    }
    const end = i;
    const raw = transcript.slice(start, end);
    if (raw) {
      pushToken(raw, start, end);
    }
  }

  return { transcript, tokens };
}
