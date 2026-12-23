import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The floating-point multiplication lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Floating-point multiplication lab: exponents, normalising, rounding, overflow, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('48-bit');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 664');
  await page.getByTestId('lab-multiplying').click();
  await expect(page).toHaveURL(/\/lab\/fpmul$/);

  await expect(page.getByTestId('fm-answer')).toHaveText('1.5 × 2.75 = 4.125 exactly. Stored as 0x40840000.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. The product is positive.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('fm-step-value')).toHaveText('Exponent: 127 + 128 − 127 = 128');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('fm-step-value')).toHaveText('Product: 10.0001000000000000000000000000000000000000000000');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('5. Shift right once to get 1.xxx and add 1 to the exponent: 128 + 1 = 129.');
  await expect(page.getByTestId('fm-table')).toContainText('0 10000001 00001000000000000000000');
  await both(page, '/lab/fpmul exact', findings);

  await page.getByTestId('fm-example-1').click();
  await expect(page.getByTestId('fm-answer')).toHaveText('0.100000001 × 3 = 0.300000012, rounded up: the exact product needs more than 24 significant bits. Stored as 0x3E99999A. A 0.1 cannot be stored exactly; the nearest float is 0.100000001.');
  await expect(page.getByTestId('fm-grs')).toHaveText('Guard 1, round 1, sticky 0: rounded up.');
  await both(page, '/lab/fpmul rounded', findings);
  await page.getByTestId('fm-example-2').click();
  await expect(page.getByTestId('fm-answer')).toHaveText('−6.5 × 0.375 = −2.4375 exactly. Stored as 0xC01C0000.');
  await page.getByTestId('fm-example-3').click();
  await expect(page.getByTestId('fm-answer')).toContainText('= ∞: the product is too large for single precision, so it overflows to infinity.');

  // Mistakes keep the last answer.
  await page.getByTestId('fm-b').fill('two');
  await expect(page.getByTestId('fm-error')).toHaveText('"two" is not a number. Use digits, a point and an optional exponent such as 1.5e3. Showing the last answer that worked.');
  await expect(page.getByTestId('fm-answer')).toContainText('overflows to infinity');
  await page.getByTestId('fm-a').fill('2');
  await page.getByTestId('fm-b').fill('2.5');
  await expect(page.getByTestId('fm-error')).toHaveCount(0);
  await expect(page.getByTestId('fm-answer')).toHaveText('2 × 2.5 = 5 exactly. Stored as 0x40A00000.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fpmul&seed=7');
  const set = practiceSet(7, 5, ['fpmul']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Floating-point multiplication');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
