import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Dynamic time warping lab: matches, table, window, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('time warping');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 832');
  await page.getByTestId('lab-dtw').click();
  await expect(page).toHaveURL(/\/lab\/dtw$/);

  await expect(page.getByTestId('dw-answer')).toHaveText('DTW distance = 0. Point by point they differ by 8.');
  await expect(page.getByTestId('dw-table')).toContainText('[0]');
  await expect(page.getByTestId('dw-path')).toHaveText('Cells in brackets are the cheapest path. Its differences are 0 + 0 + 0 + 0 + 0 + 0 + 0 + 0 = 0.');
  await both(page, '/lab/dtw shifted', findings);
  await page.getByTestId('dw-example-1').click();
  await expect(page.getByTestId('dw-answer')).toHaveText('DTW distance = 0. The lengths differ, so point by point cannot be used.');
  await page.getByTestId('dw-example-2').click();
  await expect(page.getByTestId('dw-answer')).toHaveText('DTW distance = 8. Point by point they differ by 8.');
  await expect(page.getByTestId('dw-table')).toContainText('·');
  await both(page, '/lab/dtw window', findings);
  await page.getByTestId('dw-window').fill('');
  await expect(page.getByTestId('dw-answer')).toHaveText('DTW distance = 0. Point by point they differ by 8.');
  // Mistakes keep the last answer.
  await page.getByTestId('dw-a').fill('1 x');
  await expect(page.getByTestId('dw-error')).toHaveText('“x” in the first series is not a number from −1000 to 1000. Showing the last answer that worked.');
  await expect(page.getByTestId('dw-answer')).toContainText('DTW distance = 0.');
  await page.getByTestId('dw-a').fill('1 2 4');
  await page.getByTestId('dw-b').fill('1 3 4');
  await expect(page.getByTestId('dw-error')).toHaveCount(0);
  await expect(page.getByTestId('dw-answer')).toHaveText('DTW distance = 1. Point by point they differ by 1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dtw&seed=7');
  const set = practiceSet(7, 5, ['dtw']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Dynamic time warping');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
