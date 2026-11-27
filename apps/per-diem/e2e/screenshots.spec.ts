/**
 * Captures the 6 high-signal redesign screenshots into docs/redesign/.
 * Run: SCREENSHOTS=1 npx playwright test e2e/screenshots.spec.ts
 */
import { test } from '@playwright/test';

import { openApp } from '@x10/shared/e2e';

const skip = !process.env.SCREENSHOTS;

async function dismissDemoBanner(page: import('@playwright/test').Page) {
  await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
}

test.describe('desktop screenshots', () => {
  test.use({ colorScheme: 'light' });

  test('desktop-light-stage', async ({ page }, info) => {
    test.skip(skip || info.project.name !== 'desktop', 'desktop only');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, '/', 'demo-approver');
    await dismissDemoBanner(page);
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'docs/redesign/desktop-light-stage.png' });
  });

  test('desktop-lens', async ({ page }, info) => {
    test.skip(skip || info.project.name !== 'desktop', 'desktop only');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, '/', 'demo-approver');
    await dismissDemoBanner(page);
    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Over\/under/ }).click();
    await page.getByRole('button', { name: /over lodging cap/i }).click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'docs/redesign/desktop-lens.png' });
  });

  test('desktop-tool', async ({ page }, info) => {
    test.skip(skip || info.project.name !== 'desktop', 'desktop only');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, '/itinerary', 'demo-approver');
    await dismissDemoBanner(page);
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'docs/redesign/desktop-tool.png' });
  });
});

test.describe('desktop dark screenshot', () => {
  test.use({ colorScheme: 'dark' });

  test('desktop-dark-stage', async ({ page }, info) => {
    test.skip(skip || info.project.name !== 'desktop', 'desktop only');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, '/', 'demo-approver');
    await dismissDemoBanner(page);
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'docs/redesign/desktop-dark-stage.png' });
  });
});

test.describe('phone light screenshot', () => {
  test.use({ colorScheme: 'light' });

  test('phone-light-stage', async ({ page }, info) => {
    test.skip(skip || info.project.name !== 'phone', 'phone only');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, '/', 'demo-approver');
    await dismissDemoBanner(page);
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'docs/redesign/phone-light-stage.png' });
  });
});

test.describe('phone dark screenshot', () => {
  test.use({ colorScheme: 'dark' });

  test('phone-dark-stage', async ({ page }, info) => {
    test.skip(skip || info.project.name !== 'phone', 'phone only');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, '/', 'demo-approver');
    await dismissDemoBanner(page);
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'docs/redesign/phone-dark-stage.png' });
  });
});
