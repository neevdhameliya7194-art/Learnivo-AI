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

test('Laplace equation on a plate lab: sweeps, heat map, best factor, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('over-relaxation');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 554');
  await page.getByTestId('lab-laplace').click();
  await expect(page).toHaveURL(/\/lab\/plate$/);

  await expect(page.getByTestId('pl-answer')).toHaveText('The plate settles after 19 sweeps. The centre is at 25 and the inner points run from 7.143 to 52.68.');
  await expect(page.getByTestId('pl-line').nth(1)).toHaveText('Check the top left point: (100 + 18.75 + 0 + 52.68) ÷ 4 = 42.86, and the grid holds 42.86.');
  await both(page, '/lab/plate guess', findings);
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Sweep 1. Top left point: (100 + 0 + 0 + 0) ÷ 4 = 25. The largest change anywhere was 32.81.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('That is below 0.0001, so stop.');
  await both(page, '/lab/plate settled', findings);
  await page.screenshot({ path: 'test-results/shot-plate.png', fullPage: true });

  // The best factor saves most of the sweeps on a finer grid.
  await page.getByTestId('pl-example-2').click();
  await expect(page.getByTestId('pl-answer')).toContainText('settles after 77 sweeps. The centre is at 60');
  await page.getByTestId('pl-example-3').click();
  await expect(page.getByTestId('pl-answer')).toContainText('settles after 23 sweeps. The centre is at 60');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/plate fine', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pl-w').fill('2');
  await expect(page.getByTestId('pl-error')).toHaveText('The relaxation factor must be 0.1 to 1.95. Use 1 for plain Gauss–Seidel. At 2 and above it never settles. Showing the last answer that worked.');
  await expect(page.getByTestId('pl-answer')).toContainText('23 sweeps');
  await page.getByTestId('pl-w').fill('1');
  await expect(page.getByTestId('pl-error')).toHaveCount(0);
  await page.getByTestId('pl-n').fill('5');
  await page.getByTestId('pl-right').fill('100');
  await expect(page.getByTestId('pl-line').nth(0)).toContainText('4 × 4 = 16 unknown points');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=plate&seed=7');
  const set = practiceSet(7, 5, ['plate']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Laplace equation on a plate');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
