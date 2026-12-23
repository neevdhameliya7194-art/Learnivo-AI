import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The histogram lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Histogram lab: equi-width and equi-depth estimates, equality, ranges, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('equi-depth');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 588');
  await page.getByTestId('lab-histogram').click();
  await expect(page).toHaveURL(/\/lab\/histsel$/);

  await expect(page.getByTestId('hg-answer')).toHaveText('A ≤ 15 is true for 16 of the 30 rows (selectivity 0.5333). Estimates: catalogue only 4.021, equi-width 13, equi-depth 15 (with 5 buckets). Closest: equi-depth, off by 1 row.');
  await expect(page.getByTestId('hg-width')).toContainText('3–21');
  await expect(page.getByTestId('hg-depth')).toContainText('13–18');
  await expect(page.getByTestId('hg-catalogue')).toHaveText('Catalogue only (N = 30, V(A) = 25, min 3, max 99): N × 13 of the 97 whole numbers from 3 to 99 = 4.021 rows.');
  await both(page, '/lab/histsel skewed', findings);

  await page.getByTestId('hg-example-1').click();
  await expect(page.getByTestId('hg-answer')).toHaveText('A = 10 is true for 3 of the 30 rows (selectivity 0.1). Estimates: catalogue only 1.2, equi-width 1, equi-depth 2 (with 5 buckets). Closest: equi-depth, off by 1 row.');
  await expect(page.getByTestId('hg-catalogue')).toContainText('N / V(A) = 30 / 25 = 1.2 rows.');
  await page.getByTestId('hg-example-2').click();
  await expect(page.getByTestId('hg-answer')).toContainText('30 ≤ A ≤ 60 is true for 5 of the 30 rows (selectivity 0.1667). Estimates: catalogue only 9.588, equi-width 4.737, equi-depth 4.871');
  await both(page, '/lab/histsel range', findings);
  await page.getByTestId('hg-example-3').click();
  await expect(page.getByTestId('hg-answer')).toContainText('equi-width 8.938, equi-depth 12.86 (with 3 buckets). Closest: equi-depth, off by 3.143 rows.');

  // Another comparison chosen by chip.
  await page.getByTestId('hg-example-0').click();
  await page.getByTestId('hg-op-gt').click();
  await page.getByTestId('hg-c').fill('40');
  await expect(page.getByTestId('hg-answer')).toHaveText('A > 40 is true for 8 of the 30 rows (selectivity 0.2667). Estimates: catalogue only 18.25, equi-width 8, equi-depth 7.714 (with 5 buckets). The equi-width estimate is exact here.');

  // Mistakes keep the last answer.
  await page.getByTestId('hg-buckets').fill('12');
  await expect(page.getByTestId('hg-error')).toHaveText('The number of buckets is a whole number from 2 to 10. Showing the last answer that worked.');
  await expect(page.getByTestId('hg-answer')).toContainText('A > 40 is true for 8 of the 30 rows');
  await page.getByTestId('hg-buckets').fill('5');
  await page.getByTestId('hg-values').fill('4 4 4');
  await expect(page.getByTestId('hg-error')).toHaveText('Every value is the same, so there is nothing to divide into buckets. Use at least two different values. Showing the last answer that worked.');
  await page.getByTestId('hg-op-between').click();
  await page.getByTestId('hg-values').fill('1 2 3 4 5 6 7 8 9 10');
  await page.getByTestId('hg-c').fill('8');
  await page.getByTestId('hg-d').fill('3');
  await expect(page.getByTestId('hg-error')).toHaveText('The upper end of the range must not be below the lower end. Showing the last answer that worked.');
  await page.getByTestId('hg-d').fill('9');
  await expect(page.getByTestId('hg-error')).toHaveCount(0);
  await expect(page.getByTestId('hg-answer')).toContainText('8 ≤ A ≤ 9 is true for 2 of the 10 rows (selectivity 0.2).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=histsel&seed=7');
  const set = practiceSet(7, 5, ['histsel']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Histogram estimates');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
