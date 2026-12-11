import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The disjoint sets lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('disjoint sets lab: rank and compression on and off, a cycle check, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('union-find');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 141');
  await page.getByTestId('lab-disjoint').click();
  await expect(page).toHaveURL(/\/lab\/unionfind$/);

  await expect(page.getByTestId('dsu-answer')).toHaveText('1 set at the end');
  await expect(page.getByTestId('dsu-count')).toHaveText('1 set: {0, 1, 2, 3, 4, 5, 6, 7}. The tallest tree has height 2.');
  await expect(page.getByTestId('dsu-step-0')).toHaveText('1. union(0, 1)');
  await expect(page.getByTestId('dsu-line-0-2')).toHaveText('Ranks are equal (0 and 0): 1 goes under 0, and the rank of 0 becomes 1.');
  await expect(page.getByTestId('dsu-line-7-0')).toHaveText('find(7): 7 → 6 → 4 → 0, so the root is 0.');
  await expect(page.getByTestId('dsu-line-7-1')).toHaveText('Path compression: 7, 6 now point straight to 0.');
  await expect(page.getByTestId('dsu-parent-7')).toHaveText('Parent: [0, 0, 0, 2, 0, 4, 0, 0] · 1 set');
  await expect(page.getByTestId('dsu-final')).toContainText('Rank');
  await both(page, '/lab/unionfind rank and compression', findings);

  await page.getByTestId('dsu-compress-off').click();
  await expect(page.getByTestId('dsu-line-7-1')).toHaveCount(0);
  await expect(page.getByTestId('dsu-parent-7')).toHaveText('Parent: [0, 0, 0, 2, 0, 4, 4, 6] · 1 set');
  await expect(page.getByTestId('dsu-count')).toContainText('The tallest tree has height 3.');
  await page.getByTestId('dsu-compress-on').click();

  // A chain: flat with both improvements, tall without them.
  await page.getByTestId('dsu-example-1').click();
  await expect(page.getByTestId('dsu-count')).toHaveText('1 set: {0, 1, 2, 3, 4}. The tallest tree has height 1.');
  await expect(page.getByTestId('dsu-line-1-2')).toHaveText('Rank of 1 is 1 and rank of 2 is 0: the root of lower rank, 2, goes under 1. No rank changes.');
  await page.getByTestId('dsu-rank-off').click();
  await page.getByTestId('dsu-compress-off').click();
  await expect(page.getByTestId('dsu-count')).toHaveText('1 set: {0, 1, 2, 3, 4}. The tallest tree has height 4.');
  await expect(page.getByTestId('dsu-line-1-2')).toHaveText('The root of the second, 1, goes under the root of the first, 2.');
  await expect(page.getByTestId('dsu-line-4-0')).toHaveText('find(0): 0 → 1 → 2 → 3 → 4, so the root is 4.');
  await expect(page.getByTestId('dsu-final')).not.toContainText('Rank');
  await both(page, '/lab/unionfind plain', findings);
  await page.getByTestId('dsu-rank-on').click();
  await page.getByTestId('dsu-compress-on').click();

  // Edges of a graph: the fourth edge joins two vertices that already share a root.
  await page.getByTestId('dsu-example-2').click();
  await expect(page.getByTestId('dsu-line-3-2')).toHaveText('0 and 2 are already in the same set (root 0), so nothing changes.');
  await expect(page.getByTestId('dsu-parent-3')).toContainText('2 sets');
  await expect(page.getByTestId('dsu-line-4-2')).toHaveText('Ranks are equal (1 and 1): 3 goes under 0, and the rank of 0 becomes 2.');
  await expect(page.getByTestId('dsu-answer')).toHaveText('1 set at the end');

  // Mistakes keep the last answer.
  await page.getByTestId('dsu-ops').fill('join 1 2');
  await expect(page.getByTestId('dsu-error')).toContainText('"join 1 2" is not an operation. Write union 0 1 or find 3.');
  await expect(page.getByTestId('dsu-answer')).toHaveText('1 set at the end');
  await page.getByTestId('dsu-ops').fill('union 1 9');
  await expect(page.getByTestId('dsu-error')).toContainText('the elements are 0 to 4, so 9 is not one of them.');
  await page.getByTestId('dsu-n').fill('1');
  await expect(page.getByTestId('dsu-error')).toContainText('from 2 to 16');
  await page.getByTestId('dsu-n').fill('x');
  await expect(page.getByTestId('dsu-error')).toContainText('Type the number of elements as a whole number, like 8.');
  await page.getByTestId('dsu-n').fill('10');
  await expect(page.getByTestId('dsu-error')).toHaveCount(0);
  await expect(page.getByTestId('dsu-answer')).toHaveText('9 sets at the end');
  await page.getByTestId('dsu-ops').fill('u 0 1\nf 1\n2,3');
  await expect(page.getByTestId('dsu-answer')).toHaveText('8 sets at the end');
  await expect(page.getByTestId('dsu-step-2')).toHaveText('3. union(2, 3)');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dsu&seed=7');
  const set = practiceSet(7, 5, ['dsu']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Disjoint sets');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
