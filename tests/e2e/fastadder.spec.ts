import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The fast adder lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Carry-skip and carry-select lab: worst-case delays, block sizes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('carry-select');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 524');
  await page.getByTestId('lab-carry-skip').click();
  await expect(page).toHaveURL(/\/lab\/fastadder$/);

  await expect(page.getByTestId('fa-answer')).toHaveText('16-bit addition with 4-bit blocks, worst case: ripple carry 33Δ, carry-skip 20Δ and carry-select 15Δ. The fastest block size is 3 for carry-skip (18Δ) and 4 for carry-select (15Δ).');
  await expect(page.getByTestId('fa-sum')).toHaveText('44272 + 21263 = 65535 with carry-out 0. Blocks 1, 2, 3, 4 only propagate (P = 1), so a carry-in would skip them.');
  await expect(page.getByTestId('fa-last')).toHaveText('Last output ready: ripple c16 at 33Δ, carry-skip s15 at 20Δ, carry-select c16 at 15Δ.');
  await expect(page.getByTestId('fa-blocks')).toContainText('15…12');
  await both(page, '/lab/fastadder 16 bits', findings);

  await page.getByTestId('fa-example-1').click();
  await expect(page.getByTestId('fa-answer')).toHaveText('16-bit addition with 3-bit blocks, worst case: ripple carry 33Δ, carry-skip 18Δ and carry-select 17Δ. The fastest block size is 3 for carry-skip (18Δ) and 4 for carry-select (15Δ).');
  await expect(page.getByTestId('fa-sum')).toHaveText('1 + 65535 = 0 with carry-out 1 (the full total is 65536). Blocks 2, 3, 4, 5, 6 only propagate (P = 1), so a carry-in would skip them.');

  await page.getByTestId('fa-example-2').click();
  await expect(page.getByTestId('fa-answer')).toHaveText('8-bit addition with 2-bit blocks, worst case: ripple carry 17Δ, carry-skip 12Δ and carry-select 11Δ. The fastest block size is 2 for carry-skip (12Δ) and 2 for carry-select (11Δ).');
  await expect(page.getByTestId('fa-sum')).toHaveText('200 + 100 = 44 with carry-out 1 (the full total is 300). Block 2 only propagates (P = 1), so a carry-in would skip it.');

  // Mistakes keep the last answer.
  await page.getByTestId('fa-a').fill('256');
  await expect(page.getByTestId('fa-error')).toHaveText('A must be a whole number from 0 to 255 (decimal, or binary starting 0b). Showing the last answer that worked.');
  await expect(page.getByTestId('fa-answer')).toContainText('8-bit addition with 2-bit blocks');
  await page.getByTestId('fa-a').fill('200');
  await page.getByTestId('fa-k').fill('9');
  await expect(page.getByTestId('fa-error')).toHaveText('The block size must be a whole number from 1 to 8. Showing the last answer that worked.');
  await page.getByTestId('fa-k').fill('4');
  await expect(page.getByTestId('fa-error')).toHaveCount(0);
  await expect(page.getByTestId('fa-answer')).toHaveText('8-bit addition with 4-bit blocks, worst case: ripple carry 17Δ, carry-skip 16Δ and carry-select 11Δ. The fastest block size is 2 for carry-skip (12Δ) and 2 for carry-select (11Δ).');

  await page.getByTestId('fa-example-3').click();
  await expect(page.getByTestId('fa-answer')).toHaveText('32-bit addition with 4-bit blocks, worst case: ripple carry 65Δ, carry-skip 28Δ and carry-select 23Δ. The fastest block size is 3 for carry-skip (28Δ) and 4 for carry-select (23Δ).');
  await both(page, '/lab/fastadder 32 bits', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fastadd&seed=7');
  const set = practiceSet(7, 5, ['fastadd']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Carry-skip and carry-select adders');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
