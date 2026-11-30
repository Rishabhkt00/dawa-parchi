import { SANITY_LIMITS } from '../config/validation';
import { FILLER_SET } from '../data/fillers';
import {
  ALL_DICTIONARY_PHRASES,
  type CompiledPhrase,
} from '../data/instructionDictionary';
import type {
  DoseForm,
  DoseValue,
  DurationValue,
  FoodKey,
  FrequencyValue,
  ParseResult,
  ParseWarning,
  PhraseKey,
  RouteKey,
  StrengthUnit,
  StrengthValue,
  TimeOfDay,
  UnparsedToken,
} from '../types/medication';
import { matchNumberExpression, type NumberMatch } from '../utils/hindiNumbers';
import { tokeniseTranscript, type TranscriptToken } from '../utils/normalise';
import { createEmptyInstruction } from './validation';

type MatchItem =
  | {
      kind: 'phrase';
      phrase: CompiledPhrase;
      startIndex: number;
      endIndex: number;
      start: number;
      end: number;
    }
  | {
      kind: 'number';
      num: NumberMatch;
      startIndex: number;
      endIndex: number;
      start: number;
      end: number;
    }
  | {
      kind: 'unmatched';
      token: TranscriptToken;
      startIndex: number;
      endIndex: number;
      start: number;
      end: number;
    };

function matchPhraseAt(
  tokens: TranscriptToken[],
  idx: number,
  allowBareGram: boolean,
): CompiledPhrase | null {
  for (const phrase of ALL_DICTIONARY_PHRASES) {
    if (
      phrase.category === 'strength_unit' &&
      phrase.tokens.length === 1 &&
      phrase.tokens[0] === 'g' &&
      !allowBareGram
    ) {
      continue;
    }
    if (idx + phrase.tokens.length > tokens.length) continue;

    let matches = true;
    for (let k = 0; k < phrase.tokens.length; k++) {
      if (tokens[idx + k].norm !== phrase.tokens[k]) {
        matches = false;
        break;
      }
    }
    if (matches) return phrase;
  }
  return null;
}

function isFillerToken(token: TranscriptToken): boolean {
  return FILLER_SET.has(token.norm);
}

function dedupeSpoken<T, E extends { span: [number, number] }>(
  entries: E[],
  toValue: (e: E) => T,
  toKey: (v: T) => string,
): {
  distinct: Array<{ entry: E; value: T }>;
  allSpans: Array<[number, number]>;
} {
  const seen = new Set<string>();
  const distinct: Array<{ entry: E; value: T }> = [];
  const allSpans: Array<[number, number]> = [];
  for (const entry of entries) {
    allSpans.push(entry.span);
    const value = toValue(entry);
    const key = toKey(value);
    if (!seen.has(key)) {
      seen.add(key);
      distinct.push({ entry, value });
    }
  }
  return { distinct, allSpans };
}

function isConcentrationLookahead(items: MatchItem[], idx: number): boolean {
  // Detect patterns like "250 mg / 5 ml" or "250 mg per 5 ml" so we don't partially parse them.
  const cur = items[idx];
  const next = items[idx + 1];
  const sep = items[idx + 2];
  const n2 = items[idx + 3];
  const unit2 = items[idx + 4];

  if (!cur || !next || !sep || !n2 || !unit2) return false;
  if (cur.kind !== 'number') return false;
  if (next.kind !== 'phrase' || next.phrase.category !== 'strength_unit') return false;
  const isPerSep =
    sep.kind === 'unmatched' &&
    (sep.token.norm === '/' || sep.token.norm === 'per');
  if (!isPerSep) return false;
  if (n2.kind !== 'number') return false;
  if (unit2.kind !== 'phrase' || unit2.phrase.category !== 'dose_form') return false;
  return true;
}

