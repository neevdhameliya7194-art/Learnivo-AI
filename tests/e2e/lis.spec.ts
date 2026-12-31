import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Longest increasing subsequence lab: piles, links, table, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('patience');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 807');
  await page.getByTestId('lab-patience').click();
  await expect(page).toHaveURL(/\/lab\/lis$/);

  await expect(page.getByTestId('li-answer')).toHaveText('The longest increasing subsequence has 4 numbers, for example 2, 3, 7, 18.');
  await expect(page.getByTestId('lab-note')).toHaveText('10 starts pile 1.');
  for (let i = 0; i < 4; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('3 goes on pile 2, the first one with a top at least as large (5). It remembers 2, the top of pile 1.');
  await both(page, '/lab/lis middle', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Start at the top of the last pile and follow the links back: 18 ← 7 ← 3 ← 2. That is one longest subsequence; there can be others.');
  await expect(page.getByTestId('li-cost')).toContainText('The table compares all 28 pairs.');

  await page.getByTestId('li-example-1').click();
  await expect(page.getByTestId('li-answer')).toContainText('The longest increasing subsequence has 6 numbers');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/lis long', findings);
  await page.getByTestId('li-example-2').click();
  await expect(page.getByTestId('li-answer')).toContainText('The longest increasing subsequence has 4 numbers');
  await page.getByTestId('li-equal').click();
  await expect(page.getByTestId('li-answer')).toHaveText('The longest non-decreasing subsequence has 6 numbers, for example 1, 2, 2, 3, 3, 5.');

  // Mistakes keep the last answer.
  await page.getByTestId('li-xs').fill('1 2.5');
  await expect(page.getByTestId('li-error')).toHaveText('“2.5” is not a whole number from −999 to 999. Showing the last answer that worked.');
  await expect(page.getByTestId('li-answer')).toContainText('has 6 numbers');
  await page.getByTestId('li-xs').fill('1 2');
  await expect(page.getByTestId('li-error')).toHaveCount(0);
  await expect(page.getByTestId('li-answer')).toHaveText('The longest non-decreasing subsequence has 2 numbers, for example 1, 2.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=lis&seed=7');
  const set = practiceSet(7, 5, ['lis']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Longest increasing subsequence');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
