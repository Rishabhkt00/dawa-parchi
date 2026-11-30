import {
  FRACTION_PREFIXES,
  FRACTION_STANDALONE,
  NUMBER_WORDS,
} from '../data/numbers';
import type { TranscriptToken } from './normalise';

const WORD_TO_NUMBER = new Map<string, number>();
for (const entry of NUMBER_WORDS) {
  for (const w of [...entry.roman, ...entry.devanagari]) {
    WORD_TO_NUMBER.set(w.normalize('NFC').toLowerCase(), entry.value);
  }
}

const STANDALONE_FRACTIONS = new Map<string, number>();
for (const entry of Object.values(FRACTION_STANDALONE)) {
  for (const w of [...entry.roman, ...entry.devanagari]) {
    STANDALONE_FRACTIONS.set(w.normalize('NFC').toLowerCase(), entry.value);
  }
}
STANDALONE_FRACTIONS.set('½', 0.5);
STANDALONE_FRACTIONS.set('1/2', 0.5);
STANDALONE_FRACTIONS.set('¼', 0.25);
STANDALONE_FRACTIONS.set('1/4', 0.25);
STANDALONE_FRACTIONS.set('¾', 0.75);
STANDALONE_FRACTIONS.set('3/4', 0.75);

const PREFIX_OFFSETS = new Map<string, number>();
for (const entry of Object.values(FRACTION_PREFIXES)) {
  for (const w of [...entry.roman, ...entry.devanagari]) {
    PREFIX_OFFSETS.set(w.normalize('NFC').toLowerCase(), entry.offset);
  }
}

const HUNDRED_WORDS = new Set(['sau', 'hundred', 'सौ']);
const THOUSAND_WORDS = new Set(['hazaar', 'hazar', 'thousand', 'हज़ार', 'हजार']);

export function parseSingleNumberAtom(norm: string): number | null {
  if (/^\d+(?:\.\d+)?$/.test(norm)) {
    const n = Number(norm);
    return Number.isFinite(n) ? n : null;
  }
  const frac = STANDALONE_FRACTIONS.get(norm);
  if (frac !== undefined) return frac;
  const wordVal = WORD_TO_NUMBER.get(norm);
  if (wordVal !== undefined) return wordVal;
  return null;
}

export interface NumberMatch {
  value: number;
  startIndex: number; // token index inclusive
  endIndex: number;   // token index exclusive
  start: number;      // char offset
  end: number;        // char offset
}

/**
 * Matches a Hindi/English/numeric expression starting at token index `idx`.
 * Supports:
 * - standalone digits, fractions (0.5, 1/2, ½, aadha, dedh, dhai)
 * - numbers 1-1000
 * - sawa / saadhe / paune + <n> (and sawa sau = 125)
 * - <n|dedh|dhai|sawa> sau [+ <rem>] (e.g. paanch sau = 500, do sau pachas = 250)
 * - <n> hazaar [+ <hundreds/rem>] (e.g. ek hazaar = 1000)
 */
export function matchNumberExpression(
  tokens: TranscriptToken[],
  idx: number,
): NumberMatch | null {
  if (idx >= tokens.length) return null;
  const t0 = tokens[idx];
  const n0 = t0.norm;

  // Check prefix fraction: sawa / saadhe / paune
  const prefixOffset = PREFIX_OFFSETS.get(n0);
  if (prefixOffset !== undefined && idx + 1 < tokens.length) {
    const t1 = tokens[idx + 1];
    // Special case: sawa sau = 125
    if (n0 === 'sawa' || n0 === 'सवा') {
      if (HUNDRED_WORDS.has(t1.norm)) {
        return composeAfterHundred(125, tokens, idx, idx + 2);
      }
    }
    const base = parseSingleNumberAtom(t1.norm);
    if (base !== null && !HUNDRED_WORDS.has(t1.norm) && !THOUSAND_WORDS.has(t1.norm)) {
      const val = base + prefixOffset;
      return {
        value: val,
        startIndex: idx,
        endIndex: idx + 2,
        start: t0.start,
        end: tokens[idx + 1].end,
      };
    }
  }

  const atom0 = parseSingleNumberAtom(n0);
  if (atom0 === null) return null;

  // Case: "sau" or "hazaar" alone -> 100 or 1000 (with optional remainder)
  if (HUNDRED_WORDS.has(n0)) {
    return composeAfterHundred(100, tokens, idx, idx + 1);
  }
  if (THOUSAND_WORDS.has(n0)) {
    return composeAfterThousand(1000, tokens, idx, idx + 1);
  }

  // Case: <n> hazaar ...
  if (idx + 1 < tokens.length && THOUSAND_WORDS.has(tokens[idx + 1].norm)) {
    return composeAfterThousand(atom0 * 1000, tokens, idx, idx + 2);
  }

  // Case: <n|dedh|dhai> sau ...
  if (idx + 1 < tokens.length && HUNDRED_WORDS.has(tokens[idx + 1].norm)) {
    return composeAfterHundred(atom0 * 100, tokens, idx, idx + 2);
  }

  return {
    value: atom0,
    startIndex: idx,
    endIndex: idx + 1,
    start: t0.start,
    end: t0.end,
  };
}

function composeAfterHundred(
  hundredVal: number,
  tokens: TranscriptToken[],
  startIdx: number,
  nextIdx: number,
): NumberMatch {
  if (nextIdx < tokens.length) {
    const nextAtom = parseSingleNumberAtom(tokens[nextIdx].norm);
    if (
      nextAtom !== null &&
      nextAtom > 0 &&
      nextAtom < 100 &&
      !HUNDRED_WORDS.has(tokens[nextIdx].norm) &&
      !THOUSAND_WORDS.has(tokens[nextIdx].norm)
    ) {
      return {
        value: hundredVal + nextAtom,
        startIndex: startIdx,
        endIndex: nextIdx + 1,
        start: tokens[startIdx].start,
        end: tokens[nextIdx].end,
      };
    }
  }
  return {
    value: hundredVal,
    startIndex: startIdx,
    endIndex: nextIdx,
    start: tokens[startIdx].start,
    end: tokens[nextIdx - 1].end,
  };
}

function composeAfterThousand(
  thousandVal: number,
  tokens: TranscriptToken[],
  startIdx: number,
  nextIdx: number,
): NumberMatch {
  if (nextIdx < tokens.length) {
    const sub = matchNumberExpression(tokens, nextIdx);
    if (sub && sub.value > 0 && sub.value < 1000) {
      return {
        value: thousandVal + sub.value,
        startIndex: startIdx,
        endIndex: sub.endIndex,
        start: tokens[startIdx].start,
        end: sub.end,
      };
    }
  }
  return {
    value: thousandVal,
    startIndex: startIdx,
    endIndex: nextIdx,
    start: tokens[startIdx].start,
    end: tokens[nextIdx - 1].end,
  };
}
