# Dawa Parchi — दवा पर्ची

![Dawa Parchi — Dawa ki baat saaf parchi ke saath](src/assets/dawa-parchi-lockup.jpg)

> **Dawa ki baat saaf parchi ke saath** — *Medicine instruction label generator for Indian pharmacies*
> 
> A fully client-side, zero-backend React + TypeScript app that accepts Hindi/Hinglish/English spoken or typed medicine instructions, structures them into a pharmacist-confirmed label, and prints on a thermal printer (58 mm or 80 mm).

---

## Purpose

Pharmacists in India frequently give medicine instructions verbally. Dawa Parchi helps capture those instructions as text, structure them into clearly labelled fields, require pharmacist sign-off, and print a thermal label — all without any server, cloud API, or storage of medication data.

---

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Open http://localhost:5173
```

### Run with Docker

```bash
docker compose up --build

# Open http://localhost:3000
```

### Demo flow

1. Click **Load demo** — fills the transcript with a sample Hindi/English instruction
2. Fields are auto-parsed (medicine name, strength, dose, frequency, timing, food, duration)
3. Review and manually correct any field if needed
4. Click **CONFIRM & GENERATE LABEL** — only after the pharmacist has verified every field
5. Click **Print label** — opens the OS print dialog
6. Click **Start new label** to clear everything and start over

---

## Dev Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server on port 5173 |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Serve `dist/` on port 5173 |
| `npm run typecheck` | `tsc --noEmit` strict check |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit + integration tests |
| `npm run e2e` | Playwright E2E (Chromium, requires `npm run build` first) |
| `node scripts/verify-print.mjs` | Post-build safety checks |

### Full gate (run before committing)

```bash
npm run typecheck && npm run lint && npm test && npm run build && npm run e2e && node scripts/verify-print.mjs
```

---

## Architecture

```
src/
├── types/           # MedicationInstruction, ConfirmedSnapshot, field types
├── config/          # Validation levels, label sizes, sanity limits
├── data/            # Hindi numbers, time-of-day, frequency, dose forms, phrase table
├── utils/           # normalise.ts (tokeniser), hindiNumbers.ts, formatters.ts
├── services/
│   ├── instructionParser.ts   # Deterministic longest-phrase-first parser
│   ├── speechRecognition.ts   # WebSpeechService (hi-IN / en-IN)
│   ├── workflow.ts            # Pure useReducer state machine
│   ├── validation.ts          # Field validation, BLOCK/ACKNOWLEDGE/OPTIONAL
│   ├── snapshot.ts            # FNV-1a confirmed snapshot + hash
│   └── printing.ts            # BrowserPrintService + EscPosPrintService (Planned stub)
├── components/
│   ├── Header.tsx             # Language toggle, printer status badge
│   ├── WorkflowStepper.tsx    # Step indicator
│   ├── TranscriptEditor.tsx   # Textarea with spoken-word highlights
│   ├── VoiceInput.tsx         # Microphone button, speech state
│   ├── InstructionForm.tsx    # Field grid with provenance badges
│   ├── ConfirmationCard.tsx   # Acknowledgement checkboxes + CONFIRM button
│   ├── Label.tsx              # Pure label component (58 mm / 80 mm)
│   ├── LabelPreview.tsx       # Preview + recent labels history
│   └── SettingsPanel.tsx      # Label language, size, ESC/POS stub
└── App.tsx                    # Orchestrates workflow via useReducer
```

---

## Speech Recognition

Uses the **Web Speech API** (`SpeechRecognition`) with language `hi-IN` / `en-IN` (auto-selected by interface language). The app displays a live interim transcript while the pharmacist speaks.

> **Note (S9):** The app never claims speech recognition is working unless it has actually received a result from the browser API. If the browser does not support speech recognition, the input falls back to typed entry.

On phones, speech engines revise and re-index earlier results (iPhone Safari) or repeat earlier text (Android Chrome), which made words go missing or appear twice. On mobile the app rebuilds the whole spoken text on every update and fills the fields when you tap **Stop**. iPhone keeps listening through short pauses; Android listens for one sentence per tap.

The default speech language is **English (en-IN)**, which transcribes Hinglish (English medicine names with Hindi instructions) most reliably. Use **Hindi (hi-IN)** for instructions spoken fully in Hindi. Phone microphones only work on an `https://` site (for example the Vercel deployment), not on a local network address.

---

## Read Aloud

