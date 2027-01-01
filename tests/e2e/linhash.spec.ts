import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The linear hashing lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Linear hashing lab: overflow, split at next, level change, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('round-robin split');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 830');
  await page.getByTestId('lab-linear').click();
  await expect(page).toHaveURL(/\/lab\/linhash$/);

  await expect(page.getByTestId('lh-answer')).toHaveText('10 keys in 5 buckets after 3 splits; level 1, next = 1, 2 keys on overflow pages, load factor 1.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. Insert 12. h0(12) = 12 mod 2 = 0. Bucket 0 has room, so 12 goes on its primary page.');
  for (let i = 0; i < 4; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText(
    '5. Insert 25. h0(25) = 25 mod 2 = 1. Bucket 1 is full, so 25 goes on an overflow page. An overflow triggers a split of bucket next = 0, not of bucket 1. Bucket 0 splits with h1(k) = k mod 4: 12 stays in bucket 0 and 18 moves to the new bucket 2. next moves to 1.',
  );
  await expect(page.getByTestId('lh-state')).toHaveText('After inserting 25: level 0, next = 1, 3 buckets');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lh-state')).toHaveText('After inserting 30: level 1, next = 1, 5 buckets');
  await expect(page.getByTestId('lh-table')).toContainText('9, 21');
  await both(page, '/lab/linhash ten keys', findings);

  await page.getByTestId('lh-example-2').click();
  await expect(page.getByTestId('lh-answer')).toHaveText('5 keys in 6 buckets after 4 splits; level 1, next = 2, 3 keys on overflow pages, load factor 0.8333.');
  await both(page, '/lab/linhash one key per page', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('lh-cap').fill('9');
  await expect(page.getByTestId('lh-error')).toHaveText('Keys per bucket must be a whole number from 1 to 4. Showing the last answer that worked.');
  await expect(page.getByTestId('lh-answer')).toContainText('5 keys in 6 buckets');
  await page.getByTestId('lh-cap').fill('2');
  await page.getByTestId('lh-n').fill('3');
  await page.getByTestId('lh-keys').fill('3, 6, 9, 12, 15, 18, 21');
  await expect(page.getByTestId('lh-error')).toHaveCount(0);
  await expect(page.getByTestId('lh-answer')).toHaveText('7 keys in 7 buckets after 4 splits; level 1, next = 1, 2 keys on overflow pages, load factor 0.5.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=linhash&seed=7');
  const set = practiceSet(7, 5, ['linhash']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Linear hashing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
