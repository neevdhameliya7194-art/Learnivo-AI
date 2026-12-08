import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The B-tree lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('B-tree lab: insertion with splits, order from block size, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-b-trees').click();
  await expect(page).toHaveURL(/\/lab\/btree$/);

  await expect(page.getByTestId('btree-title')).toHaveText('Finished tree: 2 levels, 4 nodes, 2 splits');
  await expect(page.getByTestId('btree-final')).toContainText('[20 40]');
  await expect(page.getByTestId('btree-step')).toHaveCount(5);
  await expect(page.getByTestId('btree-note').nth(3)).toHaveText('[10 20 30] has 3 keys, more than 2: split into [10] and [30], and 20 becomes a new root. The tree grows one level.');
  await expect(page.getByTestId('btree-rules')).toHaveText('Order 3: every node holds at most 2 keys, and every node except the root at least 1. All leaves are on the same level.');
  await both(page, '/lab/btree order 3', findings);

  await page.getByTestId('btree-example-1').click();
  await expect(page.getByTestId('btree-final')).toContainText('[3 6]');
  await expect(page.getByTestId('btree-title')).toHaveText('Finished tree: 2 levels, 4 nodes, 2 splits');
  // Changing the order rebuilds the same keys.
  await page.getByTestId('btree-order-3').click();
  await expect(page.getByTestId('btree-title')).toContainText('Finished tree: 3 levels');
  // A mistake keeps the last tree.
  await page.getByTestId('btree-keys').fill('5 7 5');
  await expect(page.getByTestId('btree-error')).toHaveText('5 is listed twice. Keys in the tree must be different. Showing the last tree that worked.');
  await expect(page.getByTestId('btree-title')).toContainText('Finished tree: 3 levels');

  await page.getByTestId('btree-tab-order').click();
  await expect(page.getByTestId('order-answer')).toHaveText('Order p = 24 (at most 24 children and 23 keys)');
  await expect(page.getByTestId('order-step').nth(2)).toHaveText('3. Space used: 24 × 6 + 23 × 16 = 512 of 512 bytes.');
  await page.getByTestId('order-kind-internal').click();
  await expect(page.getByTestId('order-answer')).toHaveText('Order p = 34 (at most 34 children and 33 keys)');
  await page.getByTestId('order-kind-leaf').click();
  await expect(page.getByTestId('order-answer')).toHaveText('A leaf holds at most 31 keys');
  await page.getByTestId('order-block').fill('10');
  await expect(page.getByTestId('order-error')).toContainText('The block is too small');
  await both(page, '/lab/btree block size', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=btree&seed=8');
  const set = practiceSet(8, 5, ['btree']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('B-tree insertion');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
