import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The DRAM refresh lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('DRAM refresh lab: overhead, burst and distributed refresh, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('refresh');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 424');
  await page.getByTestId('lab-dram').click();
  await expect(page).toHaveURL(/\/lab\/dram$/);

  await expect(page.getByTestId('dr-answer')).toHaveText('Refreshing 2048 rows takes 204.8 µs of every 4 ms, an overhead of 5.12%. Distributed refresh issues one row refresh every 1.953 µs; burst refresh blocks memory for 204.8 µs at once.');
  await expect(page.getByTestId('dr-line-0')).toHaveText('Row refreshes per period = 2048, one per row.');
  await expect(page.getByTestId('dr-line-2')).toHaveText('Overhead = 204.8 µs ÷ 4 ms = 5.12%, so the memory is free 94.88% of the time.');
  await expect(page.getByTestId('dr-rate')).toHaveText('512000 row refreshes every second.');
  await both(page, '/lab/dram 2048 rows', findings);

  await page.getByTestId('dr-example-3').click();
  await expect(page.getByTestId('dr-answer')).toHaveText('Refreshing 4096 rows takes 409.6 µs of every 2 ms, an overhead of 20.48%. Distributed refresh issues one row refresh every 488.3 ns; burst refresh blocks memory for 409.6 µs at once.');
  await expect(page.getByTestId('dr-line-0')).toHaveText('Row refreshes per period = 1024 × 4 chips = 4096.');
  await expect(page.getByTestId('dr-table')).toContainText('4096');
  await both(page, '/lab/dram four chips', findings);

  await page.getByTestId('dr-example-1').click();
  await expect(page.getByTestId('dr-answer')).toContainText('an overhead of 4.48%');

  // Mistakes keep the last answer.
  await page.getByTestId('dr-rows').fill('512K');
  await expect(page.getByTestId('dr-error')).toContainText('longer than the 64 ms period, so the memory could never keep its data.');
  await expect(page.getByTestId('dr-answer')).toContainText('an overhead of 4.48%');
  await page.getByTestId('dr-rows').fill('4K');
  await expect(page.getByTestId('dr-error')).toHaveCount(0);
  await expect(page.getByTestId('dr-answer')).toContainText('an overhead of 2.24%');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dram&seed=7');
  const set = practiceSet(7, 5, ['dram']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('DRAM refresh');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
