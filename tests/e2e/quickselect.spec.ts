import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The quickselect lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Quickselect lab: partitions, pivot rules, comparison counts, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('quickselect');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 705');
  await page.getByTestId('lab-quickselect').click();
  await expect(page).toHaveURL(/\/lab\/quickselect$/);

  await expect(page.getByTestId('qs-answer')).toHaveText('The 4th smallest of 7 values is 5. Quickselect with the last value as pivot found it in 1 partition and 6 comparisons; the worst case for 7 values is 21.');
  await expect(page.getByTestId('qs-step-0')).toHaveText('Partition 1: positions 1 to 7, pivot 5 (the last one). 6 comparisons find 3 smaller values, so the pivot lands at position 4. That is the position wanted, so 5 is the 4th smallest.');
  await expect(page.getByTestId('qs-step-1')).toHaveCount(0);
  await both(page, '/lab/quickselect median', findings);

  // Same list, the largest value: three partitions, always to the right.
  await page.getByTestId('qs-k').fill('7');
  await expect(page.getByTestId('qs-answer')).toHaveText('The 7th smallest of 7 values is 9. Quickselect with the last value as pivot found it in 3 partitions and 9 comparisons; the worst case for 7 values is 21.');
  await expect(page.getByTestId('qs-step-1')).toHaveText('Partition 2: positions 5 to 7, pivot 7 (the last one). 2 comparisons find 0 smaller values, so the pivot lands at position 5. Position 7 is wanted and 7 > 5, so keep the right part, positions 6 to 7.');
  await expect(page.getByTestId('qs-step-2')).toHaveText('Partition 3: positions 6 to 7, pivot 9 (the last one). 1 comparison finds 1 smaller value, so the pivot lands at position 7. That is the position wanted, so 9 is the 7th smallest.');

  await page.getByTestId('qs-example-1').click();
  await expect(page.getByTestId('qs-answer')).toHaveText('The smallest of 6 values is 1. Quickselect with the last value as pivot found it in 5 partitions and 15 comparisons, the worst case for 6 values.');
  await expect(page.getByTestId('qs-step-4')).toHaveText('Partition 5: positions 1 to 2, pivot 2 (the last one). 1 comparison finds 1 smaller value, so the pivot lands at position 2. Position 1 is wanted and 1 < 2, so keep the left part, position 1 alone.');
  await expect(page.getByTestId('qs-step-5')).toHaveText('Only position 1 is left, so 1 is the smallest.');
  await both(page, '/lab/quickselect worst case', findings);

  // A better pivot rule rescues the sorted list.
  await page.getByTestId('qs-pivot-middle').click();
  await expect(page.getByTestId('qs-answer')).toContainText('The smallest of 6 values is 1. Quickselect with the middle value as pivot found it in');
  await expect(page.getByTestId('qs-answer')).toContainText('the worst case for 6 values is 15.');

  await page.getByTestId('qs-example-2').click();
  await expect(page.getByTestId('qs-answer')).toHaveText('The 3rd smallest of 7 values is 5. Quickselect with the first value as pivot found it in 3 partitions and 11 comparisons; the worst case for 7 values is 21.');
  await expect(page.getByTestId('qs-step-1')).toHaveText('Partition 2: positions 1 to 4, pivot 3 (the first one). 3 comparisons find 0 smaller values, so the pivot lands at position 1. Position 3 is wanted and 3 > 1, so keep the right part, positions 2 to 4.');

  await page.getByTestId('qs-example-3').click();
  await expect(page.getByTestId('qs-answer')).toHaveText('The 5th smallest of 9 values is 5. Quickselect with the middle value as pivot found it in 2 partitions and 14 comparisons; the worst case for 9 values is 36.');
  await expect(page.getByTestId('qs-step-0')).toHaveText('Partition 1: positions 1 to 9, pivot 8 (the middle one). 8 comparisons find 7 smaller values, so the pivot lands at position 8. Position 5 is wanted and 5 < 8, so keep the left part, positions 1 to 7.');
  await both(page, '/lab/quickselect middle pivot', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('qs-example-0').click();
  await page.getByTestId('qs-list').fill('7 2.5 9');
  await expect(page.getByTestId('qs-error')).toHaveText('"2.5" is not a whole number. Use values such as 7, −3 or 12. Showing the last answer that worked.');
  await expect(page.getByTestId('qs-answer')).toContainText('The 4th smallest of 7 values is 5.');
  await page.getByTestId('qs-list').fill('7');
  await expect(page.getByTestId('qs-error')).toHaveText('Type 2 to 10 whole numbers separated by commas or spaces, such as 7 2 9 4. Showing the last answer that worked.');
  await page.getByTestId('qs-list').fill('7 1000 9 4');
  await expect(page.getByTestId('qs-error')).toHaveText('Keep every value between −99 and 999. Showing the last answer that worked.');
  await page.getByTestId('qs-list').fill('5 5 2 5 1');
  await expect(page.getByTestId('qs-error')).toHaveCount(0);
  await expect(page.getByTestId('qs-answer')).toHaveText('The 4th smallest of 5 values is 5. Quickselect with the last value as pivot found it in 3 partitions and 8 comparisons; the worst case for 5 values is 10.');
  await page.getByTestId('qs-k').fill('6');
  await expect(page.getByTestId('qs-error')).toHaveText('Type k as a whole number from 1 to 5 (the list has 5 values). Showing the last answer that worked.');
  await expect(page.getByTestId('qs-answer')).toContainText('The 4th smallest of 5 values is 5.');
  await both(page, '/lab/quickselect with error', findings);
  await page.getByTestId('qs-k').fill('3');
  await expect(page.getByTestId('qs-answer')).toHaveText('The 3rd smallest of 5 values is 5. Quickselect with the last value as pivot found it in 2 partitions and 7 comparisons; the worst case for 5 values is 10.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=quickselect&seed=7');
  const set = practiceSet(7, 5, ['quickselect']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Quickselect: k-th smallest');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
