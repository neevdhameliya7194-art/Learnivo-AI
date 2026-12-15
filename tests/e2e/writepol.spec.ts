import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The cache write policies lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Cache write policies lab: write-back, write-through, allocation, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('write-allocate');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 273');
  await page.getByTestId('lab-write-through').click();
  await expect(page).toHaveURL(/\/lab\/writepol$/);

  await expect(page.getByTestId('wp-answer')).toHaveText(
    'Write-back, write-allocate: 3 hits and 5 misses in 8 accesses (hit ratio 37.5%). Memory: 5 block fetches and 3 writes, 32 words over the bus; 1 dirty block is still waiting to be written back.',
  );
  await expect(page.getByTestId('lab-note')).toHaveText('1. R1: block 1 → line 1, but the line is empty: read miss; block 1 is fetched (4 words).');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText(
    '3. W5: block 5 → line 1, but the line holds block 1: write miss, so write-allocate brings the block in; block 1 in that line is dirty, so it is written back first (4 words), then block 5 is fetched (4 words), then write-back updates only the cache and marks block 5 dirty.',
  );
  await expect(page.getByTestId('wp-traffic')).toHaveText('So far: block fetches 2, memory writes 1, words over the bus 12.');
  await expect(page.getByTestId('wp-compare')).toContainText('Write-back, no-write-allocate');
  await both(page, '/lab/writepol write-back', findings);

  // Switch the policies on the same accesses.
  await page.getByTestId('wp-hit-wt').click();
  await page.getByTestId('wp-miss-nwa').click();
  await expect(page.getByTestId('wp-answer')).toHaveText('Write-through, no-write-allocate: 3 hits and 5 misses in 8 accesses (hit ratio 37.5%). Memory: 3 block fetches and 4 writes, 16 words over the bus.');

  await page.getByTestId('wp-example-1').click();
  await expect(page.getByTestId('wp-answer')).toHaveText(
    'Write-back, write-allocate: 5 hits and 3 misses in 8 accesses (hit ratio 62.5%). Memory: 3 block fetches and 1 write, 16 words over the bus; no dirty block is left in the cache.',
  );
  await page.getByTestId('wp-example-2').click();
  await expect(page.getByTestId('wp-answer')).toHaveText('Write-through, no-write-allocate: 3 hits and 4 misses in 7 accesses (hit ratio 42.86%). Memory: 2 block fetches and 5 writes, 13 words over the bus.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. W3: block 3 → line 3, but the line is empty: write miss; no-write-allocate writes the word straight to memory (1 word) and leaves the cache alone.');
  await both(page, '/lab/writepol write-through', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('wp-accesses').fill('R1 X5');
  await expect(page.getByTestId('wp-error')).toContainText('"X5" is not an access.');
  await expect(page.getByTestId('wp-answer')).toContainText('3 hits and 4 misses in 7 accesses');
  await page.getByTestId('wp-accesses').fill('W0 W0');
  await expect(page.getByTestId('wp-error')).toHaveCount(0);
  await expect(page.getByTestId('wp-answer')).toHaveText('Write-through, no-write-allocate: 0 hits and 2 misses in 2 accesses (hit ratio 0%). Memory: 0 block fetches and 2 writes, 2 words over the bus.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=writepol&seed=7');
  const set = practiceSet(7, 5, ['writepol']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Cache write policies');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
