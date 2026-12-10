import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The extendible hashing lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('extendible hashing lab: doubling, a split without doubling, bucket sizes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('extendible');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 121');
  await page.getByTestId('lab-extendible').click();
  await expect(page).toHaveURL(/\/lab\/exthash$/);

  await expect(page.getByTestId('ext-answer')).toHaveText('Global depth 3, 6 buckets');
  await expect(page.getByTestId('ext-count')).toHaveText('11 keys in 6 buckets, after 5 splits and 3 directory doublings. The directory has 2^3 = 8 entries.');
  await expect(page.getByTestId('ext-directory')).toContainText('011');
  await expect(page.getByTestId('ext-buckets')).toContainText('16, 24');
  await expect(page.getByTestId('ext-buckets')).toContainText('31, 7');
  await expect(page.getByTestId('ext-step-2')).toHaveText('3. Insert 6 = 0110 in binary (2 splits, directory doubled 2 times)');
  await expect(page.getByTestId('ext-event-2-1')).toHaveText('Local depth of A = global depth = 0, so the directory doubles to 2 entries and the global depth becomes 1.');
  await expect(page.getByTestId('ext-event-2-2')).toHaveText('A splits on bit 1 from the right: keys ending in 0 stay in A (16 = …0, 4 = …0) and keys ending in 1 move to the new bucket B (none). Both now have local depth 1.');
  await expect(page.getByTestId('ext-state-10')).toHaveText('Global depth 3. A (local 3): 16, 24 · B (local 2): 9 · C (local 3): 10, 26 · D (local 3): 4, 20 · E (local 3): 6, 22 · F (local 2): 31, 7');
  await expect(page.getByTestId('ext-skipped')).toHaveCount(0);
  await both(page, '/lab/exthash eleven keys', findings);

  await page.getByTestId('ext-example-1').click();
  await expect(page.getByTestId('ext-answer')).toHaveText('Global depth 2, 4 buckets');
  await expect(page.getByTestId('ext-step-5')).toHaveText('6. Insert 5 = 0101 in binary (1 split)');
  await expect(page.getByTestId('ext-event-5-1')).toHaveText('Local depth of B (1) is less than the global depth (2), so only the bucket splits; the directory stays at 4 entries.');
  await expect(page.getByTestId('ext-state-5')).toHaveText('Global depth 2. A (local 2): 0, 4 · B (local 2): 1, 5 · C (local 2): 2 · D (local 2): 3');
  await both(page, '/lab/exthash split only', findings);

  await page.getByTestId('ext-example-2').click();
  await expect(page.getByTestId('ext-count')).toHaveText('11 keys in 5 buckets, after 4 splits and 3 directory doublings. The directory has 2^3 = 8 entries.');
  await page.getByTestId('ext-example-3').click();
  await expect(page.getByTestId('ext-answer')).toHaveText('Global depth 3, 6 buckets');
  await expect(page.getByTestId('ext-buckets')).toContainText('empty');

  // A larger bucket needs fewer splits.
  await page.getByTestId('ext-example-0').click();
  await page.getByTestId('ext-cap-4').click();
  await expect(page.getByTestId('ext-count')).toHaveText('11 keys in 3 buckets, after 2 splits and 2 directory doublings. The directory has 2^2 = 4 entries.');

  // Mistakes keep the last answer; repeated keys are left out and said so.
  await page.getByTestId('ext-keys').fill('1, x, 3');
  await expect(page.getByTestId('ext-error')).toContainText('"x" is not a whole number from 0 to 9999.');
  await expect(page.getByTestId('ext-answer')).toHaveText('Global depth 2, 3 buckets');
  await page.getByTestId('ext-cap-2').click();
  await page.getByTestId('ext-keys').fill('0, 64, 128');
  await expect(page.getByTestId('ext-error')).toContainText('too many keys share the same last 6 bits (000000)');
  await page.getByTestId('ext-keys').fill('5, 5, 9, 5');
  await expect(page.getByTestId('ext-error')).toHaveCount(0);
  await expect(page.getByTestId('ext-skipped')).toHaveText('Left out because they were already in the file: 5, 5.');
  await expect(page.getByTestId('ext-answer')).toHaveText('Global depth 0, 1 bucket');
  await expect(page.getByTestId('ext-count')).toHaveText('2 keys in 1 bucket, after 0 splits and 0 directory doublings. The directory has 2^0 = 1 entry.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=exthash&seed=7');
  const set = practiceSet(7, 5, ['exthash']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Extendible hashing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
