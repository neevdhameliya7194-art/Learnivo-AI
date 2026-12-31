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

test('Loops and cache lab: orders, blocks, cache size, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('small tiles');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 798');
  await page.getByTestId('lab-cache-friendly').click();
  await expect(page).toHaveURL(/\/lab\/loopcache$/);

  await expect(page.getByTestId('lc-answer')).toHaveText('Sum by columns: 256 misses in 256 accesses (100 %). Sum by rows: 64.');
  await expect(page.getByTestId('lc-code')).toContainText('s += A[i][j]');
  await expect(page.getByTestId('lc-table')).toContainText('5376');
  await both(page, '/lab/loopcache columns', findings);

  await page.getByTestId('lc-run-blocked').click();
  await expect(page.getByTestId('lc-answer')).toHaveText('Multiply in blocks: 576 misses in 9216 accesses (6.3 %). Multiply, order ijk: 5376. Multiply, order ikj: 2304.');
  await page.getByTestId('lc-run-ijk').click();
  await expect(page.getByTestId('lc-answer')).toContainText('5376 misses in 8448 accesses (63.6 %)');
  await both(page, '/lab/loopcache multiply', findings);
  await page.getByTestId('lc-run-columns').click();
  await page.getByTestId('lc-example-1').click();
  await expect(page.getByTestId('lc-answer')).toHaveText('Sum by columns: 64 misses in 256 accesses (25 %). Sum by rows: 64.');

  // Mistakes keep the last answer.
  await page.getByTestId('lc-lines').fill('12');
  await expect(page.getByTestId('lc-error')).toHaveText('The number of lines must be a power of 2, at most 256. Showing the last answer that worked.');
  await expect(page.getByTestId('lc-answer')).toContainText('64 misses');
  await page.getByTestId('lc-lines').fill('16');
  await expect(page.getByTestId('lc-error')).toHaveCount(0);
  await page.getByTestId('lc-ways').fill('1');
  await expect(page.getByTestId('lc-answer')).toContainText('Sum by columns: 256 misses');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=loopcache&seed=7');
  const set = practiceSet(7, 5, ['loopcache']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Loops and cache misses');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
