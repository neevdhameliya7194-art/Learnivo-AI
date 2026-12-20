import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Kadane lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test("Kadane's maximum subarray lab: extend or restart, best so far, prefix sums, mistakes and practice", async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('kadane');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 449');
  await page.getByTestId('lab-kadane').click();
  await expect(page).toHaveURL(/\/lab\/maxsub$/);

  await expect(page.getByTestId('ms-answer')).toHaveText("The largest sum is 6, from a[3..6] = 4, −1, 2, 1 (0-based). Kadane's scan looked at each of the 9 numbers once; trying all 45 subarrays gives the same sum.");
  await expect(page.getByTestId('lab-note')).toHaveText('1. a[0] = −2: the only subarray ending here is a[0] itself, so cur = −2. New best −2, a[0..0].');
  for (let k = 0; k < 3; k++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('4. a[3] = 4: the running sum −2 is negative and would only drag this down, so start again here: cur = 4. New best 4, a[3..3].');
  await expect(page.getByTestId('ms-state')).toHaveText('cur = 4, best = 4 (a[3..3])');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('9. a[8] = 4: the running sum 1 is not negative, so extend it: cur = 1 + 4 = 5 (a[3..8]). Best stays 6.');
  await both(page, '/lab/maxsub classic', findings);

  await page.getByTestId('ms-example-2').click();
  await expect(page.getByTestId('ms-answer')).toHaveText("The largest sum is 43, from a[7..10] = 18, 20, −7, 12 (0-based). Kadane's scan looked at each of the 16 numbers once; trying all 136 subarrays gives the same sum.");
  await page.getByTestId('ms-example-1').click();
  await expect(page.getByTestId('ms-answer')).toContainText('Every number is negative, so the best is the single largest one');
  await both(page, '/lab/maxsub all negative', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ms-array').fill('5 -9 x');
  await expect(page.getByTestId('ms-error')).toContainText('"x" is not a whole number.');
  await expect(page.getByTestId('ms-answer')).toContainText('The largest sum is −2');
  await page.getByTestId('ms-array').fill('5 -9 6 -2 3');
  await expect(page.getByTestId('ms-error')).toHaveCount(0);
  await expect(page.getByTestId('ms-answer')).toHaveText("The largest sum is 7, from a[2..4] = 6, −2, 3 (0-based). Kadane's scan looked at each of the 5 numbers once; trying all 15 subarrays gives the same sum.");

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=maxsub&seed=7');
  const set = practiceSet(7, 5, ['maxsub']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText("Kadane's maximum subarray");
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
