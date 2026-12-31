import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Merkle tree lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Merkle tree lab: top-down comparison, proof, collision, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('anti-entropy');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 780');
  await page.getByTestId('lab-merkle').click();
  await expect(page).toHaveURL(/\/lab\/merkle$/);

  await expect(page.getByTestId('mk-answer')).toHaveText('Block 4 differs: 1 of 8 to repair, found with 7 hash comparisons (comparing every block would take 8).');
  await expect(page.getByTestId('mk-roots')).toHaveText('Roots: A 5419, B 1aa8. Each replica stores 15 hashes in a tree 3 levels high.');
  await expect(page.getByTestId('mk-proof')).toHaveText('Proof of block 4 in replica A: start with its hash 42e5; add 3 on the left (d798) → 5364; add 1–2 on the left (648c) → 0df8; add 5–8 on the right (a9f6) → 5419. This equals the root 5419, so the block belongs to the tree.');
  await expect(page.getByTestId('lab-note')).toHaveText('Root: A 5419, B 1aa8, different. Something in blocks 1–8 differs, so compare its two children 1–4 and 5–8.');
  for (let i = 0; i < 2; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Node 5–8: A a9f6, B a9f6, equal. Skip blocks 5–8: nothing below can differ (unless two hashes collide).');
  for (let i = 0; i < 4; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Block 4: A 42e5, B c325, different. Block 4 must be repaired (A has "dev", B has "dax").');
  await expect(page.getByTestId('mk-table')).toContainText('repair');
  await both(page, '/lab/merkle one row', findings);

  await page.getByTestId('mk-example-2').click();
  await expect(page.getByTestId('mk-answer')).toHaveText('Block 14 differs: 1 of 16 to repair, found with 9 hash comparisons (comparing every block would take 16).');
  await both(page, '/lab/merkle sixteen blocks', findings);

  await page.getByTestId('mk-example-3').click();
  await expect(page.getByTestId('mk-answer')).toHaveText('The roots match, but block 2 really differs: a hash collision hid it. Real systems use 256-bit hashes so this practically never happens.');
  await expect(page.getByTestId('mk-table')).toContainText('missed');

  // Mistakes keep the last answer.
  await page.getByTestId('mk-a').fill('k1 k21 k3');
  await expect(page.getByTestId('mk-error')).toContainText('Replica A has 3 blocks; use 2, 4, 8 or 16 so that the tree is full.');
  await expect(page.getByTestId('mk-answer')).toContainText('a hash collision hid it');
  await page.getByTestId('mk-a').fill('p q');
  await page.getByTestId('mk-b').fill('p r');
  await page.getByTestId('mk-leaf').fill('2');
  await expect(page.getByTestId('mk-error')).toHaveCount(0);
  await expect(page.getByTestId('mk-answer')).toHaveText('Block 2 differs: 1 of 2 to repair, found with 3 hash comparisons (comparing every block would take 2).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=merkle&seed=7');
  const set = practiceSet(7, 5, ['merkle']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Merkle tree anti-entropy');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
