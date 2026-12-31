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

test('Skyline lab: scan, dominated rows, directions, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('pareto');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 789');
  await page.getByTestId('lab-skyline').click();
  await expect(page).toHaveURL(/\/lab\/skyline$/);

  await expect(page.getByTestId('sk-answer')).toHaveText('Skyline: A, B, D, F. 4 of 7 rows are not beaten by any other, found with 12 comparisons.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. The window is empty, so A joins without a comparison.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('3. C is dropped: B is at least as good in both columns and better in one (2 comparisons).');
  await expect(page.getByTestId('sk-window')).toHaveText('Window: A, B.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('sk-window')).toHaveText('Window: A, B, D, F.');
  await both(page, '/lab/skyline hotels', findings);
  await page.getByTestId('sk-example-1').click();
  await expect(page.getByTestId('sk-answer')).toContainText('Skyline: P, Q, T.');
  await expect(page.getByTestId('sk-sql')).toContainText('p.b >= q.b');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/skyline phones', findings);
  await page.getByTestId('sk-example-2').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. B beats A, which leaves the window, and B joins (1 comparison).');
  await both(page, '/lab/skyline last', findings);
  await page.getByTestId('sk-x-high').click();
  await expect(page.getByTestId('sk-answer')).toContainText('Skyline: A, B, C, D.');
  // Mistakes keep the last answer.
  await page.getByTestId('sk-rows').fill('A 1 2\nA 3 4');
  await expect(page.getByTestId('sk-error')).toHaveText('The name A is used twice. Showing the last answer that worked.');
  await expect(page.getByTestId('sk-answer')).toContainText('Skyline: A, B, C, D.');
  await page.getByTestId('sk-rows').fill('A 1 2\nB 3 1');
  await expect(page.getByTestId('sk-error')).toHaveCount(0);
  await expect(page.getByTestId('sk-answer')).toContainText('Skyline: B. 1 of 2 rows is not beaten');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=skyline&seed=7');
  const set = practiceSet(7, 5, ['skyline']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Skyline queries');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
