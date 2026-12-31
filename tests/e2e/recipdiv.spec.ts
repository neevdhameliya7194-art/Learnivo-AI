import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Newton–Raphson division lab: rounds, first guesses, cycles, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dividing multiplier');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 811');
  await page.getByTestId('lab-dividing').click();
  await expect(page).toHaveURL(/\/lab\/recipdiv$/);

  await expect(page.getByTestId('rcd-answer')).toHaveText('100 ÷ 7 ≈ 14.28571429 after 3 rounds. That is at least 24 correct bits, with 7 multiplications and no division.');
  await expect(page.getByTestId('lab-note')).toHaveText('First guess for 1 ÷ 0.875: 1.176470588. Error ε = 1 − d·x = −0.0294, 5.1 correct bits.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('x = 1.176470588 × (2 − 0.875 × 1.176470588) = 1.141868512. Error 8.7 × 10^−4, 10.2 correct bits.');
  await expect(page.getByTestId('rcd-time')).toContainText('(2 × 3 + 1) multiplications × 4 cycles = 28 cycles.');
  await auditBoth(page, '/lab/recipdiv 100 by 7', findings);

  await page.getByTestId('rcd-example-1').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('64.0 correct bits.');
  await expect(page.getByTestId('rcd-time')).toContainText('53 cycles. Multiplying wins.');
  await page.getByTestId('rcd-seed-constant').click();
  await expect(page.getByTestId('rcd-worst')).toContainText('6 rounds are enough for every divisor');
  await auditBoth(page, '/lab/recipdiv constant', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rcd-divisor').fill('0');
  await expect(page.getByTestId('rcd-error')).toHaveText('Division by zero has no answer. The hardware raises a flag for it. Showing the last answer that worked.');
  await expect(page.getByTestId('rcd-answer')).toContainText('1 ÷ 3');
  await page.getByTestId('rcd-divisor').fill('8');
  await expect(page.getByTestId('rcd-error')).toHaveCount(0);
  await expect(page.getByTestId('rcd-scale')).toHaveText('8 = 0.5 × 2^4: only a shift, so d = 0.5 lies between 0.5 and 1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=recipdiv&seed=7');
  const set = practiceSet(7, 5, ['recipdiv']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Division by Newton–Raphson');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
