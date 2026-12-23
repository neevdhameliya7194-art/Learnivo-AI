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

test('Journaling lab: crash points, recovery, modes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('journaling');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 581');
  await page.getByTestId('lab-journaling').click();
  await expect(page).toHaveURL(/\/lab\/fsjournal$/);

  await expect(page.getByTestId('fj-answer')).toHaveText('Safe after 4 of 8 writes. The new data lies in a block that nothing points to. The file is as it was before, and nothing is broken.');
  await expect(page.getByTestId('fj-line').nth(3)).toHaveText('No crash, at any moment, leaves a broken file or file system.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Write 1: the data block to its place.');
  await both(page, '/lab/fsjournal ordered', findings);

  await page.getByTestId('fj-example-1').click();
  await expect(page.getByTestId('fj-answer')).toHaveText('Safe after 5 of 8 writes. The file has its new data, and everything agrees.');
  await page.getByTestId('fj-example-2').click();
  await expect(page.getByTestId('fj-answer')).toContainText('Broken after 2 of 3 writes. The inode points to a block that the bitmap calls free.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('Power fails here. There is no journal.');
  await both(page, '/lab/fsjournal none', findings);
  await page.getByTestId('fj-order').fill('B D I');
  await expect(page.getByTestId('fj-answer')).toContainText('The bitmap says the block is used, but no file points to it.');
  await page.getByTestId('fj-example-4').click();
  await expect(page.getByTestId('fj-line').nth(4)).toHaveText('207 blocks written to add 100 data blocks: 2.07 for each.');

  // Mistakes keep the last answer.
  await page.getByTestId('fj-crash').fill('12');
  await expect(page.getByTestId('fj-error')).toHaveText('The crash comes after 0 to 9 writes (a whole number). Showing the last answer that worked.');
  await expect(page.getByTestId('fj-answer')).toContainText('Safe after 5 of 9 writes.');
  await page.getByTestId('fj-crash').fill('4');
  await page.getByTestId('fj-mode-writeback').click();
  await expect(page.getByTestId('fj-error')).toHaveCount(0);
  await expect(page.getByTestId('fj-answer')).toContainText('Broken after 4 of 8 writes. The inode and the bitmap agree, but the new block holds whatever was there before.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fsjournal&seed=7');
  const set = practiceSet(7, 5, ['fsjournal']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Journaling file system');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
