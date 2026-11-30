# Verification Script — `scripts/verify-print.mjs`

> Automated post-build safety check for the Dawa Parchi production bundle.

---

## Purpose

The verify-print script statically analyses the `dist/` output of `npm run build` and asserts six groups of safety properties. It runs in under 1 second, requires only Node.js (no browser), and exits with code `0` on success or `1` on failure.

It is designed to be run as the final step of the CI gate:

```bash
npm run build && node scripts/verify-print.mjs
```

---

## Running It

```bash
# Build first (required)
npm run build

# Then verify
node scripts/verify-print.mjs
```

Expected output on success:

```
[1] CSP meta tag in dist/index.html
  ✓  CSP meta found: default-src 'self'; script-src 'self'; …
  ✓  connect-src 'self' present
  ✓  no wildcard connect-src (*)

[2] No runtime network calls in JS bundle
  ✓  index-XXX.js: no fetch(http...) external call
  ✓  index-XXX.js: no XMLHttpRequest
  …

[3] Label CSS uses mm units
  ✓  index-XXX.css: contains mm-unit declarations (found: 58mm, 80mm, …)

[4] No forbidden S8 wording in bundle
  ✓  index-XXX.js: no "clinically correct"
  …

[5] "Confirmed by pharmacist" text in bundle (S8)
  ✓  "Confirmed by pharmacist" text found in JS bundle

[6] ESC/POS is Planned-only stub
  ✓  index-XXX.js: ESC/POS references exist as stub only

──────────────────────────────────────────────────
✅  All verification checks passed.
```

---

## Checks Explained

### [1] CSP meta tag

Reads `dist/index.html` and finds the `<meta http-equiv="Content-Security-Policy">` tag.

- **`connect-src 'self'` present** — Ensures the app cannot make cross-origin XHR/fetch calls. This enforces the "zero network calls at runtime" requirement.
- **No wildcard** — Ensures `connect-src *` was not accidentally introduced.

**What it does NOT check:** Whether the CSP is correctly enforced at runtime (a browser test would be needed for that).

### [2] No runtime network calls in JS bundle

Scans every `.js` file in `dist/assets/` for:

| Pattern | Why forbidden |
|---|---|
| `fetch("https://…")` or `fetch('https://…')` | External API calls |
| `XMLHttpRequest` | Legacy XHR |
| `navigator.sendBeacon` | Analytics beacon |
| `google-analytics.com` | GA tracking pixel |
| `gtag()` | Google Tag Manager |
| `analytics.js` | Any analytics script |

> **Note:** `fetch` with a relative URL (e.g. `fetch('/api')`) is not flagged because `connect-src 'self'` already blocks cross-origin fetches. The app has no backend, so any relative `fetch` would fail in production anyway.

### [3] Label CSS has mm units

Checks that at least one CSS file in `dist/assets/` contains a measurement in `mm` (e.g. `58mm`, `80mm`, `0.5mm`). This confirms that the label stylesheet was built and included.

### [4] No forbidden S8 wording

Scans JS bundle for strings that violate safety invariant S8:

| Forbidden | Reason |
|---|---|
| `clinically correct` | Implies medical validation the app cannot provide |
| `label is verified` / `label has been verified` | Implies external verification |
| `label is safe` / `label has been safe` | Medical claim |
| `medicine is safe` | Medical claim |

The allowed wording is exactly: **"Confirmed by pharmacist"**

### [5] "Confirmed by pharmacist" text present

A positive check: confirms the required S8 wording is actually in the bundle. If the label component was accidentally removed from the build, this check catches it.

### [6] ESC/POS is Planned stub

Confirms that `EscPosPrintService` or `escpos` references exist in the bundle (meaning the stub code was included) without asserting much about how it's wired — the actual UI-level check that the button is disabled is covered by the Playwright E2E tests.

---

## Interpreting Failures

| Check fails | Likely cause | Fix |
|---|---|---|
| CSP meta not found | `index.html` missing the CSP meta tag | Add it back to `index.html` |
| `connect-src 'self'` missing | CSP was changed | Restore `connect-src 'self'` |
| `fetch(https://…)` found | A new library or analytics was added | Remove or proxy through self |
| No mm units in CSS | `label.css` was not imported or the build stripped it | Re-import in a component |
| Forbidden S8 wording | UI copy was accidentally changed | Revert to "Confirmed by pharmacist" |
| "Confirmed by pharmacist" missing | Label component removed from bundle | Check tree-shaking, re-import Label |

---

## Extending the Script

To add a new check, add a `console.log('\n[N] …')` section and call `check(label, booleanExpression)`. The script aggregates all failures and exits non-zero at the end.

---

*This script verifies static bundle properties only. Dynamic runtime safety (speech, print dialog, pharmacist workflow) is covered by `e2e/fake-speech.spec.ts` and `docs/manual-qa.md`.*
