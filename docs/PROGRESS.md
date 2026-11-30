# Dawa Parchi — Build Progress

## Project Info
- **Node.js:** `v26.13.0`
- **npm:** `11.20.0`

## Phase Status

| Phase | Name | Status | Gate Passed | Commit |
|---|---|---|---|---|
| 1 | Core interface | Done | Yes | `47810b4` |
| 2 | Speech and parsing | Done | Yes (61/61 tests) | `fc22744` |
| 3 | Verification and label | Done | Yes (61/61 tests) | `1d69e38` |
| 4 | Printing and polish | Done | Yes (61 unit + 12 E2E) | Phase 4 commit |
| 5 | Hackathon polish: intro, read aloud, mobile speech | Done | Pending local run | — |

## Decisions & Assumptions
- Using Tailwind CSS v4 (`@tailwindcss/vite`) for app UI and pure hand-written CSS in millimetres (`src/styles/label.css`) for the label and print output.
- Missing medicine name is a deliberate `block` validation level because a label without medicine identity is clinically meaningless.
- Dose heuristic for `number` directly after medicine name followed by a dose form: `<= 10` is treated as dose with review note ("read as dose, please check"); `> 10` is ambiguous strength (`unit: null`, dose missing, note "could be strength or quantity").
- Concentrations like `250 mg/5 ml` are not auto-parsed; they appear in unparsed text and can be entered verbatim into `strength.text`.

## Controls Inventory
- **Header:**
  - `EN` / `हिन्दी` buttons: switches interface language in memory.
  - Printer status chip: read-only indicator ("Browser printing (printer not detected by the app)").
  - `Settings` button: opens Settings drawer/section.
- **Voice & Transcript Input:**
  - `Hindi (hi-IN)` / `English (en-IN)` buttons: selects speech recognition language.
  - Mic button (`Speak` / `Listening`), `Start`, `Stop`: disabled in Phase 1 until Phase 2 `SpeechService` is wired.
  - Transcript textarea: editable, supports `Cmd/Ctrl+Enter`.
  - `Clear` button: clears transcript.
  - `Process` button: disabled in Phase 1 until Phase 2 parser is wired.
  - `Load demo` + dropdown menu: populates transcript with demo sample tagged `"Demo input, not from speech"`.
- **Instruction Review:**
  - `Start new label` button: resets transcript, instruction fields, workflow, and state.
  - Manual inputs for Medicine name, Strength (amount, unit, concentration text), Dose (amount, form), Frequency (times/day, SOS), Times checkboxes, Food timing buttons, Duration (amount, unit), Route select, Extra instructions, and Warning options/text.

## Open Issues
- Unreviewed new Hindi label string (`TODO-review`): `'पानी के साथ लें'` (`phrase.with_water`, added in Task 2).
- Unreviewed Hindi tagline string (`TODO-review`): `'दवा की बात, साफ़ पर्ची के साथ'` (`brand.tagline`).
