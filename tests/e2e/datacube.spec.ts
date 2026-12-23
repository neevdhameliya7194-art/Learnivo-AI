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

test('Data cube lab: ROLLUP, CUBE, the lattice, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cube');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 574');
  await page.getByTestId('lab-data').click();
  await expect(page).toHaveURL(/\/lab\/datacube$/);

  await expect(page.getByTestId('dc-answer')).toHaveText('GROUP BY ROLLUP(region, year) returns 7 rows from 3 groupings, ending with the grand total 50.');
  await expect(page.getByTestId('dc-sql')).toContainText('SUM(sales)');
  await both(page, '/lab/datacube rollup', findings);
  await page.getByTestId('dc-mode-cube').click();
  await expect(page.getByTestId('dc-answer')).toHaveText('GROUP BY CUBE(region, year) returns 9 rows from 4 groupings, ending with the grand total 50.');
  await expect(page.getByTestId('dc-line').nth(1)).toHaveText('Rows from each grouping: (region, year) 4, (region) 2, (year) 2, () 1. Together 9.');

  await page.getByTestId('dc-example-1').click();
  await expect(page.getByTestId('dc-answer')).toHaveText('GROUP BY CUBE(region, item, year) returns 24 rows from 8 groupings, ending with the grand total 43.');
  await both(page, '/lab/datacube cube of three', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('dc-table').fill('region year sales\nNorth 2025');
  await expect(page.getByTestId('dc-error')).toHaveText('Row 1 needs 3 entries, one for each column. Showing the last answer that worked.');
  await expect(page.getByTestId('dc-answer')).toContainText('24 rows');
  await page.getByTestId('dc-table').fill('region year sales\nNorth 2025 8');
  await expect(page.getByTestId('dc-error')).toHaveCount(0);
  await expect(page.getByTestId('dc-answer')).toContainText('returns 4 rows');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=datacube&seed=7');
  const set = practiceSet(7, 5, ['datacube']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('ROLLUP and CUBE');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
