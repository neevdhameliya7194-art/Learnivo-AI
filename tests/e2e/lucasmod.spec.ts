import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Lucas’ theorem lab: digits, zero, triangle, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('kummer');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 801');
  await page.getByTestId('lab-pascal’s').click();
  await expect(page).toHaveURL(/\/lab\/lucasmod$/);

  await expect(page.getByTestId('luc-answer')).toHaveText('C(100, 30) mod 7 = 0, because the digit 4 of k is larger than the digit 0 of n above it.');
  await expect(page.getByTestId('luc-product')).toHaveText('C(2, 0) × C(0, 4) × C(2, 2) ≡ 1 × 0 × 1 ≡ 0 (mod 7)');
  await expect(page.getByTestId('luc-row')).toHaveText('Row 100 has 101 numbers, and 9 of them are not divisible by 7: add 1 to every digit of n and multiply.');
  await auditBoth(page, '/lab/lucasmod mod 7', findings);

  await page.getByTestId('luc-example-1').click();
  await expect(page.getByTestId('luc-answer')).toHaveText('C(21, 5) mod 2 = 1.');
  await expect(page.getByTestId('luc-power')).toHaveText('Adding k and n − k in base 2 gives no carry, so 2 does not divide C(21, 5) (Kummer’s theorem).');
  await auditBoth(page, '/lab/lucasmod mod 2', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('luc-p').fill('91');
  await expect(page.getByTestId('luc-error')).toHaveText('91 = 7 × 13 is not a prime, and the theorem needs one. Showing the last answer that worked.');
  await expect(page.getByTestId('luc-answer')).toHaveText('C(21, 5) mod 2 = 1.');
  await page.getByTestId('luc-p').fill('5');
  await expect(page.getByTestId('luc-error')).toHaveCount(0);
  await expect(page.getByTestId('luc-answer')).toHaveText('C(21, 5) mod 5 = 4.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=lucasmod&seed=7');
  const set = practiceSet(7, 5, ['lucasmod']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Binomials modulo a prime');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
