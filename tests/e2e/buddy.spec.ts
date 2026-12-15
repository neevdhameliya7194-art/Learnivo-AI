import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The buddy system lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Buddy system lab: textbook sequence, splits and merges, external fragmentation, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('buddy');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 275');
  await page.getByTestId('lab-buddy').click();
  await expect(page).toHaveURL(/\/lab\/buddy$/);

  await expect(page.getByTestId('bd-answer')).toHaveText('After 8 steps: nothing is in use and all 1024 KB has merged back into one free block.');
  await expect(page.getByTestId('lab-note')).toHaveText('All 1024 KB is one free block.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('A 70: A asks for 70 KB, rounded up to 128 KB. Split 1024 → 512 → 256 KB into halves; A gets 0–128 KB (58 KB unused inside it).');
  await both(page, '/lab/buddy step 1', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('free C: C frees 256–384 KB. Merged with its free buddy into 256 → 512 → 1024 KB.');

  await page.getByTestId('bd-example-1').click();
  await expect(page.getByTestId('bd-answer')).toHaveText('After 7 steps: 2 blocks in use (128 KB for 120 KB asked, 8 KB internal fragmentation), 128 KB free, largest free block 64 KB; E could not be placed.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('E 100: E asks for 100 KB, which needs a 128 KB block. The largest free block is 64 KB even though 128 KB is free in all, so the request waits (fails).');
  await both(page, '/lab/buddy failed request', findings);
  await page.getByTestId('bd-example-2').click();
  await expect(page.getByTestId('bd-answer')).toHaveText('After 5 steps: 2 blocks in use (320 KB for 264 KB asked, 56 KB internal fragmentation), 192 KB free, largest free block 128 KB; S could not be placed.');

  // Mistakes keep the last answer.
  await page.getByTestId('bd-ops').fill('A 70, free B');
  await expect(page.getByTestId('bd-error')).toHaveText('"free B": B has not asked for memory yet. Showing the last answer that worked.');
  await expect(page.getByTestId('bd-answer')).toContainText('S could not be placed.');
  await page.getByTestId('bd-total').fill('1000');
  await expect(page.getByTestId('bd-error')).toContainText('The memory size must be a power of 2');
  await page.getByTestId('bd-total').fill('512');
  await page.getByTestId('bd-ops').fill('A 70');
  await expect(page.getByTestId('bd-error')).toHaveCount(0);
  await expect(page.getByTestId('bd-answer')).toHaveText('After 1 step: 1 block in use (128 KB for 70 KB asked, 58 KB internal fragmentation), 384 KB free, largest free block 256 KB.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=buddy&seed=7');
  const set = practiceSet(7, 5, ['buddy']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Buddy system allocation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
