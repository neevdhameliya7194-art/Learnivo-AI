import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The data structure labs are fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('hashing lab: four collision methods on the textbook keys', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-tag-dsa').click();
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 20 of 150');
  await page.getByTestId('lab-hashing').click();
  await expect(page).toHaveURL(/\/lab\/hashing$/);

  // Linear probing: 1989 walks 9, 0, 1 and lands in slot 2.
  await expect(page.getByTestId('hash-stats')).toHaveText('7 keys in 10 slots: load factor α = 7/10 = 0.70. A successful search looks at 1.86 slots on average.');
  await expect(page.getByText('6 collisions', { exact: true })).toBeVisible();
  await expect(page.getByTestId('hash-step')).toHaveCount(7);
  await expect(page.getByTestId('hash-step').nth(6)).toHaveText('7. 1989 mod 10 = 9. Slots 9, 0, 1 are taken (3 collisions), so it goes to slot 2.');
  await expect(page.getByTestId('hash-table')).toContainText('1989');
  await both(page, '/lab/hashing linear', findings);

  await page.getByTestId('hash-method-chaining').click();
  await expect(page.getByTestId('hash-table')).toContainText('4199 → 9679 → 1989');
  await expect(page.getByText('3 collisions', { exact: true })).toBeVisible();
  await expect(page.getByTestId('hash-stats')).toContainText('1.57 slots on average');

  await page.getByTestId('hash-method-quadratic').click();
  await expect(page.getByTestId('hash-note').first()).toContainText('10 is not prime');
  await expect(page.getByTestId('hash-step').nth(6)).toContainText('so it goes to slot 8.');

  await page.getByTestId('hash-method-double').click();
  await expect(page.getByTestId('hash-note').first()).toHaveText('R = 7, the largest prime below the table size.');
  await expect(page.getByTestId('hash-step').nth(2)).toHaveText('3. 6173 mod 10 = 3. h₂ = 7 − (6173 mod 7) = 1. Slot 3 is taken (1 collision), so it goes to slot 4.');
  await both(page, '/lab/hashing double', findings);

  // A table that is too small: the keys that do not fit are named.
  await page.getByTestId('hash-method-linear').click();
  await page.getByTestId('hash-m').fill('5');
  await expect(page.getByTestId('hash-failed')).toHaveText('Not inserted: 9679, 1989.');
  // A mistake keeps the last table on screen.
  await page.getByTestId('hash-m').fill('1');
  await expect(page.getByText('The table size must be a whole number from 2 to 31.')).toBeVisible();
  await expect(page.getByTestId('hash-failed')).toBeVisible();
  await page.getByTestId('hash-keys').fill('3 x');
  await expect(page.getByText('"x" is not a whole number.')).toBeVisible();

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});

