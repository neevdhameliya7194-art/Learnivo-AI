import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The B+ tree lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('B+ tree lab: leaf and internal splits, the leaf chain, split bias, order, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('leaf chain');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 557');
  await page.getByTestId('lab-b+').click();
  await expect(page).toHaveURL(/\/lab\/bplustree$/);

  const FIRST = 'Height 3 with 7 nodes, 4 of them leaves holding all 7 keys; 4 splits (3 leaf, 1 internal).';
  await expect(page.getByTestId('bp-answer')).toHaveText(FIRST);
  await expect(page.getByTestId('bp-line').nth(3)).toHaveText('Leaves: [10 20]  [30 40]  [50 60]  [70]');
  await expect(page.getByTestId('bp-step')).toHaveText('Key 1 of 7: 10');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Insert 30 into the root leaf: [10 20 30]. The leaf [10 20 30] has 3 keys, more than 2: split into [10 20] → [30] and COPY 30 up into a new root [30]. The tree grows one level.');
  await expect(page.getByTestId('bp-chain')).toHaveText('Leaf chain: [10 20] → [30]');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('The internal node [30 50 70] has 3 keys: split into [30] and [70] and MOVE 50 up into a new root [50].');
  await both(page, '/lab/bplustree order 3', findings);

  await page.getByTestId('bp-example-1').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('Height 3 with 9 nodes, 6 of them leaves holding all 12 keys; 6 splits (5 leaf, 1 internal).');
  await expect(page.getByTestId('bp-line').nth(2)).toHaveText('Level 2: [7 17]  [25 31]');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Insert 42: 42 ≥ 20, then 42 ≥ 25, so it goes to the leaf, now [25 28 31 42]. The leaf [25 28 31 42] has 4 keys, more than 3: split into [25 28] → [31 42] and COPY 31 up into the parent, now [25 31].');
  await page.getByTestId('bp-example-2').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('Height 3 with 10 nodes, 6 of them leaves holding all 7 keys; 7 splits (5 leaf, 2 internal).');
  await expect(page.getByTestId('bp-line').nth(1)).toHaveText('Root: [30 50]');
  await page.getByTestId('bp-example-3').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('Height 2 with 6 nodes, 5 of them leaves holding all 14 keys; 4 splits (4 leaf, 0 internal).');
  await both(page, '/lab/bplustree order 5', findings);

  // Mistakes keep the last answer; the order chips change the tree.
  await page.getByTestId('bp-example-0').click();
  await page.getByTestId('bp-keys').fill('10 20 20');
  await expect(page.getByTestId('bp-error')).toContainText('20 is listed twice. Keys in the tree must be different. Showing the last answer that worked.');
  await expect(page.getByTestId('bp-answer')).toHaveText(FIRST);
  await page.getByTestId('bp-keys').fill('10 20 30 40 50 60 70');
  await expect(page.getByTestId('bp-error')).toHaveCount(0);
  await page.getByTestId('bp-order-4').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('Height 2 with 4 nodes, 3 of them leaves holding all 7 keys; 2 splits (2 leaf, 0 internal).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bplus&seed=7');
  const set = practiceSet(7, 5, ['bplus']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('B+ tree insertion');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
