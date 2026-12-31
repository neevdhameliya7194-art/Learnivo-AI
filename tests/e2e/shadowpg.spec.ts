import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Shadow paging lab: new versions, commit, crash, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('root pointer');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 798');
  await page.getByTestId('lab-shadow').click();
  await expect(page).toHaveURL(/\/lab\/shadowpg$/);

  await expect(page.getByTestId('shp-answer')).toHaveText('After a crash now, the pages would hold 10, 25, 30, 44. Every change that is left was committed.');
  await expect(page.getByTestId('lab-note')).toHaveText('Both page tables point to the same blocks.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('First change to page 2: the new version goes to free block 5. Block 2 keeps the old value 20.');
  await expect(page.getByTestId('shp-sees')).toHaveText('The transaction sees 10, 25, 30, 40. After a crash you would get 10, 20, 30, 40.');
  await auditBoth(page, '/lab/shadowpg first write', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('Nothing to undo, nothing to redo.');

  await page.getByTestId('shp-example-3').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('shp-order')).toHaveText('At the end 0 of 5 neighbouring pages still sit in neighbouring blocks. At the start all of them did.');
  await auditBoth(page, '/lab/shadowpg scattered', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('shp-ops').fill('9=1');
  await expect(page.getByTestId('shp-error')).toHaveText('There is no page 9. The pages are 1 to 6. Showing the last answer that worked.');
  await expect(page.getByTestId('shp-answer')).toContainText('10, 20, 30, 4, 50, 60');
  await page.getByTestId('shp-ops').fill('1=9');
  await expect(page.getByTestId('shp-error')).toHaveCount(0);
  await expect(page.getByTestId('shp-answer')).toHaveText('After a crash now, the pages would hold 1, 2, 3, 4, 5, 6. The change to page 1 is not committed and would be lost.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=shadowpg&seed=7');
  const set = practiceSet(7, 5, ['shadowpg']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Shadow paging');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
