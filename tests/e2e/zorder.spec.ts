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

test('Z-order index lab: keys, runs, pages against row order, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('morton');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 810');
  await page.getByTestId('lab-z-order').click();
  await expect(page).toHaveURL(/\/lab\/zorder$/);

  await expect(page.getByTestId('zo-answer')).toHaveText('Cell (5, 3) has key 27. The window’s 16 cells form 1 run of keys between 16 and 31.');
  await expect(page.getByTestId('zo-key')).toHaveText('x = 5 is 101 and y = 3 is 011 in binary. Taking one bit in turn, y first, gives 011011 = 27.');
  await expect(page.getByTestId('zo-scan')).toHaveText('One simple scan from the smallest key 16 to the largest 31 reads 16 cells, all of them inside the window.');
  await both(page, '/lab/zorder lined-up square', findings);
  await page.getByTestId('zo-example-1').click();
  await expect(page.getByTestId('zo-runs')).toHaveText('Exact runs: 12–15, 24–27, 36–39, 48–51.');
  await expect(page.getByTestId('zo-scan')).toContainText('reads 40 cells, 24 of them outside the window.');
  await page.getByTestId('zo-example-2').click();
  await expect(page.getByTestId('zo-pages')).toHaveText('With 4 cells on a disk page, Z-order touches 4 pages and row order (one row after another) 2 pages. Row order reads fewer pages here.');
  await both(page, '/lab/zorder long row', findings);
  await page.getByTestId('zo-example-3').click();
  await expect(page.getByTestId('zo-answer')).toHaveText('Cell (10, 6) has key 108. The window’s 16 cells form 1 run of keys between 96 and 111.');
  await both(page, '/lab/zorder 16 by 16', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('zo-bits-3').click();
  await expect(page.getByTestId('zo-error')).toHaveText('The cell is two whole numbers, x then y, from 0 to 7. Showing the last answer that worked.');
  await expect(page.getByTestId('zo-answer')).toContainText('key 108');
  await page.getByTestId('zo-cell').fill('1 1');
  await page.getByTestId('zo-xs').fill('0 1');
  await expect(page.getByTestId('zo-error')).toHaveCount(0);
  await expect(page.getByTestId('zo-answer')).toContainText('Cell (1, 1) has key 3.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=zorder&seed=7');
  const set = practiceSet(7, 5, ['zorder']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Z-order index');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
