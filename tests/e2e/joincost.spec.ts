import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The join cost lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('join cost lab: five algorithms, memory sizes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('sort-merge');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 519');
  await page.getByTestId('lab-join').click();
  await expect(page).toHaveURL(/\/lab\/joincost$/);

  const lines = page.getByTestId('jc-line');
  await expect(page.getByTestId('jc-answer')).toHaveText('Cheapest: hash join, 8,500 block transfers');
  await expect(lines.nth(1)).toHaveText('Nested-loop join: n_r × b_s + b_r = 5,000 × 400 + 100 = 2,000,100 block transfers');
  await expect(lines.nth(2)).toHaveText('Block nested-loop join: ⌈b_r/(M − 2)⌉ × b_s + b_r = ⌈100/1⌉ × 400 + 100 = 100 × 400 + 100 = 40,100 block transfers');
  await expect(lines.nth(3)).toHaveText('Indexed nested-loop join: b_r + n_r × (h + 1) = 100 + 5,000 × 4 = 20,100 block transfers');
  await expect(lines.nth(4)).toHaveText('Sort-merge join: sort r: b_r(2⌈log_(M−1)(b_r/M)⌉ + 1) = 100 × 13 = 1,300; sort s: 400 × 17 = 6,800; the merge reads b_r + b_s = 500; total 1,300 + 6,800 + 500 = 8,600 block transfers');
  await expect(lines.nth(5)).toHaveText('Hash join: n_h = ⌈b_s/M⌉ = 134 partitions is more than M − 1 = 2, so partition recursively: 2(b_r + b_s)⌈log_(M−1)(b_s) − 1⌉ + b_r + b_s = 2 × 500 × 8 + 500 = 8,500 block transfers');
  await both(page, '/lab/joincost 3 buffers', findings);

  await page.getByTestId('jc-example-1').click();
  await expect(page.getByTestId('jc-answer')).toHaveText('Cheapest: hash join, 1,500 block transfers');
  await expect(lines.nth(2)).toHaveText('Block nested-loop join: ⌈b_r/(M − 2)⌉ × b_s + b_r = ⌈100/23⌉ × 400 + 100 = 5 × 400 + 100 = 2,100 block transfers');
  await page.getByTestId('jc-example-2').click();
  await expect(page.getByTestId('jc-answer')).toHaveText('Cheapest: block nested-loop join, 500 block transfers');
  await page.getByTestId('jc-example-3').click();
  await expect(page.getByTestId('jc-answer')).toHaveText('Cheapest: indexed nested-loop join, 101 block transfers');
  await both(page, '/lab/joincost index', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('jc-m').fill('2');
  await expect(page.getByTestId('jc-error')).toContainText('A join needs at least 3 buffer blocks: one for r, one for s and one for the output.');
  await expect(page.getByTestId('jc-answer')).toHaveText('Cheapest: indexed nested-loop join, 101 block transfers');
  await page.getByTestId('jc-m').fill('12');
  await page.getByTestId('jc-br').fill('50');
  await expect(page.getByTestId('jc-error')).toContainText('r has more blocks than tuples; every block holds at least one tuple.');
  await page.getByTestId('jc-br').fill('2');
  await expect(page.getByTestId('jc-error')).toHaveCount(0);
  await expect(page.getByTestId('jc-answer')).toHaveText('Cheapest: indexed nested-loop join, 102 block transfers');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=joincost&seed=7');
  const set = practiceSet(7, 5, ['joincost']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Join algorithm cost');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
