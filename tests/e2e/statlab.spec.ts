import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// These labs are fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('statistics lab: data summary with working, correlation and regression', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-statistics').click();
  await expect(page).toHaveURL(/\/lab\/statistics$/);

  await expect(page.getByTestId('st-mean')).toHaveText('5');
  await expect(page.getByTestId('st-median')).toHaveText('4.5');
  await expect(page.getByTestId('st-mode')).toHaveText('4');
  await expect(page.getByTestId('st-sd-pop')).toHaveText('2');
  await expect(page.getByTestId('st-sd-sample')).toHaveText('2.1381');
  await expect(page.getByTestId('st-quartiles')).toHaveText('4, 6');
  await expect(page.getByTestId('st-step').nth(1)).toHaveText('2. Mean = Σx ÷ n = 40 ÷ 8 = 5.');
  await both(page, '/lab/statistics summary', findings);

  // A mistake is named and the last valid answer stays.
  await page.getByTestId('st-data').fill('10, 20, thirty');
  await expect(page.getByText('"thirty" is not a number.')).toBeVisible();
  await expect(page.getByTestId('st-mean')).toHaveText('5');
  await page.getByTestId('st-data').fill('9 1 5 3 7');
  await expect(page.getByTestId('st-median')).toHaveText('5');
  await expect(page.getByTestId('st-mode')).toHaveText('None');
  await expect(page.getByTestId('st-range')).toHaveText('8 (1 to 9)');

  await page.getByTestId('st-mode-regression').click();
  await expect(page.getByTestId('st-r')).toHaveText('r = 0.7746');
  await expect(page.getByTestId('st-y-on-x')).toHaveText('y = 2.2 + 0.6x');
  await expect(page.getByTestId('st-x-on-y')).toHaveText('x = -1 + 1y');
  await expect(page.getByTestId('st-strength')).toContainText('Moderate positive linear relationship.');
  await expect(page.getByTestId('st-predict')).toHaveText('y ≈ 2.2 + 0.6 × 6 = 5.8');
  await expect(page.getByTestId('st-extrapolate')).toContainText('6 is outside the data (1 to 5)');
  await page.getByTestId('st-at').fill('3');
  await expect(page.getByTestId('st-predict')).toHaveText('y ≈ 2.2 + 0.6 × 3 = 4');
  await expect(page.getByTestId('st-extrapolate')).toHaveCount(0);
  await expect(page.getByTestId('st-table')).toContainText('66');
  await both(page, '/lab/statistics regression', findings);
  await page.getByTestId('st-pairs').fill('1, 2\n3');
  await expect(page.getByText('Line 2 must be two numbers, x and y, but it is "3".')).toBeVisible();
  await page.getByTestId('st-pairs').fill('2, 1\n2, 5\n2, 9');
  await expect(page.getByTestId('st-r')).toHaveText('r = not defined');
  await expect(page.getByTestId('st-y-on-x')).toHaveText('Not defined: every x is the same');
  expect(findings).toEqual([]);
});

test('probability lab: binomial, Poisson, normal and Bayes’ theorem', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-probability').click();
  await expect(page).toHaveURL(/\/lab\/probability$/);

  await expect(page.getByTestId('pr-exactly')).toHaveText('P(X = 3) = 0.1172');
  await expect(page.getByTestId('pr-at-most')).toHaveText('P(X ≤ 3) = 0.1719');
  await expect(page.getByTestId('pr-at-least')).toHaveText('P(X ≥ 3) = 0.9453');
  await expect(page.getByTestId('pr-step').nth(1)).toHaveText('2. C(10, 3) = 120.');
  await expect(page.getByTestId('pr-moments')).toHaveText('Mean 5, variance 2.5, standard deviation 1.5811.');
  await both(page, '/lab/probability binomial', findings);
  await page.getByTestId('pr-k').fill('11');
  await expect(page.getByTestId('pr-error')).toHaveText('The number of successes k must be a whole number from 0 to n (10).');
  await expect(page.getByTestId('pr-exactly')).toHaveText('P(X = 3) = 0.1172');

  await page.getByTestId('pr-mode-poisson').click();
  await expect(page.getByTestId('pr-exactly')).toHaveText('P(X = 3) = 0.1804');
  await expect(page.getByTestId('pr-at-most')).toHaveText('P(X ≤ 3) = 0.8571');
  await page.getByTestId('pr-lambda').fill('0');
  await expect(page.getByTestId('pr-error')).toContainText('The mean λ must be above 0');

  await page.getByTestId('pr-mode-normal').click();
  await expect(page.getByTestId('pr-normal')).toHaveText('P(60 < X < 80) = 0.6827');
  await expect(page.getByTestId('pr-step').nth(1)).toHaveText('2. x = 60: z = (60 − 70) ÷ 10 = -1, and Φ(-1) = 0.1587.');
  await page.getByTestId('pr-a').fill('');
  await expect(page.getByTestId('pr-normal')).toHaveText('P(X < 80) = 0.8413');
  await page.getByTestId('pr-a').fill('90');
  await page.getByTestId('pr-b').fill('');
  await expect(page.getByTestId('pr-normal')).toHaveText('P(X > 90) = 0.0228');
  await page.getByTestId('pr-sigma').fill('0');
  await expect(page.getByTestId('pr-error')).toContainText('σ must be greater than 0');
  await page.getByTestId('pr-sigma').fill('10');
  await both(page, '/lab/probability normal', findings);

  await page.getByTestId('pr-mode-bayes').click();
  await expect(page.getByTestId('pr-posterior')).toHaveText(['P(Machine A | E) = 25/69 ≈ 0.3623', 'P(Machine B | E) = 28/69 ≈ 0.4058', 'P(Machine C | E) = 16/69 ≈ 0.2319']);
  await expect(page.getByTestId('pr-total')).toHaveText('P(E) = 69/2000 ≈ 0.0345');
  await both(page, '/lab/probability bayes', findings);
  await page.getByTestId('pr-h-prior-2').fill('30%');
  await expect(page.getByTestId('pr-error')).toHaveText('The probabilities of the cases must add up to 1, but they add up to 9/10 (0.9).');
  await expect(page.getByTestId('pr-posterior').first()).toHaveText('P(Machine A | E) = 25/69 ≈ 0.3623');
  await page.getByTestId('pr-bayes-example-1').click();
  await expect(page.getByTestId('pr-posterior').first()).toHaveText('P(Ill | E) = 1/6 ≈ 0.1667');
  expect(findings).toEqual([]);
});
