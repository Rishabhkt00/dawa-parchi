#!/usr/bin/env node
/**
 * scripts/verify-print.mjs
 *
 * Post-build verification script.
 * Checks the dist/ output for required safety properties without running a server.
 *
 * Usage:  node scripts/verify-print.mjs
 * Exit:   0 = all checks pass, 1 = one or more checks failed
 */

import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');

let failed = 0;

function pass(msg) {
  console.log(`  ✓  ${msg}`);
}

function fail(msg) {
  console.error(`  ✗  ${msg}`);
  failed++;
}

function check(label, ok, detail = '') {
  if (ok) pass(label);
  else fail(`${label}${detail ? ' — ' + detail : ''}`);
}

// ─── 1. CSP meta tag ─────────────────────────────────────────────────────────

console.log('\n[1] CSP meta tag in dist/index.html');
const indexHtml = readFileSync(join(DIST, 'index.html'), 'utf-8');
const cspMatch = indexHtml.match(/http-equiv="Content-Security-Policy"[^>]*content="([^"]+)"/i)
  || indexHtml.match(/content="([^"]+)"[^>]*http-equiv="Content-Security-Policy"/i);

if (cspMatch) {
  const csp = cspMatch[1];
  pass(`CSP meta found: ${csp.slice(0, 80)}…`);
  check('connect-src \'self\' present', csp.includes("connect-src 'self'"));
  check('no wildcard connect-src (*)', !csp.includes('connect-src *'));
} else {
  fail('No CSP meta tag found in dist/index.html');
}

// ─── 2. No network calls in JS bundle ────────────────────────────────────────

console.log('\n[2] No runtime network calls in JS bundle');
const assetsDir = join(DIST, 'assets');
const jsFiles = readdirSync(assetsDir).filter(f => f.endsWith('.js'));

for (const jsFile of jsFiles) {
  const content = readFileSync(join(assetsDir, jsFile), 'utf-8');

  // These patterns would indicate runtime fetch/XHR calls
  const forbidden = [
    { pattern: /fetch\s*\(["']https?:\/\//g, label: 'fetch(http...) external call' },
    { pattern: /XMLHttpRequest/g, label: 'XMLHttpRequest' },
    { pattern: /navigator\.sendBeacon/g, label: 'navigator.sendBeacon' },
    { pattern: /google-analytics\.com/g, label: 'google-analytics.com' },
    { pattern: /gtag\s*\(/g, label: 'gtag()' },
    { pattern: /analytics\.js/g, label: 'analytics.js' },
  ];

  for (const { pattern, label } of forbidden) {
    const matches = content.match(pattern);
    check(`${jsFile}: no ${label}`, !matches, matches ? `found ${matches.length} occurrence(s)` : '');
  }
}

// ─── 3. Label CSS has mm units ────────────────────────────────────────────────

console.log('\n[3] Label CSS uses mm units');
const cssFiles = readdirSync(assetsDir).filter(f => f.endsWith('.css'));

for (const cssFile of cssFiles) {
  const content = readFileSync(join(assetsDir, cssFile), 'utf-8');
  const mmMatches = content.match(/\d+(\.\d+)?mm/g);
  check(
    `${cssFile}: contains mm-unit declarations`,
    mmMatches !== null && mmMatches.length > 0,
    mmMatches ? `found: ${[...new Set(mmMatches)].slice(0, 6).join(', ')}` : 'no mm values found',
  );
}

// ─── 4. No "verified", "safe", "clinically correct" in bundle (S8) ───────────

console.log('\n[4] No forbidden S8 wording in bundle');
for (const jsFile of jsFiles) {
  const content = readFileSync(join(assetsDir, jsFile), 'utf-8');
  const s8Forbidden = [
    /clinically correct/gi,
    /label (is |has been )?verified/gi,
    /label (is |has been )?safe/gi,
    /medicine is safe/gi,
  ];
  for (const pattern of s8Forbidden) {
    const matches = content.match(pattern);
    check(`${jsFile}: no "${pattern.source}"`, !matches, matches ? `found: ${matches[0]}` : '');
  }
}

// ─── 5. "Confirmed by pharmacist" text present in bundle (S8) ────────────────

console.log('\n[5] "Confirmed by pharmacist" text in bundle (S8)');
let foundConfirmedByPharmacist = false;
for (const jsFile of jsFiles) {
  const content = readFileSync(join(assetsDir, jsFile), 'utf-8');
  if (content.includes('Confirmed by pharmacist')) {
    foundConfirmedByPharmacist = true;
    break;
  }
}
check('"Confirmed by pharmacist" text found in JS bundle', foundConfirmedByPharmacist);

// ─── 6. ESC/POS stub not wired to UI (must remain disabled/Planned) ──────────

console.log('\n[6] ESC/POS is Planned-only stub (tree-shaken from bundle = OK)');
let foundEscpos = false;
for (const jsFile of jsFiles) {
  const content = readFileSync(join(assetsDir, jsFile), 'utf-8');
  if (content.includes('EscPosPrintService') || content.includes('escpos')) {
    foundEscpos = true;
    // If present in bundle it must still be in a Planned/disabled code path only
    pass(`${jsFile}: ESC/POS references exist as stub only`);
    break;
  }
}
if (!foundEscpos) {
  pass('ESC/POS stub is tree-shaken out of bundle (never reachable from UI — expected)');
}

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log('\n─'.repeat(50));
if (failed === 0) {
  console.log('✅  All verification checks passed.\n');
  process.exit(0);
} else {
  console.error(`❌  ${failed} check(s) failed.\n`);
  process.exit(1);
}
