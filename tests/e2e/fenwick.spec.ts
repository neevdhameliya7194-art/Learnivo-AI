import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Fenwick tree lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('Fenwick tree lab: the tree, prefix and range sums, updates, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('fenwick');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 126');
  await page.getByTestId('lab-fenwick').click();
  await expect(page).toHaveURL(/\/lab\/fenwick$/);

  await expect(page.getByTestId('fenwick-answer')).toHaveText('Tree for 8 elements');
  await expect(page.getByTestId('fenwick-tree')).toContainText('0110');
  await expect(page.getByTestId('fenwick-tree')).toContainText('5-6');
  await expect(page.getByTestId('fenwick-tree')).toContainText('1-8');
  await expect(page.getByTestId('fenwick-step-0')).toHaveText('1. sum(7) = 16');
  await expect(page.getByTestId('fenwick-line-0-0')).toHaveText('tree[7] = −3 covers position 7. 7 − 1 = 6.');
  await expect(page.getByTestId('fenwick-line-0-2')).toHaveText('tree[4] = 10 covers positions 1 to 4. 4 − 4 = 0, so stop.');
  await expect(page.getByTestId('fenwick-line-0-3')).toHaveText('Sum of the first 7 = −3 + 9 + 10 = 16.');
  await expect(page.getByTestId('fenwick-step-1')).toHaveText('2. range(3, 6) = 14');
  await expect(page.getByTestId('fenwick-line-1-5')).toHaveText('Sum of positions 3 to 6 = sum(6) − sum(2) = 19 − 5 = 14.');
  await expect(page.getByTestId('fenwick-step-2')).toHaveText('3. add(3, 4)');
  await expect(page.getByTestId('fenwick-line-2-2')).toHaveText('tree[8] covers positions 1 to 8: 19 becomes 23. 8 + 8 = 16, past 8, so stop.');
  await expect(page.getByTestId('fenwick-step-3')).toHaveText('4. range(3, 6) = 18');
  await expect(page.getByTestId('fenwick-final-values')).toHaveText('Array: 3, 2, 3, 6, 5, 4, −3, 3');
  await expect(page.getByTestId('fenwick-final')).toContainText('23');
  await both(page, '/lab/fenwick eight numbers', findings);

  await page.getByTestId('fenwick-example-1').click();
  await expect(page.getByTestId('fenwick-answer')).toHaveText('Tree for 6 elements');
  await expect(page.getByTestId('fenwick-step-0')).toHaveText('1. sum(6) = 23');
  await expect(page.getByTestId('fenwick-line-1-1')).toHaveText('tree[4] covers positions 1 to 4: 12 becomes 22. 4 + 4 = 8, past 6, so stop.');
  await expect(page.getByTestId('fenwick-step-3')).toHaveText('4. sum(6) = 33');
  await expect(page.getByTestId('fenwick-final-values')).toHaveText('Array: 5, 11, 4, 2, 8, 3');

  // No operations: only the tree is shown.
  await page.getByTestId('fenwick-example-2').click();
  await expect(page.getByTestId('fenwick-answer')).toHaveText('Tree for 12 elements');
  await expect(page.getByTestId('fenwick-tree')).toContainText('9-12');
  await expect(page.getByTestId('fenwick-tree')).toContainText('42');
  await expect(page.getByTestId('fenwick-step-0')).toHaveCount(0);
  await expect(page.getByTestId('fenwick-final-values')).toHaveCount(0);
  await both(page, '/lab/fenwick tree only', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fenwick-ops').fill('sum 13');
  await expect(page.getByTestId('fenwick-error')).toContainText('"sum 13": positions run from 1 to 12, so 13 is not one of them.');
  await expect(page.getByTestId('fenwick-answer')).toHaveText('Tree for 12 elements');
  await page.getByTestId('fenwick-ops').fill('total 3');
  await expect(page.getByTestId('fenwick-error')).toContainText('"total 3" is not an operation. Write sum 5, range 3 6 or add 4 2.');
  await page.getByTestId('fenwick-ops').fill('range 6 3');
  await expect(page.getByTestId('fenwick-error')).toContainText('write the smaller position first');
  await page.getByTestId('fenwick-ops').fill('prefix(12)\nupdate 1, -1\nsum 1');
  await expect(page.getByTestId('fenwick-error')).toHaveCount(0);
  await expect(page.getByTestId('fenwick-step-0')).toHaveText('1. sum(12) = 78');
  await expect(page.getByTestId('fenwick-step-1')).toHaveText('2. add(1, −1)');
  await expect(page.getByTestId('fenwick-step-2')).toHaveText('3. sum(1) = 0');
  await page.getByTestId('fenwick-values').fill('1, 2.5');
  await expect(page.getByTestId('fenwick-error')).toContainText('"2.5" is not a whole number from −9999 to 9999.');
  await page.getByTestId('fenwick-values').fill('4');
  await expect(page.getByTestId('fenwick-error')).toContainText('positions run from 1 to 1, so 12 is not one of them.');
  await page.getByTestId('fenwick-ops').fill('');
  await expect(page.getByTestId('fenwick-answer')).toHaveText('Tree for 1 element');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fenwick&seed=7');
  const set = practiceSet(7, 5, ['fenwick']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Fenwick tree cells');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
