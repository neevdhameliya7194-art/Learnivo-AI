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

test('LSM tree lab: tiering, leveling, tombstones, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('tombstones');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 545');
  await page.getByTestId('lab-lsm').click();
  await expect(page).toHaveURL(/\/lab\/lsmtree$/);

  await expect(page.getByTestId('lsm-answer')).toHaveText('14 writes caused 7 flushes and 1 merge: 21 entries written to disk, a write amplification of 1.5.');
  await expect(page.getByTestId('lab-note')).toHaveText('put d = 1 goes to the table in memory.');
  await both(page, '/lab/lsmtree tiering', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('get z: not found anywhere, after reading 4 runs on disk.');
  await expect(page.getByTestId('lsm-line').first()).toHaveText('Write amplification = entries written to disk ÷ entries flushed from memory = 21 ÷ 14 = 1.5.');
  await both(page, '/lab/lsmtree tiering end', findings);

  await page.getByTestId('lsm-example-1').click();
  await expect(page.getByTestId('lsm-answer')).toHaveText('14 writes caused 7 flushes and 5 merges: 33 entries written to disk, a write amplification of 2.357.');
  await page.getByTestId('lab-end').click();
  await page.getByTestId('lab-prev').click();
  await expect(page.getByTestId('lab-note')).toHaveText('get f = 3, found in level 2 after reading 2 runs on disk. Older copies further down are ignored.');
  await both(page, '/lab/lsmtree leveling', findings);

  await page.getByTestId('lsm-example-2').click();
  for (let i = 0; i < 4; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('get a: a tombstone in level 1 says it was deleted, after reading 1 run on disk.');
  await both(page, '/lab/lsmtree tombstone', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('lsm-memory').fill('9');
  await expect(page.getByTestId('lsm-error')).toHaveText('The table in memory must hold a whole number of keys from 1 to 6. Showing the last answer that worked.');
  await expect(page.getByTestId('lsm-answer')).toHaveText('6 writes caused 3 flushes and 1 merge: 9 entries written to disk, a write amplification of 1.5.');
  await page.getByTestId('lsm-memory').fill('6');
  await expect(page.getByTestId('lsm-error')).toHaveCount(0);
  await expect(page.getByTestId('lsm-answer')).toHaveText('All 6 writes fit in memory, so nothing was written to disk.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=lsmtree&seed=7');
  const set = practiceSet(7, 5, ['lsmtree']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('LSM tree');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
