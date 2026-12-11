import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The segment tree lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Segment tree lab: query steps, used and skipped nodes, updates, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('segment tree');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 134');
  await page.getByTestId('lab-segment').click();
  await expect(page).toHaveURL(/\/lab\/segtree$/);

  await expect(page.getByTestId('st-answer')).toHaveText('Sum of positions 2 to 6 = 20, combined from 3 nodes ([2, 3], [4, 5], [6, 6]); 9 nodes visited.');
  await expect(page.getByTestId('lab-note')).toHaveText('Node [0, 7] only partly overlaps [2, 6]: look at its two children.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Node [0, 1] is outside [2, 6]: skip it.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Node [2, 3] lies wholly inside [2, 6]: use its stored sum, 9, and go no deeper.');
  await expect(page.getByTestId('st-updated')).toHaveText('4 nodes change, from the leaf up to the root: [3, 3] → 10, [2, 3] → 16, [0, 3] → 29, [0, 7] → 46.');
  await both(page, '/lab/segtree sum', findings);

  await page.getByTestId('st-example-1').click();
  await expect(page.getByTestId('st-answer')).toHaveText('Minimum of positions 1 to 4 = 2, combined from 3 nodes ([1, 1], [2, 3], [4, 4]); 11 nodes visited.');
  await expect(page.getByTestId('st-updated')).toHaveCount(0);
  await page.getByTestId('st-max').click();
  await page.getByTestId('st-l').fill('0');
  await page.getByTestId('st-r').fill('7');
  await expect(page.getByTestId('st-answer')).toHaveText('Maximum of positions 0 to 7 = 8, combined from 1 node ([0, 7]); 1 node visited.');
  await page.getByTestId('st-example-2').click();
  await expect(page.getByTestId('st-answer')).toContainText('Maximum of positions 1 to 5 = 9');
  await both(page, '/lab/segtree uneven', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('st-r').fill('9');
  await expect(page.getByTestId('st-error')).toContainText('Position 9 is past the end: the array has positions 0 to 6.');
  await expect(page.getByTestId('st-answer')).toContainText('Maximum of positions 1 to 5 = 9');
  await page.getByTestId('st-r').fill('6');
  await expect(page.getByTestId('st-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=segtree&seed=7');
  const set = practiceSet(7, 5, ['segtree']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Segment tree range queries');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
