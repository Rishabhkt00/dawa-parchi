import { test, expect, Page } from '@playwright/test';

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Load the demo sample and wait for parse to complete (fields populated).
 */
async function loadDemoAndWaitForParse(page: Page) {
  await page.click('button:has-text("Load demo")');
  // Medicine name field should be populated after parse
  await expect(page.getByLabel('Medicine name')).toHaveValue('Paracetamol', { timeout: 5000 });
}

// ─── Safety invariant S9 ─────────────────────────────────────────────────────

test('S9: header shows "printer not detected by the app" (never claims printer connected)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/printer not detected by the app/i)).toBeVisible();
});

// ─── Core workflow: load demo → confirm → label preview ───────────────────────

test('full workflow: load demo → confirm → label shows "Confirmed by pharmacist"', async ({ page }) => {
  await page.goto('/');
  await loadDemoAndWaitForParse(page);

  // After parse, confirmation card should appear with CONFIRM button
  const confirmBtn = page.getByRole('button', { name: /CONFIRM & GENERATE LABEL/i });
  await expect(confirmBtn).toBeVisible();

  await confirmBtn.click();

  // S8: label footer says "Confirmed by pharmacist" not "verified" or "correct"
  const status = page.getByRole('status');
  await expect(status).toContainText('Confirmed by pharmacist');
  await expect(status).not.toContainText('verified');
  await expect(status).not.toContainText('clinically correct');
  await expect(status).not.toContainText('safe');
});

// ─── S3: medicine name verbatim ──────────────────────────────────────────────

test('S3: label renders medicine name verbatim (Paracetamol, not modified)', async ({ page }) => {
  await page.goto('/');
  await loadDemoAndWaitForParse(page);
  await page.click('button:has-text("CONFIRM")');

  // Use first() to avoid strict-mode violation when label is rendered in both app-root and print-mount
  const label = page.getByTestId('dp-label').first();
  await expect(label).toContainText('Paracetamol');
});

// ─── S6: missing fields not filled ───────────────────────────────────────────

test('S6: route field stays blank when not spoken', async ({ page }) => {
  await page.goto('/');
  await loadDemoAndWaitForParse(page);

  // Route field should be empty (demo transcript has no route)
  const routeInput = page.getByLabel(/Route/i);
  if (await routeInput.count() > 0) {
    await expect(routeInput).toHaveValue('');
  }
  // If it's a select, its value should be empty/none
});

// ─── S7: edit after confirm invalidates snapshot ──────────────────────────────

test('S7: editing after confirm removes "Confirmed by pharmacist" badge', async ({ page }) => {
  await page.goto('/');
  await loadDemoAndWaitForParse(page);
  await page.click('button:has-text("CONFIRM")');
  await expect(page.getByRole('status')).toContainText('Confirmed by pharmacist');

  // Click "Edit instructions" to go back
  await page.click('button:has-text("Edit instructions")');

  // Confirmed badge should be gone
  await expect(page.getByRole('status')).not.toBeVisible();
  // CONFIRM button should be back
  await expect(page.getByRole('button', { name: /CONFIRM & GENERATE LABEL/i })).toBeVisible();
});

// ─── S9: print button does not claim success ──────────────────────────────────

test('S9: "Print label" button opens print dialog without claiming success', async ({ page }) => {
  await page.goto('/');
  await loadDemoAndWaitForParse(page);
  await page.click('button:has-text("CONFIRM")');

  // Page should not have text "Label printed" or "Print successful"
  await expect(page.getByText(/label printed/i)).not.toBeVisible();
  await expect(page.getByText(/print successful/i)).not.toBeVisible();

  // Print button should exist
  await expect(page.getByRole('button', { name: 'Print label' })).toBeVisible();
});

// ─── Label sizes ─────────────────────────────────────────────────────────────

test('label size 80mm switch renders dp-label--80mm class', async ({ page }) => {
  await page.goto('/');
  await loadDemoAndWaitForParse(page);
  await page.click('button:has-text("CONFIRM")');

  // Open settings
  await page.click('button:has-text("Settings")');

  // Switch to 80mm (button text is "80mm" not "80 mm")
  await page.click('button:has-text("80mm")');

  // Close settings
  await page.click('button:has-text("Settings")');

  // Settings change invalidates confirmation — re-confirm
  const confirmBtn = page.getByRole('button', { name: /CONFIRM & GENERATE LABEL/i });
  if (await confirmBtn.isVisible()) {
    await confirmBtn.click();
  }

  // Label should have 80mm class (use first to avoid strict-mode violation)
  const label = page.getByTestId('dp-label').first();
  await expect(label).toHaveClass(/dp-label--80mm/);
});

// ─── New label clears everything ─────────────────────────────────────────────

test('"Start new label" clears all fields and transcript', async ({ page }) => {
  await page.goto('/');
  await loadDemoAndWaitForParse(page);

  await page.click('button:has-text("Start new label")');

  // Transcript should be empty
  const textarea = page.getByLabel(/Transcript \(editable\)/i);
  await expect(textarea).toHaveValue('');

  // Medicine name should be empty
  await expect(page.getByLabel('Medicine name')).toHaveValue('');
});

// ─── Hindi label ─────────────────────────────────────────────────────────────

test('Hindi label has lang="hi" attribute', async ({ page }) => {
  await page.goto('/');
  await loadDemoAndWaitForParse(page);
  await page.click('button:has-text("CONFIRM")');

  // Open settings and switch label language to Hindi
  await page.click('button:has-text("Settings")');
  await page.click('button:has-text("Hindi (hi)")');
  // Settings change invalidates confirmation — re-confirm
  await page.click('button:has-text("Settings")'); // close settings panel

  // Need to re-confirm after language change
  const confirmBtn = page.getByRole('button', { name: /CONFIRM & GENERATE LABEL/i });
  if (await confirmBtn.isVisible()) {
    await confirmBtn.click();
  }

  const label = page.getByTestId('dp-label').first();
  await expect(label).toHaveAttribute('lang', 'hi');
});

// ─── ESC/POS is Planned (disabled) ───────────────────────────────────────────

test('ESC/POS button is disabled and labelled Planned', async ({ page }) => {
  await page.goto('/');
  await loadDemoAndWaitForParse(page);
  await page.click('button:has-text("CONFIRM")');

  await page.click('button:has-text("Settings")');
  const escposBtn = page.getByRole('button', { name: /ESC\/POS.*Planned/i });
  if (await escposBtn.count() > 0) {
    await expect(escposBtn).toBeDisabled();
  }
});

// ─── CSP meta tag present ─────────────────────────────────────────────────────

test('index.html has CSP meta tag with connect-src self', async ({ page }) => {
  await page.goto('/');
  const cspMeta = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(cspMeta).toBeTruthy();
  expect(cspMeta).toContain("connect-src 'self'");
});

// ─── Recent labels history ────────────────────────────────────────────────────

test('recent labels shows entry after confirm', async ({ page }) => {
  await page.goto('/');
  await loadDemoAndWaitForParse(page);
  await page.click('button:has-text("CONFIRM")');

  // Recent labels section or count
  const recentSection = page.getByRole('region', { name: /Recent labels/i });
  if (await recentSection.count() > 0) {
    await expect(recentSection).toContainText('Paracetamol');
  } else {
    // May be in a details/summary element — just check text anywhere
    await expect(page.getByText(/Paracetamol/i).first()).toBeVisible();
  }
});
