# Manual QA Checklist — Dawa Parchi

> Run this checklist on every release before distributing to pharmacies.
> Each test must be performed by a human in a real browser with a real or simulated printer.

---

## Environment Setup

- [ ] Browser: Chrome (latest stable) or Edge (Chromium)
- [ ] OS: macOS / Windows (not incognito — speech needs mic permission)
- [ ] Microphone attached and permitted for `localhost`
- [ ] Thermal printer connected if testing physical print (58 mm or 80 mm paper)
- [ ] Run `npm run build && npm run preview` and open `http://localhost:5173`

---

## 1. Initial Load

| # | Test | Expected | Pass / Fail |
|---|---|---|---|
| 1.1 | Open the app | Header shows "Dawa Parchi / दवा पर्ची" | |
| 1.2 | Check header badge | Shows "Browser printing (printer not detected by the app)" | |
| 1.3 | Open browser DevTools → Network | Zero outbound network requests on load | |
| 1.4 | Check Application → Local Storage | No medication data stored | |
| 1.5 | Inspect `<meta http-equiv="Content-Security-Policy">` | `connect-src 'self'` present | |

---

## 2. Demo Load & Parsing

| # | Test | Expected | Pass / Fail |
|---|---|---|---|
| 2.1 | Click "Load demo" | Transcript fills with Hindi/English demo text | |
| 2.2 | Medicine name field | Shows "Paracetamol" verbatim (no translation/change) | |
| 2.3 | Strength | "500 mg" | |
| 2.4 | Dose | "1 tablet" | |
| 2.5 | Frequency | "2 times/day" with "derived (D1)" badge | |
| 2.6 | Times | "Morning, Evening" or equivalent | |
| 2.7 | Food | "After food" | |
| 2.8 | Duration | "5 days" | |
| 2.9 | Route | Blank / missing (not filled with a default) | |

---

## 3. Safety Invariant S3 — Medicine Name Verbatim

| # | Test | Expected | Pass / Fail |
|---|---|---|---|
| 3.1 | Type "Dolo 650" into transcript, click Process | Medicine name shows "Dolo 650" exactly | |
| 3.2 | Type "Augmentin 625" into transcript | Medicine name shows "Augmentin 625" exactly | |
| 3.3 | Type a misspelled name e.g. "Paracetamool" | Shown verbatim, not corrected | |

---

## 4. Safety Invariant S5 — Bare Number Has No Silent Unit

| # | Test | Expected | Pass / Fail |
|---|---|---|---|
| 4.1 | Type "Paracetamol 2 subah" | Dose shows "2" with no strength unit auto-applied | |
| 4.2 | Strength field | Blank / missing if only "2" was spoken | |

---

## 5. Safety Invariant S6 — Missing Stays Missing

| # | Test | Expected | Pass / Fail |
|---|---|---|---|
| 5.1 | Type transcript with no route | Route field blank, not "oral" or "N/A" | |
| 5.2 | Type transcript with no duration | Duration field blank | |
| 5.3 | Label generated from above | Missing fields simply absent from label (no "—" or "N/A") | |

---

## 6. Confirmation Flow

| # | Test | Expected | Pass / Fail |
|---|---|---|---|
| 6.1 | Load demo → click "CONFIRM & GENERATE LABEL" | Label preview appears | |
| 6.2 | Label footer text | Reads "Confirmed by pharmacist" exactly | |
| 6.3 | Label footer text | Does NOT contain "verified", "safe", or "clinically correct" | |
| 6.4 | Workflow stepper | Shows step 3 (Label) as active | |

---

## 7. Safety Invariant S7 — Edit Invalidates Confirmation

| # | Test | Expected | Pass / Fail |
|---|---|---|---|
| 7.1 | Confirm a label, then click "Edit instructions" | "Confirmed by pharmacist" badge disappears | |
| 7.2 | After 7.1, CONFIRM button appears again | ✓ | |
| 7.3 | Confirm, then change label language in settings | Confirmation invalidated, must re-confirm | |
| 7.4 | Confirm, then change label size in settings | Confirmation invalidated, must re-confirm | |

