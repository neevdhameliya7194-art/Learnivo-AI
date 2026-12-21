import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The N-Queens lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('N-Queens lab: backtracking trace, dead ends, no-solution boards, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('queens backtracking');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 468');
  await page.getByTestId('lab-n-queens').click();
  await expect(page).toHaveURL(/\/lab\/nqueens$/);

  await expect(page.getByTestId('nq-answer')).toHaveText('n = 4: 2 solutions, 1 distinct up to rotation and reflection. Solution 1 (columns 2 4 1 3, row by row) is reached after placing 8 queens and lifting 4.');
  await expect(page.getByTestId('nq-counts')).toHaveText('Squares tried and found attacked: 18. Steps in this trace: 14.');
  await expect(page.getByTestId('lab-note')).toHaveText('Empty 4 × 4 board. Rows are filled from the top; in each row the leftmost safe column is tried first.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Row 1: queen in column 1.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Row 3: columns 1, 2, 3 and 4 are attacked; no safe column left. Backtrack: lift the queen in row 2, column 3.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Solution 1: every row has a queen and none attacks another (columns 2 4 1 3).');
  await expect(page.getByTestId('nq-found')).toHaveText('1: 2 4 1 3');
  await both(page, '/lab/nqueens 4 queens', findings);

  await page.getByTestId('nq-example-1').click();
  await expect(page.getByTestId('nq-answer')).toHaveText('n = 8: 92 solutions, 12 distinct up to rotation and reflection. Solution 1 (columns 1 5 8 6 3 7 2 4, row by row) is reached after placing 113 queens and lifting 105.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/nqueens 8 queens', findings);

  await page.getByTestId('nq-example-3').click();
  await expect(page.getByTestId('nq-answer')).toHaveText('n = 3: no solution. Backtracking places 5 queens, lifts every one again and runs out of columns in row 1.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Row 1: every column has been tried, so the search is over: no solution exists.');
  await expect(page.getByTestId('nq-found')).toHaveText('None: every placement ends in a dead end.');

  // Mistakes keep the last answer.
  await page.getByTestId('nq-k').fill('2');
  await expect(page.getByTestId('nq-error')).toContainText('The 3 × 3 board has no solution at all; use solution number 1 to watch the search fail.');
  await expect(page.getByTestId('nq-answer')).toContainText('n = 3: no solution.');
  await page.getByTestId('nq-n').fill('12');
  await expect(page.getByTestId('nq-error')).toContainText('The board size n must be a whole number from 1 to 10. Showing the last answer that worked.');
  await page.getByTestId('nq-n').fill('6');
  await page.getByTestId('nq-k').fill('1');
  await expect(page.getByTestId('nq-error')).toHaveCount(0);
  await expect(page.getByTestId('nq-answer')).toHaveText('n = 6: 4 solutions, 1 distinct up to rotation and reflection. Solution 1 (columns 2 4 6 1 3 5, row by row) is reached after placing 31 queens and lifting 25.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=nqueens&seed=7');
  const set = practiceSet(7, 5, ['nqueens']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('N-Queens backtracking');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
