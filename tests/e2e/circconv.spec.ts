import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The circular convolution lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Circular convolution lab: wrap-round, zero padding, concentric circles, circulant matrix, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('circulant');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 489');
  await page.getByTestId('lab-circular').click();
  await expect(page).toHaveURL(/\/lab\/circconv$/);

  await expect(page.getByTestId('cc-answer')).toHaveText('N = 4: y = x ⊛ h = {8, 7, 6, 9}. The linear convolution has L + M − 1 = 4 + 3 − 1 = 6 samples, {1, 3, 6, 9, 7, 4}; with N = 4 < 6, the last 2 samples wrap round and add to the first 2 (time aliasing). Use N ≥ 6 to get the linear result.');
  await expect(page.getByTestId('cc-term')).toHaveText('y[0] = 1×1 + 3×1 + 4×1 = 8');
  await expect(page.getByTestId('cc-wraps')).toHaveText('Time aliasing: linear sample 4 (7) adds to y[0]; linear sample 5 (4) adds to y[1].');
  await page.getByTestId('cc-pick-1').click();
  await expect(page.getByTestId('cc-term')).toHaveText('y[1] = 1×1 + 2×1 + 4×1 = 7');
  await both(page, '/lab/circconv wrap', findings);

  await page.getByTestId('cc-example-1').click();
  await expect(page.getByTestId('cc-answer')).toHaveText('N = 6: y = x ⊛ h = {1, 3, 6, 9, 7, 4}. The linear convolution has L + M − 1 = 4 + 3 − 1 = 6 samples, {1, 3, 6, 9, 7, 4}; since N ≥ 6, the circular result is the linear result: no time aliasing.');
  await expect(page.getByTestId('cc-wraps')).toHaveText('No sample wraps round: N is at least L + M − 1.');
  await page.getByTestId('cc-example-2').click();
  await expect(page.getByTestId('cc-answer')).toHaveText('N = 4: y = x ⊛ h = {14, 16, 14, 16}. The linear convolution has L + M − 1 = 4 + 4 − 1 = 7 samples, {2, 5, 10, 16, 12, 11, 4}; with N = 4 < 7, the last 3 samples wrap round and add to the first 3 (time aliasing). Use N ≥ 7 to get the linear result.');
  await page.getByTestId('cc-example-3').click();
  await expect(page.getByTestId('cc-answer')).toContainText('N = 3: y = x ⊛ h = {5, −7, 4}.');
  await page.getByTestId('cc-pick-1').click();
  await expect(page.getByTestId('cc-term')).toHaveText('y[1] = (−1)×3 + 2×(−2) = −7');
  await page.getByTestId('cc-example-4').click();
  await expect(page.getByTestId('cc-answer')).toContainText('{1, 3, 6, 9, 7, 4, 0, 0}');
  await expect(page.getByTestId('cc-matrix')).toContainText('= y');
  await both(page, '/lab/circconv padded', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cc-example-0').click();
  await page.getByTestId('cc-n').fill('2');
  await expect(page.getByTestId('cc-error')).toHaveText('N is a whole number from 4 (the longer sequence) to 24. Showing the last answer that worked.');
  await expect(page.getByTestId('cc-answer')).toContainText('N = 4: y = x ⊛ h = {8, 7, 6, 9}.');
  await page.getByTestId('cc-n').fill('5');
  await expect(page.getByTestId('cc-error')).toHaveCount(0);
  await expect(page.getByTestId('cc-answer')).toHaveText('N = 5: y = x ⊛ h = {5, 3, 6, 9, 7}. The linear convolution has L + M − 1 = 4 + 3 − 1 = 6 samples, {1, 3, 6, 9, 7, 4}; with N = 5 < 6, the last sample wraps round and adds to y[0] (time aliasing). Use N ≥ 6 to get the linear result.');
  await page.getByTestId('cc-x').fill('1 2 x');
  await expect(page.getByTestId('cc-error')).toHaveText('Type x[n] as 1 to 12 numbers separated by spaces or commas, each between −1000 and 1000. Showing the last answer that worked.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=circconv&seed=7');
  const set = practiceSet(7, 5, ['circconv']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Circular convolution');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
