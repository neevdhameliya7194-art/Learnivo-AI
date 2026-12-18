import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The distributions lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('More distributions lab: geometric, hypergeometric, exponential, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hypergeometric');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 369');
  await page.getByTestId('lab-more').click();
  await expect(page).toHaveURL(/\/lab\/moredist$/);

  await expect(page.getByTestId('md-answer')).toHaveText('P(X ≤ 3) = 0.488 for the geometric distribution with p = 0.2; mean 5, variance 20.');
  await expect(page.getByTestId('md-line').nth(1)).toHaveText('P(X ≤ 3) = 1 − (1 − p)^3 = 1 − 0.8^3 = 0.488 (the first 3 trials are not all failures)');
  await both(page, '/lab/moredist geometric', findings);

  await page.getByTestId('md-example-1').click();
  await expect(page.getByTestId('md-answer')).toHaveText('P(X = 2) = 0.2167 for the hypergeometric distribution with N = 20, K = 5, n = 4; mean 1, variance 0.6316.');
  await expect(page.getByTestId('md-line').nth(1)).toHaveText('P(X = 2) = C(5, 2) × C(15, 2) ÷ C(20, 4) = 10 × 105 ÷ 4845 = 0.2167');
  await page.getByTestId('md-query-le').click();
  await page.getByTestId('md-a').fill('1');
  await expect(page.getByTestId('md-answer')).toContainText('P(X ≤ 1) = 0.7513');

  await page.getByTestId('md-example-2').click();
  await expect(page.getByTestId('md-answer')).toHaveText('P(1 ≤ X ≤ 3) = 0.3834 for the exponential distribution with λ = 0.5; mean 2, variance 4.');
  await expect(page.getByText('Area = P(1 ≤ X ≤ 3)', { exact: true })).toBeVisible();
  await both(page, '/lab/moredist exponential', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('md-query-eq').click();
  await expect(page.getByTestId('md-error')).toContainText('For a continuous distribution P(X = a) is 0; choose ≤, ≥ or between.');
  await expect(page.getByTestId('md-answer')).toContainText('P(1 ≤ X ≤ 3) = 0.3834');
  await page.getByTestId('md-query-ge').click();
  await page.getByTestId('md-a').fill('2');
  await expect(page.getByTestId('md-error')).toHaveCount(0);
  await expect(page.getByTestId('md-answer')).toHaveText('P(X ≥ 2) = 0.3679 for the exponential distribution with λ = 0.5; mean 2, variance 4.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=moredist&seed=7');
  const set = practiceSet(7, 5, ['moredist']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Geometric, hypergeometric and exponential');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
