import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The division lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('division lab: restoring and non-restoring, a final correction, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('non-restoring');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 143');
  await page.getByTestId('lab-division').click();
  await expect(page).toHaveURL(/\/lab\/division$/);

  await expect(page.getByTestId('div-answer')).toHaveText('13 ÷ 4 = 3 remainder 1');
  await expect(page.getByTestId('div-result')).toHaveText('Quotient in Q = 0011 = 3; remainder in A = 00001 = 1');
  await expect(page.getByTestId('div-setup')).toHaveText('M = 00100 (A and M have 5 bits: one extra for the sign). 4 cycles, one for each bit of Q. A was restored 2 times.');
  await expect(page.getByTestId('div-check')).toHaveText('Check: 3 × 4 + 1 = 13');
  await expect(page.getByTestId('div-step')).toHaveCount(13);
  await expect(page.getByTestId('div-step').nth(3)).toContainText('Cycle 1. A is negative: Q₀ = 0, restore A = A + M');
  await expect(page.getByTestId('div-step').nth(3)).toContainText('00001 1010');
  await both(page, '/lab/division restoring', findings);

  await page.getByTestId('div-method-nonrestoring').click();
  await expect(page.getByTestId('div-answer')).toHaveText('13 ÷ 4 = 3 remainder 1');
  await expect(page.getByTestId('div-setup')).toContainText('No correction was needed at the end.');
  await expect(page.getByTestId('div-step').nth(5)).toContainText('Cycle 2. A was negative, so A = A + M');
  await page.getByTestId('div-example-3').click();
  await expect(page.getByTestId('div-answer')).toHaveText('14 ÷ 15 = 0 remainder 14');
  await expect(page.getByTestId('div-setup')).toContainText('A needed one correction at the end.');
  await expect(page.getByTestId('div-step').last()).toContainText('A is negative at the end: correct it with A = A + M');
  await both(page, '/lab/division non-restoring', findings);
  await page.getByTestId('div-example-1').click();
  await expect(page.getByTestId('div-answer')).toHaveText('7 ÷ 3 = 2 remainder 1');

  // Mistakes keep the last answer.
  await page.getByTestId('div-divisor').fill('0');
  await expect(page.getByTestId('div-error')).toContainText('The divisor cannot be 0.');
  await expect(page.getByTestId('div-answer')).toHaveText('7 ÷ 3 = 2 remainder 1');
  await page.getByTestId('div-divisor').fill('3');
  await page.getByTestId('div-bits').fill('2');
  await expect(page.getByTestId('div-error')).toContainText('These numbers need at least 3 bits.');
  await page.getByTestId('div-bits').fill('');
  await expect(page.getByTestId('div-error')).toHaveCount(0);
  await expect(page.getByTestId('div-result')).toHaveText('Quotient in Q = 010 = 2; remainder in A = 0001 = 1');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=division&seed=7');
  const set = practiceSet(7, 5, ['division']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Restoring and non-restoring division');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
