# Dawa Parchi Safety Invariants & Working Rules

## Safety Invariants (Section 3 — Verbatim)

S1. Nothing appears on a label that the pharmacist did not see and confirm.
S2. Every field value has provenance: spoken (with a transcript span), derived (with a named rule from section 9) or manual.
S3. Never invent, auto-correct, transliterate or translate a medicine name. Never match names against a drug list.
S4. Never infer dose from strength, and never infer any instruction, warning or timing from the medicine identity.
S5. A bare number never receives a unit. 500 is not 500 mg. Never silently resolve 50 versus 500.
S6. Missing stays missing. It is omitted from the label, never filled with defaults, common values or "N/A".
S7. Any edit after confirmation invalidates the confirmation.
S8. Passing software validation is not clinical verification. The UI never says "verified", "safe" or "correct". It says "confirmed by pharmacist".
S9. Never claim a success that was not observed: speech recognition working, a printer detected, or a label "printed".

## Working Rules (Section 1)

- **Scope discipline:** Build what is specified. No extra libraries, features, pages or infrastructure. Anything extra goes under "Stretch" in the README, and only after the Definition of Done in section 18 is met.
- **Terminal:** Stay inside the workspace. No sudo, no global installs, no Docker, no system settings changes, nothing deleted outside the workspace.
- **Machine limits:** Apple Silicon Mac with 8 GB RAM. One dev server at a time, `vitest run` rather than watch mode, no parallel heavy jobs.
- **Git:** One commit per phase gate with a clear message.
- **Browser subagent:** After each phase, open the running dev server, exercise the flows built in that phase, and attach screenshots as artifacts (plus a recording of the full end-to-end flow after Phase 4). Check the browser console for errors every time.
- **Playwright:** Dev dependency, Chromium only, one worker, for print emulation, PDF page size, and fake-speech E2E tests. Never claim to have tested a real microphone or physical printer.
- **Ambiguity:** Choose the safer option, record it under "Assumptions" in the README and in `docs/PROGRESS.md`, and continue.
- **Honesty protocol:** Never fake a feature, test result, or verification. Unimplemented controls are removed or visibly disabled and labelled "Planned".
- **Medical boundary:** Dawa Parchi is not an AI doctor. It never prescribes, diagnoses, recommends doses, or makes any medical decision.
