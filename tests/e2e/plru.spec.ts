import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Tree pseudo-LRU lab: tree bits, a wrong guess, eight ways, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('plru');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 800');
  await page.getByTestId('lab-tree').click();
  await expect(page).toHaveURL(/\/lab\/plru$/);

  await expect(page.getByTestId('pl-answer')).toHaveText('Tree pseudo-LRU has 6 misses in 8 accesses, 1 more than true LRU.');
  await expect(page.getByTestId('lab-note')).toHaveText('A is not in the set: a miss. Way 0 is empty, so A goes there. The bits on its path now point away, and the tree points at way 2.');
  for (let i = 0; i < 5; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('pl-access')).toHaveText('Access 6: E, miss');
  await expect(page.getByTestId('lab-note')).toContainText('The tree points at way 2, so C is replaced. The oldest block was B, so the tree guessed wrong.');
  await expect(page.getByTestId('pl-lru')).toHaveText('True LRU now, oldest first: C D A E. It replaced B.');
  await expect(page.getByTestId('pl-bits')).toHaveText('State to store for each set: 3 bits for the tree, at least 5 for the full order.');
  await both(page, '/lab/plru four ways', findings);

  await page.getByTestId('pl-example-2').click();
  await expect(page.getByTestId('pl-answer')).toHaveText('Tree pseudo-LRU has 4 misses in 6 accesses, the same as true LRU.');
  await both(page, '/lab/plru two ways', findings);
  await page.getByTestId('pl-example-3').click();
  await expect(page.getByTestId('pl-answer')).toHaveText('Tree pseudo-LRU has 10 misses in 13 accesses, 1 fewer than true LRU.');
  await expect(page.getByTestId('pl-wrong')).toHaveText('Hits: tree 3, true LRU 2. 2 times the tree replaced a block that was not the oldest.');
  await both(page, '/lab/plru eight ways', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pl-blocks').fill('A B?');
  await expect(page.getByTestId('pl-error')).toHaveText('"B?" is not a block name. Use up to 3 letters or digits. Showing the last answer that worked.');
  await expect(page.getByTestId('pl-answer')).toContainText('10 misses in 13');
  await page.getByTestId('pl-blocks').fill('A A');
  await expect(page.getByTestId('pl-error')).toHaveCount(0);
  await expect(page.getByTestId('pl-answer')).toHaveText('Tree pseudo-LRU has 1 miss in 2 accesses, the same as true LRU.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=plru&seed=7');
  const set = practiceSet(7, 5, ['plru']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Tree pseudo-LRU');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
