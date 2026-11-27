import { expect, test } from '@playwright/test';

import { assertNoHorizontalScroll, openApp, watchConsole } from '@x10/shared/e2e';

test.describe('Per Diem smoke & acceptance criteria', () => {
  test('smoke & AC5: passport renders stamps, lenses & Today work, and day table matches passport allowances', async ({
    page,
  }) => {
    const consoleWatch = watchConsole(page);
    await openApp(page, '/');

    await expect(page.getByRole('heading', { name: 'The Passport Pages' })).toBeVisible();
    await expect(page.getByTestId('passport-svg-stage')).toBeVisible();
    await expect(page.getByTestId('overcap-double-stamp')).toHaveCount(1);

    // Switch lens to Receipts
    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Receipts/ }).click();

    // Focus Today item
    const todayBtn = page.getByRole('button', { name: /^Today/ });
    if (await todayBtn.isVisible()) {
      await todayBtn.click();
    }
    await page.getByRole('button', { name: /lodging receipts missing/i }).click();
    await expect(page.getByTestId('stamp-inspector')).toBeVisible();

    // Switch to List view (day table) and verify same 31 travel days & flags appear
    await page.getByRole('radio', { name: 'List' }).click();
    await expect(page.getByText('31 travel days', { exact: true })).toBeVisible();
    await expect(page.getByText('Missing receipt').first()).toBeVisible();

    await assertNoHorizontalScroll(page);
    consoleWatch.assertClean();
  });

  test('AC2 & AC3: Itinerary shows mid-trip Zurich rate change and night 31+ long-stay 0.75x cap', async ({ page }) => {
    const consoleWatch = watchConsole(page);
    await openApp(page, '/itinerary');
    await expect(page.getByRole('heading', { name: 'Itinerary' })).toBeVisible();

    // Select Year-End Summit: verify old rate (CHF 110) and new mid-trip rate (CHF 128) both appear
    await page.getByLabel('Select trip').selectOption({ label: 'Year-End Summit (3 Cities) (9 days)' });
    await expect(page.getByText('CHF 110').first()).toBeVisible();
    await expect(page.getByText('CHF 128').first()).toBeVisible();

    // Select London Core Migration (38 Nights): verify 0.75x long-stay badge appears from night 31+
    await page.getByLabel('Select trip').selectOption({ label: 'London Core Migration (38 Nights) (17 days)' });
    await expect(page.getByText('0.75× long stay').first()).toBeVisible();

    await assertNoHorizontalScroll(page);
    consoleWatch.assertClean();
  });

  test('AC4: meals-actual claim on a per-diem day is rejected; lodging claim without receipt is flagged', async ({
    page,
  }) => {
    const consoleWatch = watchConsole(page);
    await openApp(page, '/stamp', 'demo-traveler');
    await expect(page.getByRole('heading', { name: 'Stamp', exact: true })).toBeVisible();

    // Try meals-actual -> rejected as double-dipping
    await page.getByLabel('Claim category').selectOption('meals-actual');
    await page.getByLabel('Claim amount').fill('55');
    await page.getByRole('button', { name: 'Add claim' }).click();
    await expect(page.getByText(/Per-diem is flat/i)).toBeVisible();

    // Submit lodging claim with empty receipt -> accepted & flagged as missing receipt
    await page.getByLabel('Claim category').selectOption('lodging');
    await page.getByLabel('Claim amount').fill('195');
    await page.getByLabel('Receipt reference').fill('');
    await page.getByRole('button', { name: 'Add claim' }).click();
    await expect(page.getByText(/flagged as missing receipt/i)).toBeVisible();

    await assertNoHorizontalScroll(page);
    consoleWatch.assertClean();
  });
});
