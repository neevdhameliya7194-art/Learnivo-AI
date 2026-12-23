import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The sparse table lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Sparse table lab: levels, overlapping blocks, GCD, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('idempotent');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 663');
  await page.getByTestId('lab-sparse').click();
  await expect(page).toHaveURL(/\/lab\/sparsetab$/);

  await expect(page.getByTestId('st-answer')).toHaveText('Minimum of positions 1 to 5 = 2: k = 2 (2^2 = 4); combine st[2][1] = 2 (positions 1–4) and st[2][2] = 3 (positions 2–5). The table has 4 levels and 21 cells.');
  await expect(page.getByTestId('st-cost')).toHaveText('Building: 13 combine steps for 8 numbers (about n·log₂ n = 24). Scanning positions 1 to 5 directly would take 4 steps; the table always takes 1. Positions 2 to 4 are counted twice, which is harmless because min(x, x) = x.');
  await expect(page.getByTestId('st-levels')).toContainText('2 2 3 1 1');
  await both(page, '/lab/sparsetab min', findings);

  await page.getByTestId('st-example-1').click();
  await expect(page.getByTestId('st-answer')).toHaveText('Maximum of positions 0 to 7 = 7: the length 8 is a power of two, so one block st[3][0] = 7 answers it. The table has 4 levels and 21 cells.');
  await page.getByTestId('st-example-2').click();
  await expect(page.getByTestId('st-answer')).toHaveText('GCD of positions 2 to 6 = 3: k = 2 (2^2 = 4); combine st[2][2] = 3 (positions 2–5) and st[2][3] = 9 (positions 3–6). The table has 4 levels and 21 cells.');
  await page.getByTestId('st-example-3').click();
  await expect(page.getByTestId('st-answer')).toHaveText('Minimum of positions 3 to 13 = 1: k = 3 (2^3 = 8); combine st[3][3] = 2 (positions 3–10) and st[3][6] = 1 (positions 6–13). The table has 5 levels and 54 cells.');
  await both(page, '/lab/sparsetab 16', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('st-r').fill('16');
  await expect(page.getByTestId('st-error')).toHaveText('The right end r is a position from 0 to 15. Showing the last answer that worked.');
  await expect(page.getByTestId('st-answer')).toContainText('Minimum of positions 3 to 13 = 1');
  await page.getByTestId('st-r').fill('5');
  await page.getByTestId('st-op-max').click();
  await expect(page.getByTestId('st-error')).toHaveCount(0);
  await expect(page.getByTestId('st-answer')).toHaveText('Maximum of positions 3 to 5 = 15: k = 1 (2^1 = 2); combine st[1][3] = 8 (positions 3–4) and st[1][4] = 15 (positions 4–5). The table has 5 levels and 54 cells.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=sparsetab&seed=7');
  const set = practiceSet(7, 5, ['sparsetab']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Sparse table (range minimum)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
