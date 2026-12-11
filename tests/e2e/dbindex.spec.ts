import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The file indexing lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('file indexing lab: blocks, search costs, sparse and dense indexes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('multilevel');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 149');
  await page.getByTestId('lab-file').click();
  await expect(page).toHaveURL(/\/lab\/dbindex$/);

  await expect(page.getByTestId('idx-answer')).toHaveText('3 block accesses with a multilevel index, 12 by binary search, 1,500 by linear search');
  await expect(page.getByTestId('idx-file-bfr')).toHaveText('Blocking factor = ⌊block size/record size⌋ = ⌊1,024/100⌋ = 10 records per block');
  await expect(page.getByTestId('idx-file-blocks')).toHaveText('Data blocks = ⌈records/blocking factor⌉ = ⌈30,000/10⌉ = 3,000');
  await expect(page.getByTestId('idx-file-binary')).toHaveText('Binary search on the ordered file: ⌈log₂ b⌉ = ⌈log₂ 3,000⌉ = 12 block accesses');
  await expect(page.getByTestId('idx-line-fanout')).toHaveText('Entries per index block (fan-out) = ⌊1,024/15⌋ = 68');
  await expect(page.getByTestId('idx-line-entries')).toHaveText('A primary index is sparse: one entry per data block, so 3,000 entries');
  await expect(page.getByTestId('idx-line-single')).toHaveText('Single-level index: binary search of the index, then one data block = ⌈log₂ 45⌉ + 1 = 6 + 1 = 7 block accesses');
  await expect(page.getByTestId('idx-line-levels')).toHaveText('Multilevel index: level 1 has 45 blocks, level 2 has 1 block, so there are 2 levels.');
  await expect(page.getByTestId('idx-line-multi')).toHaveText('Multilevel index: one block per level, then one data block = 2 + 1 = 3 block accesses');
  await both(page, '/lab/dbindex primary', findings);

  await page.getByTestId('idx-kind-secondary').click();
  await expect(page.getByTestId('idx-answer')).toHaveText('4 block accesses with a multilevel index, 12 by binary search, 1,500 by linear search');
  await expect(page.getByTestId('idx-line-entries')).toHaveText('A secondary index on a key field is dense: one entry per record, so 30,000 entries');
  await expect(page.getByTestId('idx-line-single')).toContainText('⌈log₂ 442⌉ + 1 = 9 + 1 = 10 block accesses');
  await expect(page.getByTestId('idx-line-levels')).toHaveText('Multilevel index: level 1 has 442 blocks, level 2 has 7 blocks, level 3 has 1 block, so there are 3 levels.');
  await both(page, '/lab/dbindex secondary', findings);

  await page.getByTestId('idx-example-1').click();
  await expect(page.getByTestId('idx-file-blocks')).toHaveText('Data blocks = ⌈records/blocking factor⌉ = ⌈1,000,000/20⌉ = 50,000');
  await expect(page.getByTestId('idx-answer')).toHaveText('4 block accesses with a multilevel index, 16 by binary search, 25,000 by linear search');
  await page.getByTestId('idx-kind-primary').click();
  await expect(page.getByTestId('idx-line-levels')).toHaveText('Multilevel index: level 1 has 196 blocks, level 2 has 1 block, so there are 2 levels.');

  await page.getByTestId('idx-example-2').click();
  await expect(page.getByTestId('idx-answer')).toHaveText('2 block accesses with a multilevel index, 0 by binary search, 0.5 by linear search');
  await expect(page.getByTestId('idx-line-levels')).toHaveText('The first level already fits in one block, so no further level is needed.');

  // Mistakes keep the last answer.
  await page.getByTestId('idx-record-size').fill('2000');
  await expect(page.getByTestId('idx-error')).toContainText('A record of 2000 bytes does not fit in a block of 1024 bytes.');
  await expect(page.getByTestId('idx-answer')).toHaveText('2 block accesses with a multilevel index, 0 by binary search, 0.5 by linear search');
  await page.getByTestId('idx-record-size').fill('100');
  await page.getByTestId('idx-records').fill('none');
  await expect(page.getByTestId('idx-error')).toContainText('Type the number of records as a whole number of at least 1, like 30000.');
  await page.getByTestId('idx-records').fill('30000');
  await page.getByTestId('idx-key-size').fill('600');
  await expect(page.getByTestId('idx-error')).toContainText('An index block must hold at least two entries of 606 bytes, so the block must be at least 1212 bytes.');
  await page.getByTestId('idx-key-size').fill('9');
  await expect(page.getByTestId('idx-error')).toHaveCount(0);
  await expect(page.getByTestId('idx-table')).toContainText('1,500');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dbindex&seed=7');
  const set = practiceSet(7, 5, ['dbindex']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('File blocks and index levels');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
