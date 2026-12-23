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

test('List scheduling lab: dependences, priorities, timeline, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('reorders the instructions');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 574');
  await page.getByTestId('lab-list').click();
  await expect(page).toHaveURL(/\/lab\/listsched$/);

  await expect(page.getByTestId('ls-answer')).toHaveText('Reordering cuts the block from 10 to 7 cycles. No order can be shorter.');
  await expect(page.getByTestId('ls-line').nth(1)).toHaveText('Longest path from each instruction to the end: 1: 7, 2: 4, 3: 6, 4: 3, 5: 1. The larger number goes first.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Cycle 3: nothing is ready, so the processor waits for a result.');
  await both(page, '/lab/listsched cycle 3', findings);

  await page.getByTestId('ls-example-1').click();
  await expect(page.getByTestId('ls-answer')).toHaveText('Reordering cuts the block from 18 to 11 cycles. No order can be shorter.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/listsched four products', findings);
  await page.getByTestId('ls-example-3').click();
  await expect(page.getByTestId('ls-answer')).toHaveText('Both orders take 9 cycles. No order can be shorter.');

  // Mistakes keep the last answer.
  await page.getByTestId('ls-code').fill('a = load x\nb = a');
  await expect(page.getByTestId('ls-error')).toHaveText('Line 2 is not clear. Use t1 = load a, t2 = t1 * 4 or store a = t2. Showing the last answer that worked.');
  await expect(page.getByTestId('ls-answer')).toContainText('9 cycles');
  await page.getByTestId('ls-code').fill('a = load x\nb = a + 1');
  await expect(page.getByTestId('ls-error')).toHaveCount(0);
  await expect(page.getByTestId('ls-answer')).toHaveText('Both orders take 4 cycles. No order can be shorter.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=listsched&seed=7');
  const set = practiceSet(7, 5, ['listsched']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('List scheduling');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
