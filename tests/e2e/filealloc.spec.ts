import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The file allocation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('File allocation lab: contiguous, linked and indexed, disk reads, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('file allocation');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 481');
  await page.getByTestId('lab-file').click();
  await expect(page).toHaveURL(/\/lab\/filealloc$/);

  await expect(page.getByTestId('fa-answer')).toHaveText('Contiguous allocation: 3 of 4 files stored; 5 blocks free, largest hole 3. Reading block 2 of D takes 1 disk read: block 13 + 1 = 14 is read directly.');
  await expect(page.getByTestId('lab-note')).toHaveText('The disk before any file arrives: blocks 2, 3, 7, 10, 11, 12, 16 are already in use (■).');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('A: the first hole that fits starts at block 4 (3 free there); A takes blocks 4–6.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('B needs 5 blocks in a row. 10 blocks are free but the largest hole has 3: external fragmentation, so B cannot be stored.');
  await expect(page.getByTestId('fa-table')).toContainText('start 13, length 3');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/filealloc contiguous', findings);

  await page.getByTestId('fa-example-1').click();
  await expect(page.getByTestId('fa-answer')).toHaveText('Linked allocation: 4 of 4 files stored; 0 blocks free, largest hole 0. Reading block 4 of B takes 4 disk reads: the chain is followed 5 → 6 → 8 → 9.');
  await expect(page.getByTestId('fa-table')).toContainText('5→6→8→9→13→nil');
  await page.getByTestId('fa-method-indexed').click();
  await expect(page.getByTestId('fa-answer')).toHaveText('Indexed allocation: 3 of 4 files stored; 0 blocks free, largest hole 0. Reading block 4 of B takes 2 disk reads: index block 6 is read, then data block 14.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('D needs 3 data blocks plus an index block, 4 in all, but no block is free, so it cannot be stored.');
  await both(page, '/lab/filealloc indexed', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fa-files').fill('A3');
  await expect(page.getByTestId('fa-error')).toHaveText('"A3" is not name:size. Write each file like A:3. Showing the last answer that worked.');
  await expect(page.getByTestId('fa-answer')).toContainText('Indexed allocation: 3 of 4 files stored');
  await page.getByTestId('fa-files').fill('A:3');
  await page.getByTestId('fa-query').fill('A 3');
  await expect(page.getByTestId('fa-error')).toHaveCount(0);
  await expect(page.getByTestId('fa-answer')).toHaveText('Indexed allocation: 1 of 1 file stored; 9 blocks free, largest hole 3. Reading block 3 of A takes 2 disk reads: index block 0 is read, then data block 5.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=filealloc&seed=7');
  const set = practiceSet(7, 5, ['filealloc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('File allocation methods');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