test('heap lab: build, insert and remove the root; then practise the three topics', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-heaps').click();
  await expect(page).toHaveURL(/\/lab\/heap$/);

  await expect(page.getByTestId('heap-result')).toHaveText('Max-heap: 16, 14, 10, 8, 7, 9, 3, 2, 4, 1. Built with 7 swaps.');
  await expect(page.getByTestId('lab-note')).toHaveText('Start with the values in the order given, as a complete binary tree in an array.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('16 at index 4 is already at least as large as its children: no swap.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2 at index 3 is smaller than its larger child 14 at index 7: swap.');
  await both(page, '/lab/heap build', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByRole('img', { name: 'Heap as a tree, level by level: 16, 14, 10, 8, 7, 9, 3, 2, 4, 1. Root 16.' })).toBeVisible();

  await page.getByTestId('heap-op-insert').click();
  await expect(page.getByTestId('heap-result')).toHaveText('After inserting 15: 16, 15, 10, 8, 14, 9, 3, 2, 4, 1, 7.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('15 stops at index 1: its parent 16 is not smaller.');
  await page.getByTestId('heap-insert-value').fill('abc');
  await expect(page.getByTestId('heap-result')).toHaveText('Type a whole number from 0 to 999 to insert.');

  await page.getByTestId('heap-op-extract').click();
  await expect(page.getByTestId('heap-result')).toHaveText('Removed 16. Heap: 14, 8, 10, 4, 7, 9, 3, 2, 1.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Remove the root 16 and move the last value 1 to the root.');
  await both(page, '/lab/heap extract', findings);

  await page.getByTestId('heap-example-2').click();
  await page.getByRole('tab', { name: 'Min-heap' }).click();
  await page.getByTestId('heap-op-build').click();
  await expect(page.getByTestId('heap-result')).toHaveText('Min-heap: 1, 4, 2, 9, 8, 7. Built with 4 swaps.');
  await page.getByTestId('heap-values').fill('1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16');
  await expect(page.getByText('Use at most 15 values.')).toBeVisible();
  await expect(page.getByTestId('heap-result')).toHaveText('Min-heap: 1, 4, 2, 9, 8, 7. Built with 4 swaps.');

  // Practise: the link opens a set on these topics, and the engine's own answers are accepted.
  await page.goto('/lab/practice?topic=hash,heap,avl&seed=11');
  const set = practiceSet(11, 5, ['hash', 'heap', 'avl']);
  await expect(page.getByTestId('practice-choice')).toHaveText('3 topics chosen.');
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText(q.name);
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});

test('AVL lab: balance factors, the four rotation cases and the finished tree', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-avl').click();
  await expect(page).toHaveURL(/\/lab\/avl$/);

  await expect(page.getByTestId('avl-result')).toHaveText('Level order: 10, 5, 30, 4, 8, 20, 40, 9, 25, 50');
  await expect(page.getByTestId('avl-orders')).toHaveText('Pre-order: 10, 5, 4, 8, 9, 30, 20, 25, 40, 50. In-order (sorted): 4, 5, 8, 9, 10, 20, 25, 30, 40, 50.');
  await expect(page.getByTestId('avl-summary')).toHaveText('Height 4 for 10 values; a plain binary search tree with the same insertions would have height 5. 4 single and 2 double rotations (RR, RR, RL, LL, LR, LL).');
  await expect(page.getByText('Step 1 of 19')).toBeVisible();
  for (let i = 0; i < 3; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Insert 30 as the right child of 20. Going back up, 10 is the first node out of balance (balance factor −2). 30 went into the right subtree of its right child 20: the right-right case, fixed by one left rotation.');
  await expect(page.getByRole('img', { name: 'AVL tree, level by level: 10, 20, 30. Root 10. 10 is out of balance.' })).toBeVisible();
  await both(page, '/lab/avl unbalanced', findings);
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Left rotation at 10: 20 moves up and 10 becomes its left child. Balanced again.');
  await expect(page.getByRole('img', { name: 'AVL tree, level by level: 20, 10, 30. Root 20.' })).toBeVisible();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Right rotation at 30: 10 moves up and 30 becomes its right child. Balanced again.');
  await both(page, '/lab/avl finished', findings);

  await page.getByTestId('avl-example-1').click();
  await expect(page.getByTestId('avl-result')).toHaveText('Level order: 4, 2, 6, 1, 3, 5, 7');
  await expect(page.getByTestId('avl-summary')).toContainText('Height 3 for 7 values; a plain binary search tree with the same insertions would have height 7.');
  await page.getByTestId('avl-example-2').click();
  await expect(page.getByTestId('avl-summary')).toContainText('0 single and 1 double rotation (LR).');

  await page.getByTestId('avl-values').fill('5 3 5');
  await expect(page.getByTestId('avl-duplicates')).toHaveText('Already in the tree, so skipped: 5.');
  // A mistake keeps the last tree on screen.
  await page.getByTestId('avl-values').fill('5 3 x');
  await expect(page.getByText('"x" is not a whole number from 0 to 999.')).toBeVisible();
  await expect(page.getByTestId('avl-result')).toHaveText('Level order: 5, 3');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
