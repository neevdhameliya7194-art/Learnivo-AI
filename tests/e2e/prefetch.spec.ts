import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Prefetching lab: a column of a matrix, next block, linked list, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('prefetching');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 824');
  await page.getByTestId('lab-prefetching').click();
  await expect(page).toHaveURL(/\/lab\/prefetch$/);

  await expect(page.getByTestId('pfe-answer')).toHaveText('3 of 8 loads miss instead of 8. 6 blocks were fetched early: 5 used, 1 not used.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('A reads address 512 in block 8: miss, the program waits. Fetch block 12 early (step +256 seen again).');
  await page.getByTestId('lab-end').click();
  await auditBoth(page, '/lab/prefetch column', findings);
  await page.getByTestId('pfe-kind-next').click();
  await expect(page.getByTestId('pfe-answer')).toHaveText('8 of 8 loads miss instead of 8. 8 blocks were fetched early: 0 used, 8 not used.');

  await page.getByTestId('pfe-example-1').click();
  await expect(page.getByTestId('pfe-answer')).toContainText('2 of 24 loads miss instead of 12.');
  await page.getByTestId('pfe-example-2').click();
  await expect(page.getByTestId('pfe-answer')).toContainText('8 of 8 loads miss instead of 8.');
  await auditBoth(page, '/lab/prefetch linked list', findings);
  await page.getByTestId('pfe-kind-stride').click();
  await expect(page.getByTestId('pfe-answer')).toContainText('Nothing was fetched early.');

  // Mistakes keep the last answer.
  await page.getByTestId('pfe-loads').fill('A: 1 2 3');
  await expect(page.getByTestId('pfe-error')).toHaveText('A has 3 addresses, but the loop runs 8 rounds. Showing the last answer that worked.');
  await expect(page.getByTestId('pfe-answer')).toContainText('Nothing was fetched early.');
  await page.getByTestId('pfe-loads').fill('A: 0 +64');
  await page.getByTestId('pfe-kind-none').click();
  await expect(page.getByTestId('pfe-error')).toHaveCount(0);
  await expect(page.getByTestId('pfe-answer')).toHaveText('8 of 8 loads miss without prefetching.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=prefetch&seed=7');
  const set = practiceSet(7, 5, ['prefetch']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Hardware prefetching');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
