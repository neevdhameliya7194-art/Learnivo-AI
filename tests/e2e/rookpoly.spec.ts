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

test('Rook polynomials lab: forbidden squares, tapping the board, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('non-attacking');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 795');
  await page.getByTestId('lab-rook').click();
  await expect(page).toHaveURL(/\/lab\/rookpoly$/);

  await expect(page.getByTestId('rk-answer')).toHaveText('5 of the 24 arrangements avoid every forbidden square.');
  await expect(page.getByTestId('rk-poly')).toHaveText('R(x) = 1 + 6x + 11x² + 6x³ + x⁴');
  await expect(page.getByTestId('rk-sum')).toHaveText('1·4! − 6·3! + 11·2! − 6·1! + 1·0! = 24 − 36 + 22 − 6 + 1 = 5');
  await both(page, '/lab/rookpoly jobs', findings);
  await page.getByTestId('rk-cell-0-0').click();
  await expect(page.getByTestId('rk-answer')).toHaveText('6 of the 24 arrangements avoid every forbidden square.');
  await page.getByTestId('rk-example-1').click();
  await expect(page.getByTestId('rk-answer')).toHaveText('44 of the 120 arrangements avoid every forbidden square.');
  await both(page, '/lab/rookpoly derangements', findings);
  await page.getByTestId('rk-example-3').click();
  await expect(page.getByTestId('rk-answer')).toHaveText('No arrangement avoids every forbidden square: all 24 use at least one.');
  await both(page, '/lab/rookpoly impossible', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rk-board').fill('X..\n..\n...');
  await expect(page.getByTestId('rk-error')).toHaveText('The board must be square: row 2 has 2 squares, not 3. Showing the last answer that worked.');
  await expect(page.getByTestId('rk-answer')).toContainText('all 24 use');
  await page.getByTestId('rk-board').fill('X..\n...\n...');
  await expect(page.getByTestId('rk-error')).toHaveCount(0);
  await expect(page.getByTestId('rk-answer')).toHaveText('4 of the 6 arrangements avoid every forbidden square.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rookpoly&seed=7');
  const set = practiceSet(7, 5, ['rookpoly']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Rook polynomials');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
