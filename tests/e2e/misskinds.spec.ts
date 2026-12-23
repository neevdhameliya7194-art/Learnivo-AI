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

test('Three Cs lab: conflict, capacity, lucky hits, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('compulsory capacity');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 577');
  await page.getByTestId('lab-three').click();
  await expect(page).toHaveURL(/\/lab\/misskinds$/);

  await expect(page.getByTestId('mk-answer')).toHaveText('6 misses in 6 references: 2 compulsory, 0 capacity and 4 conflict. More ways would help.');
  await expect(page.getByTestId('mk-line').nth(5)).toHaveText('Misses with the same size: 6 with 1 way, 2 with 2 ways, 2 with 4 ways, 2 with 8 ways.');
  for (let i = 0; i < 3; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Block 0: a conflict miss. The fully associative cache still has it, but here other blocks pushed it out of set 0. Block 8 has to leave set 0.');
  await both(page, '/lab/misskinds conflict', findings);

  await page.getByTestId('mk-example-1').click();
  await expect(page.getByTestId('mk-answer')).toHaveText('15 misses in 15 references: 5 compulsory, 10 capacity and 0 conflict. A larger cache would help.');
  await page.getByTestId('mk-example-2').click();
  await expect(page.getByTestId('mk-answer')).toHaveText('9 misses in 15 references: 5 compulsory, 4 capacity and 0 conflict. A larger cache would help.');
  await expect(page.getByTestId('mk-line').nth(6)).toHaveText('6 hits here would miss in the fully associative cache. There LRU threw out a block that was needed again. That cache has 15 misses in all.');
  await page.getByTestId('mk-example-3').click();
  await expect(page.getByTestId('mk-answer')).toHaveText('10 misses in 12 references: 7 compulsory, 2 capacity and 1 conflict. A larger cache would help.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/misskinds all three', findings);
  await page.getByTestId('mk-example-4').click();
  await expect(page.getByTestId('mk-answer')).toHaveText('16 misses in 16 references: 8 compulsory, 0 capacity and 8 conflict. More ways would help.');

  // Mistakes keep the last answer.
  await page.getByTestId('mk-ways').fill('3');
  await expect(page.getByTestId('mk-error')).toHaveText('The blocks in a set must be 1, 2, 4, 8 or 16, and no more than the 16 of the cache. Showing the last answer that worked.');
  await expect(page.getByTestId('mk-answer')).toContainText('16 misses in 16 references');
  await page.getByTestId('mk-ways').fill('2');
  await expect(page.getByTestId('mk-error')).toHaveCount(0);
  await expect(page.getByTestId('mk-answer')).toHaveText('8 misses in 16 references: 8 compulsory, 0 capacity and 0 conflict. Only first uses miss.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=misskinds&seed=7');
  const set = practiceSet(7, 5, ['misskinds']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Three kinds of cache miss');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
