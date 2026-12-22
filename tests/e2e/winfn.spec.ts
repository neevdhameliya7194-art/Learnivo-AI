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

test('SQL window functions lab: ranks, frames, top N, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dense_rank');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 519');
  await page.getByTestId('lab-sql').click();
  await expect(page).toHaveURL(/\/lab\/winfn$/);

  await expect(page.getByTestId('wf-answer')).toHaveText('For the top 2 of each department, ROW_NUMBER keeps 4 rows, RANK keeps 5 and DENSE_RANK keeps 6.');
  await expect(page.getByTestId('wf-kept-rank')).toHaveText('RANK: Asha, Chitra, Gita, Esha, Farhan');
  await expect(page.getByTestId('wf-sql')).toContainText('WINDOW w AS (PARTITION BY dept ORDER BY marks DESC);');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('Chitra ties with Asha, so ROW_NUMBER = 2 is an arbitrary choice. The running total adds 2 rows: 182.');
  await both(page, '/lab/winfn departments', findings);

  // A ROWS frame grows one row at a time, even through ties.
  await page.getByTestId('wf-rowsframe').click();
  await expect(page.getByTestId('lab-note')).toContainText('Asha: 0 rows come before with a higher value, so RANK = 1.');
  await expect(page.getByTestId('lab-note')).toContainText('The running total adds 1 row: 91.');
  await page.getByTestId('wf-example-1').click();
  await expect(page.getByTestId('wf-answer')).toHaveText('For the top 3, ROW_NUMBER keeps 3 rows, RANK keeps 3 and DENSE_RANK keeps 5.');
  await both(page, '/lab/winfn whole class', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('wf-top').fill('0');
  await expect(page.getByTestId('wf-error')).toHaveText('N must be a whole number from 1 to 12. Showing the last answer that worked.');
  await expect(page.getByTestId('wf-answer')).toContainText('For the top 3,');
  await page.getByTestId('wf-top').fill('1');
  await expect(page.getByTestId('wf-error')).toHaveCount(0);
  await expect(page.getByTestId('wf-kept-rank')).toHaveText('RANK: Gita');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=winfn&seed=7');
  const set = practiceSet(7, 5, ['winfn']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('SQL window functions');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