---

## 8. Safety Invariant S8 — No Forbidden Wording

Search the entire visible UI (all states) for these strings — none should appear:

| Forbidden string | Search result |
|---|---|
| "verified" | Not found |
| "clinically correct" | Not found |
| "safe" (in context of medicine) | Not found |
| "Label printed" | Not found |
| "Print successful" | Not found |

---

## 9. Safety Invariant S9 — Honest Speech & Printer Status

| # | Test | Expected | Pass / Fail |
|---|---|---|---|
| 9.1 | Load app in browser with no microphone | Microphone button disabled or shows error — never shows "listening" if not recognised | |
| 9.2 | Print button (after confirm) | Opens OS print dialog — does NOT then show "Label printed" | |
| 9.3 | Cancel print dialog | App does not show "Label printed" | |

---

## 10. Settings Panel

| # | Test | Expected | Pass / Fail |
|---|---|---|---|
| 10.1 | Open Settings | Label Language and Label Size controls visible | |
| 10.2 | Switch label language Hindi ↔ English | Label language switches (invalidates confirmation) | |
| 10.3 | Switch label size 58 mm ↔ 80 mm | Label size switches (invalidates confirmation) | |
| 10.4 | ESC/POS button | Visibly disabled, labelled "(Planned)" | |
| 10.5 | Hindi wording notice | Warning notice shown that Hindi wording is not clinically reviewed | |

---

## 11. Label Rendering

| # | Test | Expected | Pass / Fail |
|---|---|---|---|
| 11.1 | 58 mm label | Width renders as ~58 mm in print preview | |
| 11.2 | 80 mm label | Width renders as ~80 mm in print preview | |
| 11.3 | Hindi label `lang` attr | `<div data-testid="dp-label">` has `lang="hi"` | |
| 11.4 | English label `lang` attr | `<div data-testid="dp-label">` has `lang="en"` | |
| 11.5 | Print preview (Ctrl+P) | Only label visible, no nav/header/form visible | |

---

## 12. Recent Labels

| # | Test | Expected | Pass / Fail |
|---|---|---|---|
| 12.1 | Confirm a label | Recent labels section shows entry with medicine name | |
| 12.2 | Confirm second label | Both labels shown in recent labels | |
| 12.3 | Refresh page | Recent labels cleared (session-only, no persistence) | |

---

## 13. New Label

| # | Test | Expected | Pass / Fail |
|---|---|---|---|
| 13.1 | Click "Start new label" | Transcript, all fields, confirmation badge all cleared | |
| 13.2 | Workflow stepper | Returns to Step 1 | |

---

## 14. Voice Input (requires microphone)

| # | Test | Expected | Pass / Fail |
|---|---|---|---|
| 14.1 | Click microphone button | Browser requests mic permission | |
| 14.2 | Speak "Paracetamol 500 mg ek tablet subah shaam" | Interim text shows in transcript during speech | |
| 14.3 | After speaking stops | Final transcript fills, auto-processes | |
| 14.4 | Interim vs final display | Interim shown in lighter colour, final in normal colour | |

---

## 15. Accessibility

| # | Test | Expected | Pass / Fail |
|---|---|---|---|
| 15.1 | Tab through entire form | All interactive elements reachable by keyboard | |
| 15.2 | Touch targets | All buttons ≥ 44 × 44 px (`.dp-touch` class) | |
| 15.3 | Workflow stepper | Has `role="navigation"` and `aria-label` | |
| 15.4 | Confirmation status | Has `role="status"` | |
| 15.5 | Screen reader (VoiceOver/NVDA) | Form fields correctly announced by label | |

---

## Sign-off

| Field | Value |
|---|---|
| Tested by | |
| Date | |
| Browser + version | |
| OS | |
| Build hash (`git rev-parse HEAD`) | |
| All items passed? | ☐ Yes ☐ No — see notes below |

**Notes:**

---

*This checklist is provided for QA purposes only and does not constitute clinical validation. All label content remains the responsibility of the licensed pharmacist.*
