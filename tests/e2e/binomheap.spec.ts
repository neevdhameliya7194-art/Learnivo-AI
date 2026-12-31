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

test('Binomial heap lab: joining, no carry, taking out the minimum, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('mergeable');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 774');
  await page.getByTestId('lab-binomial').click();
  await expect(page).toHaveURL(/\/lab\/binomheap$/);

  await expect(page.getByTestId('bh-answer')).toHaveText('10 keys: 10 = 1010 in binary, so the heap is B₃ and B₁. Minimum 3.');
  await expect(page.getByTestId('bh-links')).toHaveText('The join made 3 links, with one comparison each.');
  await expect(page.getByTestId('bh-left')).toHaveText('Heap A: 7 = 111 in binary');
  await expect(page.getByTestId('bh-right')).toHaveText('Heap B: 3 = 11 in binary');
  await expect(page.getByTestId('lab-note')).toHaveText('Two B₀. Link the pair: 6 < 17, so 17 goes under 6. Carry the new B₁.');
  await expect(page.getByTestId('bh-result')).toHaveText('Result so far, with a B₁ carried');
  await both(page, '/lab/binomheap first join', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Only one B₃ (root 3), so it goes straight into the result.');
  await expect(page.getByTestId('bh-result')).toHaveText('Result so far');
  await both(page, '/lab/binomheap joined', findings);
  await page.getByTestId('bh-example-1').click();
  await expect(page.getByTestId('bh-answer')).toHaveText('6 keys: 6 = 110 in binary, so the heap is B₂ and B₁. Minimum 2.');
  await expect(page.getByTestId('bh-links')).toHaveText('The join made 0 links, with one comparison each.');
  await page.getByTestId('bh-example-2').click();
  await expect(page.getByTestId('bh-answer')).toHaveText('Removed 1. 10 keys: 10 = 1010 in binary, so the heap is B₃ and B₁. Minimum 4.');
  await expect(page.getByTestId('bh-before')).toHaveText('Before: 11 = 1011 in binary');
  await expect(page.getByTestId('bh-right')).toHaveText('Children of 1: 7 = 111 in binary');
  await both(page, '/lab/binomheap minimum', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('bh-a').fill('4 abc');
  await expect(page.getByTestId('bh-error')).toHaveText('“abc” is not a whole number from 0 to 99. Showing the last answer that worked.');
  await expect(page.getByTestId('bh-answer')).toContainText('Removed 1.');
  await page.getByTestId('bh-a').fill('8 3 5');
  await expect(page.getByTestId('bh-error')).toHaveCount(0);
  await expect(page.getByTestId('bh-answer')).toHaveText('Removed 3. 2 keys: 2 = 10 in binary, so the heap is B₁. Minimum 5.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=binomheap&seed=7');
  const set = practiceSet(7, 5, ['binomheap']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Binomial heaps');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
