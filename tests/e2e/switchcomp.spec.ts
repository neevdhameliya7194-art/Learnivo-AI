import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Switch translation lab: chain, search, jump table, groups, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('compiling switch');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 801');
  await page.getByTestId('lab-compiling').click();
  await expect(page).toHaveURL(/\/lab\/switchcomp$/);

  await expect(page.getByTestId('swc-answer')).toHaveText('Case 6 takes 6 tests in a chain, 2 tests in a binary search and always 1 with a jump table. The table has 7 slots for 7 cases.');
  await expect(page.getByTestId('lab-note')).toHaveText('6 is more than 4. Go on with the larger cases.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('6 = 6: found after 2 tests.');
  await expect(page.getByTestId('swc-slot')).toHaveText('Slot = 6 − 1 = 5. The table sends it straight to case 6.');
  await auditBoth(page, '/lab/switchcomp days', findings);

  await page.getByTestId('swc-example-1').click();
  await expect(page.getByTestId('swc-fill')).toHaveText('9 of 195 slots are filled: 4.62%. The limit is 40%, so one table for everything is refused.');
  await expect(page.getByTestId('swc-groups')).toHaveText('Fewest groups: 2. 2 are tables with 10 slots together. A short binary search picks the group.');
  await auditBoth(page, '/lab/switchcomp clusters', findings);
  await page.getByTestId('swc-example-3').click();
  await expect(page.getByTestId('swc-slot')).toHaveText('Slot = 5 − 1 = 4. That slot is a gap, so it leads to the default.');

  // Mistakes keep the last answer.
  await page.getByTestId('swc-cases').fill('1 2 1');
  await expect(page.getByTestId('swc-error')).toHaveText('Case 1 is there twice. A compiler refuses that too. Showing the last answer that worked.');
  await expect(page.getByTestId('swc-answer')).toContainText('10 slots for 6 cases');
  await page.getByTestId('swc-cases').fill('1 2 3 4');
  await expect(page.getByTestId('swc-error')).toHaveCount(0);
  await expect(page.getByTestId('swc-slot')).toHaveText('5 lies outside 1 to 4, so the range test sends it to the default at once.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=switchcomp&seed=7');
  const set = practiceSet(7, 5, ['switchcomp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Translating a switch');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
