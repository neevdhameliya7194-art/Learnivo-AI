import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Materialised view lab: inserts, deleted largest, cost, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('materialised');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 818');
  await page.getByTestId('lab-materialised').click();
  await expect(page).toHaveURL(/\/lab\/matview$/);

  await expect(page.getByTestId('mtv-answer')).toHaveText('Incremental upkeep reads 4 rows of the table for 3 changes. A full refresh after each change reads 13.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Delete North 40: it was the largest. The view does not know the next one, so all 4 rows of the table are read.');
  await auditBoth(page, '/lab/matview largest', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Delete South 20: the count falls to 0, so the row of South leaves the view. The table is not read.');

  await page.getByTestId('mtv-example-0').click();
  await expect(page.getByTestId('mtv-answer')).toHaveText('Incremental upkeep reads 0 rows of the table for 3 changes. A full refresh after each change reads 18.');
  await expect(page.getByTestId('mtv-once')).toContainText('reads only 7 rows');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Insert North 25: count + 1, sum + 25; smallest and largest stay. The table is not read.');
  await auditBoth(page, '/lab/matview inserts', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mtv-changes').fill('-North 99');
  await expect(page.getByTestId('mtv-error')).toHaveText('There is no row North 99 left to delete. Showing the last answer that worked.');
  await expect(page.getByTestId('mtv-answer')).toContainText('reads 18.');
  await page.getByTestId('mtv-changes').fill('-North 10');
  await expect(page.getByTestId('mtv-error')).toHaveCount(0);
  await expect(page.getByTestId('mtv-answer')).toHaveText('Incremental upkeep reads 3 rows of the table for 1 change. A full refresh after each change reads 3.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=matview&seed=7');
  const set = practiceSet(7, 5, ['matview']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Materialised views');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