After the pharmacist confirms the label, **Read aloud / सुनाएं** speaks it in the label language (Hindi `hi-IN` or English `en-IN`) using the browser's built-in text-to-speech, for patients who cannot read.

- The spoken text is built only from the confirmed snapshot, using the same wording as the printed label (`src/utils/labelText.ts`), so it never says anything the label does not (S1). Missing fields are skipped (S6).
- "Reading…" is shown only after the browser reports that speech actually started (S9).
- If the device has no Hindi voice installed, the app says so. Edge and Chrome on Windows/Android include Hindi voices.

---

## Parsing

The instruction parser is **deterministic** and **longest-phrase-first**:

1. The transcript is normalised (Devanagari digits → ASCII, `500mg` → `500 mg`, slash splitting)
2. All known Hindi/Hinglish/English phrases are matched longest-first (no overlapping)
3. Numbers are matched separately (1–1000, fractions like `½`, `dedh`, `aadha`)
4. Number roles (D1–D4 derivation rules) assign bare numbers to dose, frequency, duration, etc.
5. Medicine name is extracted as the first unmatched token sequence
6. All unmatched tokens are reported as `unparsed` (shown to pharmacist, never silently dropped)

**Safety invariant S3:** The parser never modifies, translates, or autocorrects medicine names. The medicine name is always taken verbatim from the transcript.

---

## Label

Labels are rendered in CSS with **mm units** (58 mm or 80 mm width). They print correctly with `@media print`.

- **Language:** Hindi (`lang="hi"`, Noto Sans Devanagari) or English (Inter)
- **Footer:** Always reads "Confirmed by pharmacist" — never "verified", "safe", or "correct" (S8)
- **Strength / dose / frequency** are formatted using provenance-traceable field values only
- **Missing fields** are simply omitted — never filled with defaults or "N/A" (S6)

---

## Limitations (read before using)

| Limitation | Detail |
|---|---|
| **No printer detection (S9)** | Browsers cannot detect physical printers. The status badge says "printer not detected by the app". |
| **Hindi wording not clinically reviewed** | All Hindi text in the label is a reasonable translation but has not been reviewed by a licensed pharmacist or Hindi medical translator. Do not rely on Hindi label wording without independent review. |
| **No drug name validation** | The app does not validate, autocorrect, or cross-reference medicine names against any database. The pharmacist is solely responsible for verifying the medicine name. |
| **No clinical advice** | This app does not provide dosing advice. All instruction fields come from the pharmacist's spoken input. |
| **ESC/POS printing: Planned** | Direct thermal printer control via ESC/POS is planned but not yet implemented. Current printing uses the OS print dialog. |
| **Read-aloud voice quality** | Depends on the voices installed on the device. Pronunciation of medicine names is not checked. |
| **Session-only history** | Recent labels are stored in memory only. Closing the tab clears history. |
| **No offline installation** | The app requires a browser. No PWA/service worker is included in this version. |

---

## Safety Invariants

The codebase enforces 9 safety invariants throughout (see [`.agents/rules/dawa-parchi-safety.md`](.agents/rules/dawa-parchi-safety.md)):

| ID | Invariant |
|---|---|
| S1 | Nothing appears on the label that the pharmacist did not confirm |
| S2 | Every field value has a provenance (spoken span, derived rule ID, or manual) |
| S3 | Medicine name is never modified, translated, or autocorrected |
| S4 | Dose is never inferred from strength; instructions are never inferred from identity |
| S5 | A bare number never gets a unit silently applied |
| S6 | Missing fields stay missing — never filled with defaults or "N/A" |
| S7 | Any edit after confirmation invalidates the snapshot and requires re-confirmation |
| S8 | The UI never says "verified", "safe", or "correct" — only "Confirmed by pharmacist" |
| S9 | Speech recognition and printer status are never claimed as working unless observed |

---

## Project Structure (key files)

```
dawa-parchi/
├── src/                  # Application source
├── e2e/                  # Playwright end-to-end tests
├── scripts/
│   └── verify-print.mjs  # Post-build safety checks
├── docs/
│   ├── PROGRESS.md        # Phase-by-phase build log
│   ├── manual-qa.md       # Manual QA checklist
│   └── verification/
│       └── README.md      # verify-print.mjs documentation
├── .agents/rules/         # Safety rules for AI agents
├── playwright.config.ts
├── vite.config.ts
└── tsconfig.json
```

---

## Licence

For educational and demonstration purposes. Not for clinical use without independent pharmacist and regulatory review.
