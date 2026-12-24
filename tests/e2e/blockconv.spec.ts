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

test('Overlap-add and overlap-save lab: blocks, tails, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('overlap-save');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 703');
  await page.getByTestId('lab-overlap-add').click();
  await expect(page).toHaveURL(/\/lab\/blockconv$/);

  await expect(page.getByTestId('bc-answer')).toHaveText('4 blocks of 5 give the 14 results, 3 new ones from each block.');
  await expect(page.getByTestId('lab-note')).toHaveText('Block 1: 3 new values and 2 zeros. y[0] to y[2] are final.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Block 2: 3 new values and 2 zeros. y[3] to y[4] get the end of block 1 added. y[3] to y[5] are final.');
  await both(page, '/lab/blockconv add', findings);
  await page.getByTestId('bc-save').click();
  await expect(page.getByTestId('bc-answer')).toHaveText('5 blocks of 5 give the 14 results, 3 new ones from each block.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Block 2: the last 2 values are used again, then 3 new values. The first 2 results are thrown away; the others are y[3] to y[5].');
  await expect(page.getByTestId('bc-cost')).toContainText('256 multiplications for each result directly, but about 59 with blocks of 1024');
  await both(page, '/lab/blockconv save', findings);
  await page.getByTestId('bc-example-1').click();
  await expect(page.getByTestId('bc-answer')).toHaveText('4 blocks of 8 give the 17 results, 5 new ones from each block.');

  // Mistakes keep the last answer.
  await page.getByTestId('bc-n').fill('3');
  await expect(page.getByTestId('bc-error')).toHaveText('N must be at least 4, the length of h. Otherwise no result is right. Showing the last answer that worked.');
  await expect(page.getByTestId('bc-answer')).toHaveText('4 blocks of 8 give the 17 results, 5 new ones from each block.');
  await page.getByTestId('bc-n').fill('4');
  await expect(page.getByTestId('bc-error')).toHaveCount(0);
  await expect(page.getByTestId('bc-answer')).toHaveText('17 blocks of 4 give the 17 results, 1 new one from each block.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=blockconv&seed=7');
  const set = practiceSet(7, 5, ['blockconv']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Overlap-add and overlap-save');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
