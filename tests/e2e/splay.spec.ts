import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The splay tree lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Splay tree lab: zig-zig on a path, zig-zag, delete and join, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('zig-zig');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 512');
  await page.getByTestId('lab-splay').click();
  await expect(page).toHaveURL(/\/lab\/splay$/);

  await expect(page.getByTestId('sp-answer')).toHaveText('After 8 operations the root is 1, with 7 keys on 5 levels. 12 rotations in all (3 zig-zig, 6 zig steps).');
  await expect(page.getByTestId('lab-note')).toHaveText('1. Insert 1 into the empty tree: it is the root.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('sp-op')).toHaveText('Operation 8: find 1');
  await expect(page.getByTestId('lab-note')).toHaveText('17. Zig-zig: 1 and its parent 6 are both left children, so rotate 7 then 6 right. 1 moves up two levels.');
  await expect(page.getByTestId('sp-table')).toContainText('find 1');
  await expect(page.getByTestId('sp-table')).toContainText('2.09');
  await both(page, '/lab/splay path', findings);

  await page.getByTestId('sp-example-1').click();
  await expect(page.getByTestId('sp-answer')).toHaveText('After 6 operations the root is 40, with 4 keys on 3 levels. 8 rotations in all (1 zig-zig, 1 zig-zag, 4 zig steps).');
  for (let i = 0; i < 6; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('7. Zig-zag: 40 is a right child of 30, which is a left child of 50, so rotate 40 over 30, then over 50. 40 moves up two levels.');

  await page.getByTestId('sp-example-2').click();
  await expect(page.getByTestId('sp-answer')).toHaveText('After 7 operations the root is 40, with 4 keys on 3 levels. 7 rotations in all (1 zig-zig, 5 zig steps).');
  for (let i = 0; i < 11; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('12. Remove 30, leaving two subtrees. Join them: splay the largest key of the left subtree, 20, to its root.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('13. 20 now has no right child, so the right subtree (root 40) becomes its right child.');
  await both(page, '/lab/splay delete', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sp-ops').fill('push 3');
  await expect(page.getByTestId('sp-error')).toHaveText('"push" is not an operation. Use insert, find or delete. Showing the last answer that worked.');
  await expect(page.getByTestId('sp-answer')).toContainText('7 rotations in all');
  await page.getByTestId('sp-ops').fill('insert 10 20 30');
  await expect(page.getByTestId('sp-error')).toHaveCount(0);
  await expect(page.getByTestId('sp-answer')).toHaveText('After 3 operations the root is 30, with 3 keys on 3 levels. 2 rotations in all (2 zig steps).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=splay&seed=7');
  const set = practiceSet(7, 5, ['splay']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Splay trees');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
