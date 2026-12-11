import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The timestamp-ordering lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Timestamp ordering lab: rollbacks, Thomas write rule, chosen order, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('thomas');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 147');
  await page.getByTestId('lab-timestamp').click();
  await expect(page).toHaveURL(/\/lab\/tso$/);

  await expect(page.getByTestId('ts-answer')).toHaveText('T1 is rolled back at step 3 (W1(A)). 3 of 4 reads and writes run; T2 finishes.');
  await expect(page.getByTestId('ts-stamps')).toHaveText('TS(T1) = 1, TS(T2) = 2');
  await expect(page.getByTestId('lab-note')).toHaveText('R1(A): TS(T1) = 1 ≥ W-TS(A) = 0, so the read runs; R-TS(A) becomes 1 (max(0, 1)).');
  for (let i = 0; i < 2; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('W1(A): TS(T1) = 1 < R-TS(A) = 2. A younger transaction has already read A, so T1 is rolled back.');
  await both(page, '/lab/tso basic', findings);

  await page.getByTestId('ts-example-1').click();
  await expect(page.getByTestId('ts-answer')).toHaveText('Every operation is allowed or safely ignored: the schedule is view equivalent to the serial order T1 → T2. 1 obsolete write was ignored.');
  await expect(page.getByTestId('ts-rows')).toContainText('ignored');
  await page.getByTestId('ts-mode-basic').click();
  await expect(page.getByTestId('ts-answer')).toHaveText('T1 is rolled back at step 4 (W1(A)). 2 of 3 reads and writes run; T2 finishes.');
  await page.getByTestId('ts-example-3').click();
  await expect(page.getByTestId('ts-answer')).toHaveText('T2 is rolled back at step 4 (W2(A)); T1 is rolled back at step 6 (W1(B)). 4 of 6 reads and writes run; T3 finishes.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/tso three', findings);

  // A chosen timestamp order makes T2 the older transaction.
  await page.getByTestId('ts-example-0').click();
  await page.getByTestId('ts-order').fill('T2 T1');
  await expect(page.getByTestId('ts-answer')).toHaveText('T2 is rolled back at step 4 (W2(A)). 3 of 4 reads and writes run; T1 finishes.');

  // Mistakes keep the last answer.
  await page.getByTestId('ts-order').fill('T2 T3');
  await expect(page.getByTestId('ts-error')).toHaveText('T3 is in the timestamp order but not in the schedule. Showing the last answer that worked.');
  await expect(page.getByTestId('ts-answer')).toHaveText('T2 is rolled back at step 4 (W2(A)). 3 of 4 reads and writes run; T1 finishes.');
  await page.getByTestId('ts-order').fill('');
  await page.getByTestId('ts-text').fill('R1(A) X2');
  await expect(page.getByTestId('ts-error')).toContainText('"X2" is not an operation.');
  await page.getByTestId('ts-text').fill('R1(A) W1(A) R2(A) W2(A)');
  await expect(page.getByTestId('ts-error')).toHaveCount(0);
  await expect(page.getByTestId('ts-answer')).toHaveText('Every operation is allowed: the schedule is conflict equivalent to the serial order T1 → T2.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=tso&seed=7');
  const set = practiceSet(7, 5, ['tso']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Timestamp ordering');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
