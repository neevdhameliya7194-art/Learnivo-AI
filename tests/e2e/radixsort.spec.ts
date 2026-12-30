import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The radix sort lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Radix sort lab: passes, buckets, counting sort, other bases, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('radix counting');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 742');
  await page.getByTestId('lab-radix').click();
  await expect(page).toHaveURL(/\/lab\/radixsort$/);

  await expect(page.getByTestId('rx-answer')).toHaveText('Sorted in 3 passes: 2 24 45 66 75 90 170 802. The largest key, 802, has 3 digits in base 10; work = 3 × (8 + 10) = 54 steps.');
  await expect(page.getByTestId('rx-before')).toHaveText('Before pass 1: 170 45 75 90 802 24 2 66');
  await expect(page.getByTestId('rx-after')).toHaveText('After pass 1: 170 90 802 2 24 45 75 66');
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 1 sorts by the units digit. Buckets 0: 170 90 | 2: 802 2 | 4: 24 | 5: 45 75 | 6: 66. Read the buckets from 0 upwards: 170 90 802 2 24 45 75 66.');
  await expect(page.getByTestId('rx-moved')).toContainText('6 of 8 keys changed position in this pass.');
  await expect(page.getByTestId('rx-table')).toContainText('45 75');
  await both(page, '/lab/radixsort pass 1', findings);
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('rx-after')).toHaveText('After pass 2: 802 2 24 45 66 170 75 90');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 3 sorts by the hundreds digit. Buckets 0: 2 24 45 66 75 90 | 1: 170 | 8: 802. Read the buckets from 0 upwards: 2 24 45 66 75 90 170 802.');
  await expect(page.getByTestId('rx-after')).toHaveText('After pass 3: 2 24 45 66 75 90 170 802');

  await page.getByTestId('rx-example-2').click();
  await expect(page.getByTestId('rx-answer')).toHaveText('Sorted in 3 passes: 0 1 2 3 4 5 6 7. The largest key, 7, has 3 digits in base 2; work = 3 × (8 + 2) = 30 steps.');
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 1 sorts by the last digit (base 2). Buckets 0: 0 6 4 2 | 1: 5 3 7 1. Read the buckets from 0 upwards: 0 6 4 2 5 3 7 1.');
  await both(page, '/lab/radixsort base 2', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rx-keys').fill('9 -3');
  await expect(page.getByTestId('rx-error')).toContainText('"-3" is not a whole number of 0 or more.');
  await expect(page.getByTestId('rx-error')).toContainText('Showing the last answer that worked.');
  await expect(page.getByTestId('rx-answer')).toContainText('Sorted in 3 passes: 0 1 2 3 4 5 6 7.');
  await page.getByTestId('rx-keys').fill('9 3');
  await page.getByTestId('rx-base').fill('10');
  await expect(page.getByTestId('rx-error')).toHaveCount(0);
  await expect(page.getByTestId('rx-answer')).toHaveText('Sorted in 1 pass: 3 9. The largest key, 9, has 1 digit in base 10; work = 1 × (2 + 10) = 12 steps.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=radixsort&seed=7');
  const set = practiceSet(7, 5, ['radixsort']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Radix sort');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
