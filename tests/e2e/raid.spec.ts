import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The RAID lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('RAID lab: five levels, arrays that cannot be built, XOR parity and rebuilding, practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('raid');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 123');
  await page.getByTestId('lab-raid').click();
  await expect(page).toHaveURL(/\/lab\/raid$/);

  await expect(page.getByTestId('raid-answer')).toHaveText('RAID 5 with 4 disks: 1500 GB usable');
  await expect(page.getByTestId('raid-line-capacity')).toHaveText("Usable capacity = (n − 1) × size = 3 × 500 = 1500 GB: one disk's worth of space holds parity");
  await expect(page.getByTestId('raid-line-efficiency')).toHaveText('Storage efficiency = usable/raw = 1500/2000 = 75%');
  await expect(page.getByTestId('raid-line-faults')).toHaveText('It survives any 1 disk failure; a second failure before the rebuild finishes loses the array.');
  await expect(page.getByTestId('raid-line-write')).toHaveText('A small write costs 4 disk operations: read the old data and old parity, then write the new data and new parity.');
  await expect(page.getByTestId('raid-compare')).toContainText('1 (up to 2)');
  await both(page, '/lab/raid array', findings);

  await page.getByTestId('raid-level-10').click();
  await expect(page.getByTestId('raid-answer')).toHaveText('RAID 10 with 4 disks: 1000 GB usable');
  await expect(page.getByTestId('raid-line-faults')).toHaveText('It is guaranteed to survive 1 disk failure, and survives up to 2 if no two failed disks are in the same mirrored pair.');
  await page.getByTestId('raid-level-0').click();
  await expect(page.getByTestId('raid-answer')).toHaveText('RAID 0 with 4 disks: 2000 GB usable');
  await expect(page.getByTestId('raid-line-faults')).toHaveText('It survives no disk failure: losing any one disk loses the whole array.');

  await page.getByTestId('raid-array-1').click();
  await page.getByTestId('raid-level-6').click();
  await expect(page.getByTestId('raid-answer')).toHaveText('RAID 6 with 8 disks: 24000 GB usable');
  await expect(page.getByTestId('raid-line-capacity')).toHaveText("Usable capacity = (n − 2) × size = 6 × 4000 = 24000 GB: two disks' worth of space hold parity");
  await expect(page.getByTestId('raid-line-efficiency')).toHaveText('Storage efficiency = usable/raw = 24000/32000 = 75%');

  // Arrays that cannot be built keep the last answer.
  await page.getByTestId('raid-array-2').click();
  await expect(page.getByTestId('raid-error')).toContainText('RAID 6 needs at least 4 disks.');
  await expect(page.getByTestId('raid-answer')).toHaveText('RAID 6 with 8 disks: 24000 GB usable');
  await page.getByTestId('raid-level-1').click();
  await expect(page.getByTestId('raid-error')).toHaveCount(0);
  await expect(page.getByTestId('raid-answer')).toHaveText('RAID 1 with 3 disks: 250 GB usable');
  await expect(page.getByTestId('raid-line-faults')).toHaveText('It survives 2 disk failures: the data is safe while one copy remains.');
  await page.getByTestId('raid-disks').fill('5');
  await page.getByTestId('raid-level-10').click();
  await expect(page.getByTestId('raid-error')).toContainText('RAID 10 is built from mirrored pairs, so it needs an even number of disks.');
  await page.getByTestId('raid-disks').fill('1');
  await expect(page.getByTestId('raid-error')).toContainText('Type the number of disks as a whole number of at least 2, like 4.');
  await page.getByTestId('raid-disks').fill('6');
  await page.getByTestId('raid-size').fill('none');
  await expect(page.getByTestId('raid-error')).toContainText('Type the size of one disk as a positive number, like 500.');
  await page.getByTestId('raid-size').fill('1.5');
  await expect(page.getByTestId('raid-answer')).toHaveText('RAID 10 with 6 disks: 4.5 GB usable');

  await page.getByTestId('raid-tool-parity').click();
  await expect(page.getByTestId('raid-answer')).toHaveText('Parity block: 0001 (0x1)');
  await expect(page.getByTestId('raid-parity-line')).toHaveText('Parity = 1011 ⊕ 0110 ⊕ 1100 = 0001');
  await expect(page.getByTestId('raid-column-0')).toHaveText('Bit 1: 1 ⊕ 0 ⊕ 1 = 0 (2 ones, even)');
  await expect(page.getByTestId('raid-column-3')).toHaveText('Bit 4: 1 ⊕ 0 ⊕ 0 = 1 (1 one, odd)');
  await both(page, '/lab/raid parity', findings);
  await page.getByTestId('raid-stripe-1').click();
  await expect(page.getByTestId('raid-answer')).toHaveText('Lost block 2: 0110 (0x6)');
  await expect(page.getByTestId('raid-parity-line')).toHaveText('Lost block 2 = XOR of all the others = 1011 ⊕ 1100 ⊕ 0001 = 0110');
  await page.getByTestId('raid-stripe-2').click();
  await expect(page.getByTestId('raid-answer')).toHaveText('Parity block: 00001011 (0x0B)');
  await page.getByTestId('raid-blocks').fill('101 110');
  await expect(page.getByTestId('raid-answer')).toHaveText('Parity block: 011');
  await page.getByTestId('raid-blocks').fill('1011 ? ?');
  await expect(page.getByTestId('raid-error')).toContainText('Single parity can rebuild only one lost block.');
  await expect(page.getByTestId('raid-answer')).toHaveText('Parity block: 011');
  await page.getByTestId('raid-blocks').fill('1011 011');
  await expect(page.getByTestId('raid-error')).toContainText('Every block must have the same number of bits.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=raid&seed=7');
  const set = practiceSet(7, 5, ['raid']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('RAID capacity');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
