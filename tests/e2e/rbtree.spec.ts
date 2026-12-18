import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

const SORTED_ANSWER = '10 keys in the tree, root 4: height 5, black height 3, 2 red nodes, 5 rotations in all.';

// The red–black tree lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Red–black tree lab: insertions, recolouring, rotations, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('uncle');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 371');
  await page.getByTestId('lab-red–black').click();
  await expect(page).toHaveURL(/\/lab\/rbtree$/);

  await expect(page.getByTestId('rb-answer')).toHaveText('7 keys in the tree, root 20: height 4, black height 2, 3 red nodes, 1 rotation in all.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. Insert 10 as the root. The root 10 is red: colour it black.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('3. Insert 30 as a red leaf, the right child of 20. Red 30 under red 20, the uncle is a black NIL, and 30 is an outer child: colour 20 black and 10 red, and rotate left at 10.');
  await expect(page.getByTestId('rb-counts')).toHaveText('This insertion: 1 rotation, 2 colour changes.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('4. Insert 15 as a red leaf, the right child of 10. Red 15 under red 10, and the uncle 30 is red: recolour 10 and 30 black and 20 red, then check 20. The root 20 is red: colour it black.');
  await both(page, '/lab/rbtree classic', findings);

  await page.getByTestId('rb-example-1').click();
  await expect(page.getByTestId('rb-answer')).toHaveText('3 keys in the tree, root 7: height 2, black height 1, 2 red nodes, 2 rotations in all.');
  await page.getByTestId('rb-example-2').click();
  await expect(page.getByTestId('rb-answer')).toHaveText(SORTED_ANSWER);
  await both(page, '/lab/rbtree sorted', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rb-keys').fill('5 x');
  await expect(page.getByTestId('rb-error')).toContainText('"x" is not a whole number.');
  await expect(page.getByTestId('rb-answer')).toHaveText(SORTED_ANSWER);
  await page.getByTestId('rb-keys').fill('5 3');
  await expect(page.getByTestId('rb-error')).toHaveCount(0);
  await expect(page.getByTestId('rb-answer')).toHaveText('2 keys in the tree, root 5: height 2, black height 1, 1 red node, 0 rotations in all.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rbtree&seed=7');
  const set = practiceSet(7, 5, ['rbtree']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Red–black tree insertion');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