export function parseInstruction(rawInput: string): ParseResult {
  try {
    const { transcript, tokens } = tokeniseTranscript(rawInput ?? '');
    const instruction = createEmptyInstruction();
    const warnings: ParseWarning[] = [];

    if (!transcript.trim() || tokens.length === 0) {
      warnings.push({
        code: 'empty_transcript',
        message: 'Transcript is empty',
      });
      return {
        transcript,
        instruction,
        unparsed: [],
        warnings,
      };
    }

    // Step 1: Scan tokens into phrase, number, and unmatched items (longest phrase first).
    const items: MatchItem[] = [];
    let idx = 0;
    let prevWasNumber = false;

    while (idx < tokens.length) {
      const phrase = matchPhraseAt(tokens, idx, prevWasNumber);
      if (phrase) {
        const endIndex = idx + phrase.tokens.length;
        items.push({
          kind: 'phrase',
          phrase,
          startIndex: idx,
          endIndex,
          start: tokens[idx].start,
          end: tokens[endIndex - 1].end,
        });
        idx = endIndex;
        prevWasNumber = false;
        continue;
      }

      const num = matchNumberExpression(tokens, idx);
      if (num) {
        items.push({
          kind: 'number',
          num,
          startIndex: num.startIndex,
          endIndex: num.endIndex,
          start: num.start,
          end: num.end,
        });
        idx = num.endIndex;
        prevWasNumber = true;
        continue;
      }

      const tok = tokens[idx];
      items.push({
        kind: 'unmatched',
        token: tok,
        startIndex: idx,
        endIndex: idx + 1,
        start: tok.start,
        end: tok.end,
      });
      idx++;
      prevWasNumber = false;
    }

    const consumedItemIndices = new Set<number>();

    // Helper: check if item index `pos` is directly preceded by an unconsumed non-filler token run
    // with no prior strength/dose assigned.
    const hasPrecedingNameRun = (pos: number): boolean => {
      if (pos <= 0) return false;
      const prev = items[pos - 1];
      return prev.kind === 'unmatched' && !isFillerToken(prev.token);
    };

    // Track extracted collections for conflict & derivation checks
    interface ExtractedStrength {
      amount: number | null;
      unit: StrengthUnit | null;
      status: 'ok' | 'ambiguous' | 'invalid';
      span: [number, number];
      note?: string;
    }
    const strengths: ExtractedStrength[] = [];
    const doses: Array<{
      amount: number;
      form: DoseForm;
      status: 'ok' | 'ambiguous' | 'invalid';
      span: [number, number];
      note?: string;
      candidates?: Array<{ amount: number; form: DoseForm }>;
    }> = [];
    const spokenFrequencies: Array<{
      value: FrequencyValue;
      span: [number, number];
      note?: string;
      isAbbreviation?: boolean;
    }> = [];
    const bothTimesSpans: [number, number][] = [];
    const timeMatches: Array<{
      key: TimeOfDay;
      span: [number, number];
      note?: string;
      isAbbreviation?: boolean;
    }> = [];
    const foodMatches: Array<{
      key: FoodKey;
      span: [number, number];
    }> = [];
    const durations: Array<{
      value: DurationValue;
      status: 'ok' | 'ambiguous' | 'invalid';
      span: [number, number];
      note?: string;
    }> = [];
    const routes: Array<{ key: RouteKey; span: [number, number] }> = [];
    const extraPhrases: Array<{ key: PhraseKey; span: [number, number] }> = [];
    const dosingNotations: Array<{
      parts: number[];
      span: [number, number];
      form: DoseForm | null;
    }> = [];

    // Step 2: Assign number roles and phrase roles
    for (let i = 0; i < items.length; i++) {
      if (consumedItemIndices.has(i)) continue;
      const item = items[i];

      if (item.kind === 'number') {
        if (isConcentrationLookahead(items, i)) {
          // Leave concentration pattern unparsed (documented limitation in section 9.2)
          consumedItemIndices.add(i); // Wait: keep concentration words unparsed, so DO NOT mark consumed!
          consumedItemIndices.delete(i);
          i += 4;
          continue;
        }

        const next = items[i + 1];
        const val = item.num.value;

        // number + strength unit
        if (next && next.kind === 'phrase' && next.phrase.category === 'strength_unit') {
          consumedItemIndices.add(i);
          consumedItemIndices.add(i + 1);
          const unit = next.phrase.key as StrengthUnit;
          let status: 'ok' | 'ambiguous' | 'invalid' = 'ok';
          let note: string | undefined;
          if (val <= 0) {
            status = 'invalid';
            note = 'Enter a number greater than zero.';
          } else if (val > SANITY_LIMITS.strengthAmountMax) {
            status = 'ambiguous';
            note = 'unusually large, please check';
          }
          strengths.push({
            amount: val,
            unit,
            status,
            span: [item.start, next.end],
            note,
          });
          continue;
        }

        // number + dose form
        if (next && next.kind === 'phrase' && next.phrase.category === 'dose_form') {
          const directlyAfterName =
            strengths.length === 0 && doses.length === 0 && hasPrecedingNameRun(i);

          if (directlyAfterName && val > 10) {
            // Heuristic (section 9.2): >10 directly after medicine name + dose form is unclear
            consumedItemIndices.add(i);
            strengths.push({
              amount: val,
              unit: null,
              status: 'ambiguous',
              span: [item.start, item.end],
              note: 'could be strength or quantity',
            });
            warnings.push({
              code: 'ambiguous_strength',
              message: 'Strength unit missing; number could be strength or quantity.',
              span: [item.start, item.end],
            });
            continue;
          }

          consumedItemIndices.add(i);
          consumedItemIndices.add(i + 1);
          const form = next.phrase.key as DoseForm;
          let status: 'ok' | 'ambiguous' | 'invalid' = 'ok';
          let note = next.phrase.note;
          let candidates: Array<{ amount: number; form: DoseForm }> | undefined;

          if (val <= 0) {
            status = 'invalid';
            note = 'Enter a number greater than zero.';
          } else if (val > SANITY_LIMITS.doseAmountMax) {
            status = 'ambiguous';
            note = 'unusually large, please check';
          } else if (form === 'spoon') {
            status = 'ambiguous';
            note = 'spoon size not stated (teaspoon or tablespoon)';
            candidates = [
              { amount: val, form: 'teaspoon' },
              { amount: val, form: 'tablespoon' },
            ];
            warnings.push({
              code: 'ambiguous_spoon',
              message: 'Spoon size not stated (teaspoon or tablespoon).',
              span: [item.start, next.end],
            });
          } else if (directlyAfterName) {
            note = 'read as dose, please check';
          }

          doses.push({
            amount: val,
            form,
            status,
            span: [item.start, next.end],
            note,
            candidates,
          });
          continue;
        }

        // number + duration unit
        if (next && next.kind === 'phrase' && next.phrase.category === 'duration') {
          consumedItemIndices.add(i);
          consumedItemIndices.add(i + 1);
          const unit = next.phrase.key as DurationValue['unit'];
          const days =
            unit === 'day' ? val : unit === 'week' ? val * 7 : val * 30;
          let status: 'ok' | 'ambiguous' | 'invalid' = 'ok';
          let note: string | undefined;
          if (val <= 0) {
            status = 'invalid';
            note = 'Enter a number greater than zero.';
          } else if (days > SANITY_LIMITS.durationDaysMax) {
            status = 'ambiguous';
            note = 'unusually large, please check';
          }
          durations.push({
            value: { amount: val, unit },
            status,
            span: [item.start, next.end],
            note,
          });
          continue;
        }

        // number + frequency repeat unit (e.g. "5 baar", "3 times a day")
        if (
          next &&
          next.kind === 'phrase' &&
          next.phrase.category === 'frequency_repeat'
        ) {
          consumedItemIndices.add(i);
          consumedItemIndices.add(i + 1);
          spokenFrequencies.push({
            value: { kind: 'times_per_day', n: val },
            span: [item.start, next.end],
          });
          continue;
        }

        // Bare number directly after medicine name (no unit, no prior strength)
        if (strengths.length === 0 && hasPrecedingNameRun(i)) {
          consumedItemIndices.add(i);
          strengths.push({
            amount: val,
            unit: null,
            status: 'ambiguous',
            span: [item.start, item.end],
            note: 'unit not stated',
          });
          warnings.push({
            code: 'ambiguous_strength',
            message: 'Strength unit not stated.',
            span: [item.start, item.end],
          });
          continue;
        }

        // Any other number -> orphan_number
        warnings.push({
          code: 'orphan_number',
          message: `Unrecognised number "${transcript.slice(item.start, item.end)}" without a unit or role.`,
          span: [item.start, item.end],
        });
        continue;
      }

      if (item.kind === 'phrase') {
        const { category, key, note, isAbbreviation } = item.phrase;
        if (category === 'multiple_medicines') {
          consumedItemIndices.add(i);
          warnings.push({
            code: 'multiple_medicines',
            message: 'Multiple medicines detected. Make one label per medicine.',
            span: [item.start, item.end],
          });
          continue;
        }

        if (category === 'time') {
          consumedItemIndices.add(i);
          timeMatches.push({
            key: key as TimeOfDay,
            span: [item.start, item.end],
            note,
            isAbbreviation,
          });
          continue;
        }

        if (category === 'food') {
          consumedItemIndices.add(i);
          foodMatches.push({
            key: key as FoodKey,
            span: [item.start, item.end],
          });
          continue;
        }

        if (category === 'frequency') {
          consumedItemIndices.add(i);
          if (key === 'both_times') {
            bothTimesSpans.push([item.start, item.end]);
          } else if (key === 'as_needed') {
            spokenFrequencies.push({
              value: { kind: 'as_needed' },
              span: [item.start, item.end],
              note,
              isAbbreviation,
            });
          } else {
            const n = Number(key.split('_')[0]);
            spokenFrequencies.push({
              value: { kind: 'times_per_day', n },
              span: [item.start, item.end],
              note,
              isAbbreviation,
            });
          }
          continue;
        }

        if (category === 'route') {
          consumedItemIndices.add(i);
          routes.push({ key: key as RouteKey, span: [item.start, item.end] });
          continue;
        }

        if (category === 'extra_phrase') {
          consumedItemIndices.add(i);
          extraPhrases.push({ key: key as PhraseKey, span: [item.start, item.end] });
          continue;
        }
      }

      if (
        item.kind === 'unmatched' &&
        /^[012]-[012]-[012](?:-[012])?$/.test(item.token.norm)
      ) {
        const parts = item.token.norm.split('-').map(Number);
        if (parts.some((p) => p > 0)) {
          consumedItemIndices.add(i);
          let attachedForm: DoseForm | null = null;
          const next = items[i + 1];
          if (next && next.kind === 'phrase' && next.phrase.category === 'dose_form') {
            attachedForm = next.phrase.key as DoseForm;
            consumedItemIndices.add(i + 1);
          }
          dosingNotations.push({
            parts,
            span: [item.start, attachedForm && next ? next.end : item.end],
            form: attachedForm,
          });
          continue;
        }
      }
    }

    // Step 3: Populate fields (preserving provenance S2)
    if (strengths.length > 0) {
      const { distinct, allSpans } = dedupeSpoken(
        strengths,
        (s) => ({ amount: s.amount, unit: s.unit }) as StrengthValue,
        (v) => `${v.amount ?? 'null'}:${v.unit ?? 'null'}`,
      );
      if (distinct.length === 1) {
        const s0 = distinct[0].entry;
        instruction.strength = {
          value: distinct[0].value,
          status: s0.status,
          origin: 'spoken',
          span: s0.span,
          spans: allSpans,
          note: s0.note,
        };
      } else {
        instruction.strength = {
          value: null,
          status: 'ambiguous',
          origin: 'spoken',
          span: distinct[0].entry.span,
          spans: allSpans,
          note: 'multiple strength values mentioned, please choose',
          candidates: distinct.map((d) => d.value),
          candidateSpans: distinct.map((d) => d.entry.span),
        };
        warnings.push({
          code: 'multiple_values',
          message: 'Multiple strengths mentioned; please choose one.',
          span: distinct[1].entry.span,
        });
      }
    }

    if (doses.length > 0) {
      const { distinct, allSpans } = dedupeSpoken(
        doses,
        (d) => ({ amount: d.amount, form: d.form }) as DoseValue,
        (v) => `${v.amount}:${v.form}`,
      );
      if (distinct.length === 1) {
        const d0 = distinct[0].entry;
        instruction.dose = {
          value: distinct[0].value,
          status: d0.status,
          origin: 'spoken',
          span: d0.span,
          spans: allSpans,
          note: d0.note,
          candidates: d0.candidates,
          candidateSpans: d0.candidates ? d0.candidates.map(() => d0.span) : undefined,
        };
      } else {
        const expandedCandidates: DoseValue[] = [];
        const expandedSpans: Array<[number, number]> = [];
        const seenExpanded = new Set<string>();
        for (const item of distinct) {
          const opts = item.entry.candidates ?? [item.value];
          for (const opt of opts) {
            const k = `${opt.amount}:${opt.form}`;
            if (!seenExpanded.has(k)) {
              seenExpanded.add(k);
              expandedCandidates.push(opt);
              expandedSpans.push(item.entry.span);
            }
          }
        }
        instruction.dose = {
          value: null,
          status: 'ambiguous',
          origin: 'spoken',
          span: distinct[0].entry.span,
          spans: allSpans,
          note: 'multiple doses mentioned, please choose',
          candidates: expandedCandidates,
          candidateSpans: expandedSpans,
        };
        warnings.push({
          code: 'multiple_values',
          message: 'Multiple dose values mentioned; please choose one.',
          span: distinct[1].entry.span,
        });
      }
    }

    if (routes.length > 0) {
      const { distinct, allSpans } = dedupeSpoken(
        routes,
        (r) => r.key,
        (v) => v,
      );
      if (distinct.length === 1) {
        instruction.route = {
          value: distinct[0].value,
          status: 'ok',
          origin: 'spoken',
          span: distinct[0].entry.span,
          spans: allSpans,
        };
      } else {
        instruction.route = {
          value: null,
          status: 'ambiguous',
          origin: 'spoken',
          span: distinct[0].entry.span,
          spans: allSpans,
          note: 'multiple routes mentioned, please choose',
          candidates: distinct.map((d) => d.value),
          candidateSpans: distinct.map((d) => d.entry.span),
        };
        warnings.push({
          code: 'multiple_values',
          message: 'Multiple routes mentioned; please choose one.',
          span: distinct[1].entry.span,
        });
      }
    }

    // Times (spoken time words + derived 1-0-1 / 1-1-1-1 notation)
    const uniqueTimes: TimeOfDay[] = [];
    const allTimeSpans: Array<[number, number]> = [];
    let firstTimeSpan: [number, number] | undefined;
    let timeNote: string | undefined;
    for (const tm of timeMatches) {
      allTimeSpans.push(tm.span);
      if (!firstTimeSpan) firstTimeSpan = tm.span;
      if (!uniqueTimes.includes(tm.key)) {
        uniqueTimes.push(tm.key);
      }
      if (tm.note) {
        timeNote = tm.note;
      }
      if (tm.isAbbreviation) {
        warnings.push({
          code: 'abbreviation_expanded',
          message: `Abbreviation "${transcript.slice(tm.span[0], tm.span[1])}" expanded.`,
          span: tm.span,
        });
      }
    }

    let notationDerivedTimes = false;
    for (const dn of dosingNotations) {
      const slotMap: TimeOfDay[] =
        dn.parts.length === 3
          ? ['morning', 'afternoon', 'night']
          : ['morning', 'afternoon', 'evening', 'night'];
      allTimeSpans.push(dn.span);
      if (!firstTimeSpan) firstTimeSpan = dn.span;
      dn.parts.forEach((amt, slotIdx) => {
        if (amt > 0) {
          const slot = slotMap[slotIdx];
          if (!uniqueTimes.includes(slot)) {
            uniqueTimes.push(slot);
          }
        }
      });
      notationDerivedTimes = true;
    }

    if (uniqueTimes.length > 0) {
      const derivedOnlyFromNotation = timeMatches.length === 0 && notationDerivedTimes;
      instruction.times = {
        value: uniqueTimes,
        status: 'ok',
        origin: derivedOnlyFromNotation ? 'derived' : 'spoken',
        ruleId: derivedOnlyFromNotation ? 'D5' : undefined,
        span: firstTimeSpan,
        spans: allTimeSpans,
        note: derivedOnlyFromNotation
          ? 'derived from 1-0-1 notation'
          : timeNote ?? (notationDerivedTimes ? 'derived from 1-0-1 notation' : undefined),
      };
    }

    // Notation differing non-zero amounts (e.g. 1-0-2) -> ambiguous dose with candidate amounts
    if (dosingNotations.length > 0) {
      const notationAmounts: number[] = [];
      let notationForm: DoseForm | null = null;
      let firstNotationSpan: [number, number] | undefined;
      for (const dn of dosingNotations) {
        if (!firstNotationSpan) firstNotationSpan = dn.span;
        if (dn.form && !notationForm) notationForm = dn.form;
        for (const amt of dn.parts) {
          if (amt > 0 && !notationAmounts.includes(amt)) {
            notationAmounts.push(amt);
          }
        }
      }
      if (notationAmounts.length > 1 && firstNotationSpan) {
        const resolvedForm: DoseForm | null =
          notationForm ?? instruction.dose.value?.form ?? null;
        instruction.dose = {
          value: null,
          status: 'ambiguous',
          origin: 'derived',
          ruleId: 'D5',
          span: firstNotationSpan,
          spans: [
            ...(instruction.dose.spans ?? []),
            firstNotationSpan,
          ],
          note: 'dose amounts differ in 1-0-1 notation, please choose',
          candidates: notationAmounts.map((amount) => ({ amount, form: resolvedForm })),
          candidateSpans: notationAmounts.map(() => firstNotationSpan!),
        };
        warnings.push({
          code: 'multiple_values',
          message: 'Dose amounts differ in dosing notation; please choose one.',
          span: firstNotationSpan,
        });
      } else if (
        instruction.dose.status === 'missing' &&
        notationAmounts.length === 1 &&
        notationForm &&
        firstNotationSpan
      ) {
        instruction.dose = {
          value: { amount: notationAmounts[0], form: notationForm },
          status: notationForm === 'spoon' ? 'ambiguous' : 'ok',
          origin: 'derived',
          ruleId: 'D5',
          span: firstNotationSpan,
          spans: [firstNotationSpan],
          note: 'derived from 1-0-1 notation',
          candidates:
            notationForm === 'spoon'
              ? [
                  { amount: notationAmounts[0], form: 'teaspoon' },
                  { amount: notationAmounts[0], form: 'tablespoon' },
                ]
              : undefined,
        };
      }
    }

    // Food (D3: never derived; conflicting phrases -> ambiguous)
    const { distinct: distinctFoods, allSpans: allFoodSpans } = dedupeSpoken(
      foodMatches,
      (fm) => fm.key,
      (v) => v,
    );
    if (distinctFoods.length === 1) {
      instruction.food = {
        value: distinctFoods[0].value,
        status: 'ok',
        origin: 'spoken',
        span: distinctFoods[0].entry.span,
        spans: allFoodSpans,
      };
    } else if (distinctFoods.length > 1) {
      instruction.food = {
        value: null,
        status: 'ambiguous',
        origin: 'spoken',
        span: distinctFoods[0].entry.span,
        spans: allFoodSpans,
        note: 'conflicting food timing phrases, please choose',
        candidates: distinctFoods.map((d) => d.value),
        candidateSpans: distinctFoods.map((d) => d.entry.span),
      };
    }

    // Duration
    if (durations.length > 0) {
      const { distinct, allSpans } = dedupeSpoken(
        durations,
        (d) => d.value,
        (v) => `${v.amount}:${v.unit}`,
      );
      if (distinct.length === 1) {
        const dur0 = distinct[0].entry;
        instruction.duration = {
          value: dur0.value,
          status: dur0.status,
          origin: 'spoken',
          span: dur0.span,
          spans: allSpans,
          note: dur0.note,
        };
      } else {
        instruction.duration = {
          value: null,
          status: 'ambiguous',
          origin: 'spoken',
          span: distinct[0].entry.span,
          spans: allSpans,
          note: 'multiple durations mentioned, please choose',
          candidates: distinct.map((d) => d.value),
          candidateSpans: distinct.map((d) => d.entry.span),
        };
        warnings.push({
          code: 'multiple_values',
          message: 'Multiple durations mentioned; please choose one.',
          span: distinct[1].entry.span,
        });
      }
    }

    // Extra phrases
    if (extraPhrases.length > 0) {
      const phrases: PhraseKey[] = [];
      const extraSpans: Array<[number, number]> = [];
      for (const ep of extraPhrases) {
        extraSpans.push(ep.span);
        if (!phrases.includes(ep.key)) phrases.push(ep.key);
      }
      instruction.extra = {
        value: { phrases },
        status: 'ok',
        origin: 'spoken',
        span: extraPhrases[0].span,
        spans: extraSpans,
      };
    }

    // Frequency (D1 & D4)
    for (const sf of spokenFrequencies) {
      if (sf.isAbbreviation) {
        warnings.push({
          code: 'abbreviation_expanded',
          message: `Abbreviation "${transcript.slice(sf.span[0], sf.span[1])}" expanded.`,
          span: sf.span,
        });
      }
    }

    if (spokenFrequencies.length > 0) {
      const { distinct, allSpans } = dedupeSpoken(
        spokenFrequencies,
        (sf) => sf.value,
        (v) => (v.kind === 'as_needed' ? 'as_needed' : `times:${v.n}`),
      );
      if (distinct.length > 1) {
        instruction.frequency = {
          value: null,
          status: 'ambiguous',
          origin: 'spoken',
          span: distinct[0].entry.span,
          spans: allSpans,
          note: 'multiple frequencies mentioned, please choose',
          candidates: distinct.map((d) => d.value),
          candidateSpans: distinct.map((d) => d.entry.span),
        };
        warnings.push({
          code: 'multiple_values',
          message: 'Multiple frequency values mentioned; please choose one.',
          span: distinct[1].entry.span,
        });
      } else {
        const f0 = distinct[0].entry;
        if (
          f0.value.kind === 'times_per_day' &&
          uniqueTimes.length > 0 &&
          f0.value.n !== uniqueTimes.length
        ) {
          // D1 conflict
          const derivedFreq: FrequencyValue = {
            kind: 'times_per_day',
            n: uniqueTimes.length,
          };
          instruction.frequency = {
            value: null,
            status: 'ambiguous',
            origin: 'spoken',
            span: f0.span,
            spans: allSpans,
            note: `Spoken frequency (${f0.value.n} per day) conflicts with ${uniqueTimes.length} stated times`,
            candidates: [f0.value, derivedFreq],
            candidateSpans: firstTimeSpan ? [f0.span, firstTimeSpan] : [f0.span],
          };
          warnings.push({
            code: 'conflicting_frequency',
            message: 'Spoken frequency conflicts with stated times of day.',
            span: f0.span,
          });
        } else {
          let status: 'ok' | 'ambiguous' | 'invalid' = 'ok';
          let note = f0.note;
          if (f0.value.kind === 'times_per_day') {
            if (f0.value.n <= 0) {
              status = 'invalid';
              note = 'Enter a number greater than zero.';
            } else if (f0.value.n > SANITY_LIMITS.frequencyTimesPerDayMax) {
              status = 'ambiguous';
              note = 'unusually large, please check';
            }
          }
          instruction.frequency = {
            value: f0.value,
            status,
            origin: 'spoken',
            span: f0.span,
            spans: allSpans,
            note,
          };
        }
      }
    } else if (bothTimesSpans.length > 0 && uniqueTimes.length === 0) {
      // D4: dono time / both times without explicit times
      instruction.frequency = {
        value: null,
        status: 'ambiguous',
        origin: 'spoken',
        span: bothTimesSpans[0],
        note: 'which two times?',
      };
    } else if (uniqueTimes.length > 0) {
      // D1: derive frequency from count of explicitly stated times
      instruction.frequency = {
        value: { kind: 'times_per_day', n: uniqueTimes.length },
        status: 'ok',
        origin: 'derived',
        ruleId: 'D1',
        note: `Derived from ${uniqueTimes.length} stated time${uniqueTimes.length === 1 ? '' : 's'} of day`,
      };
    }

    // Step 4: Medicine name extraction (Section 9.3)
    const extractRunBackwardFrom = (anchorIndex: number): number[] | null => {
      const indices: number[] = [];
      let p = anchorIndex - 1;
      // Skip connecting fillers immediately before the anchor (e.g. "पैरासिटामोल की एक गोली")
      while (p >= 0 && !consumedItemIndices.has(p)) {
        const it = items[p];
        if (it.kind === 'unmatched' && isFillerToken(it.token)) {
          p--;
          continue;
        }
        break;
      }
      while (p >= 0) {
        if (consumedItemIndices.has(p)) break;
        const it = items[p];
        if (it.kind !== 'unmatched' || isFillerToken(it.token)) break;
        indices.unshift(p);
        p--;
      }
      return indices.length > 0 ? indices : null;
    };

    const extractRunAtStart = (): number[] | null => {
      const indices: number[] = [];
      for (let p = 0; p < items.length; p++) {
        if (consumedItemIndices.has(p)) break;
        const it = items[p];
        if (it.kind !== 'unmatched' || isFillerToken(it.token)) break;
        indices.push(p);
      }
      return indices.length > 0 ? indices : null;
    };

    let nameIndices: number[] | null = null;

    // Anchor 1: strength
    if (strengths.length > 0) {
      const sSpanStart = strengths[0].span[0];
      const anchorIdx = items.findIndex((it) => it.start === sSpanStart);
      if (anchorIdx > 0) {
        nameIndices = extractRunBackwardFrom(anchorIdx);
      }
    }

    // Anchor 2: first dose
    if (!nameIndices && doses.length > 0) {
      const dSpanStart = doses[0].span[0];
      const anchorIdx = items.findIndex((it) => it.start === dSpanStart);
      if (anchorIdx > 0) {
        nameIndices = extractRunBackwardFrom(anchorIdx);
      }
    }

    // Anchor 3: start of transcript when neither strength nor dose exists (and run is plausible)
    if (!nameIndices && strengths.length === 0 && doses.length === 0) {
      const candidate = extractRunAtStart();
      if (candidate) {
        const startOffset = items[candidate[0]].start;
        const endOffset = items[candidate[candidate.length - 1]].end;
        const rawSlice = transcript.slice(startOffset, endOffset);
        if (candidate.length <= 6 && rawSlice.length <= 80) {
          nameIndices = candidate;
        }
      }
    }

    if (nameIndices && nameIndices.length > 0) {
      for (const ni of nameIndices) {
        consumedItemIndices.add(ni);
      }
      const start = items[nameIndices[0]].start;
      const end = items[nameIndices[nameIndices.length - 1]].end;
      const verbatim = transcript.slice(start, end);
      instruction.medicineName = {
        value: verbatim,
        status: 'ok',
        origin: 'spoken',
        span: [start, end],
      };
    }

    // Multiple medicines check: >= 2 strengths (with name run before 2nd) OR (>= 2 doses with name run before 2nd)
    if (!warnings.some((w) => w.code === 'multiple_medicines')) {
      if (strengths.length >= 2) {
        const secondStrengthStart = strengths[1].span[0];
        const secondIdx = items.findIndex((it) => it.start === secondStrengthStart);
        if (secondIdx > 0 && extractRunBackwardFrom(secondIdx)) {
          warnings.push({
            code: 'multiple_medicines',
            message: 'Multiple medicines detected. Make one label per medicine.',
            span: strengths[1].span,
          });
        }
      }
      if (!warnings.some((w) => w.code === 'multiple_medicines') && doses.length >= 2) {
        const secondDoseStart = doses[1].span[0];
        const secondIdx = items.findIndex((it) => it.start === secondDoseStart);
        if (secondIdx > 0 && extractRunBackwardFrom(secondIdx)) {
          warnings.push({
            code: 'multiple_medicines',
            message: 'Multiple medicines detected. Make one label per medicine.',
            span: doses[1].span,
          });
        }
      }
    }

    // Step 5: Unparsed tokens (every unconsumed token that is not a filler)
    const unparsed: UnparsedToken[] = [];
    for (let i = 0; i < items.length; i++) {
      if (consumedItemIndices.has(i)) continue;
      const it = items[i];
      if (it.kind === 'unmatched') {
        if (!isFillerToken(it.token)) {
          unparsed.push({
            text: it.token.raw,
            span: [it.start, it.end],
          });
        }
      } else {
        // Unconsumed number (e.g. orphan_number) or unconsumed phrase
        unparsed.push({
          text: transcript.slice(it.start, it.end),
          span: [it.start, it.end],
        });
      }
    }

    return {
      transcript,
      instruction,
      unparsed,
      warnings,
    };
  } catch {
    const safeTranscript = (rawInput ?? '').normalize('NFC');
    return {
      transcript: safeTranscript,
      instruction: createEmptyInstruction(),
      unparsed: [],
      warnings: [
        {
          code: 'empty_transcript',
          message: 'Could not parse transcript safely.',
        },
      ],
    };
  }
}
