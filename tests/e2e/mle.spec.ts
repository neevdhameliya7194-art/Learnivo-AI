import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The maximum likelihood lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Maximum likelihood lab: five models, the log-likelihood peak, intervals, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('likelihood estimation');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 501');
  await page.getByTestId('lab-maximum').click();
  await expect(page).toHaveURL(/\/lab\/mle$/);

  await expect(page.getByTestId('mle-answer')).toHaveText('Poisson λ from 8 values: the MLE is λ = 2, log-likelihood −13.06. Standard error 0.5, so an approximate 95% interval is 1.02 to 2.98.');
  await expect(page.getByTestId('mle-working')).toHaveText('n = 8, Σx = 16, x̄ = 2. dℓ/dλ = Σx/λ − n = 0 gives the MLE λ = Σx/n = 16/8.');
  await expect(page.getByTestId('mle-table')).toContainText('top');
  await both(page, '/lab/mle Poisson', findings);

  await page.getByTestId('mle-example-3').click();
  await expect(page.getByTestId('mle-answer')).toHaveText('Normal μ (and σ) from 6 values: the MLEs are μ = 167.3 and σ = 5.706, log-likelihood −18.96. Standard error 2.329, so an approximate 95% interval is 162.8 to 171.9.');
  await expect(page.getByTestId('mle-working')).toContainText('the MLE of σ² is biased low.');

  await page.getByTestId('mle-example-4').click();
  await expect(page.getByTestId('mle-answer')).toHaveText('Uniform on [0, θ] from 5 values: the MLE is θ = 3.1, log-likelihood −5.657. The likelihood has no turning point here, so there is no standard-error formula.');
  await expect(page.getByTestId('mle-table')).toContainText('−∞');
  await both(page, '/lab/mle uniform', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mle-model-bernoulli').click();
  await expect(page.getByTestId('mle-error')).toContainText('Bernoulli data are 0 (failure) or 1 (success).');
  await expect(page.getByTestId('mle-answer')).toContainText('the MLE is θ = 3.1');
  await page.getByTestId('mle-model-exponential').click();
  await expect(page.getByTestId('mle-error')).toHaveCount(0);
  await page.getByTestId('mle-example-2').click();
  await expect(page.getByTestId('mle-answer')).toHaveText('Exponential λ from 5 values: the MLE is λ = 0.5556, log-likelihood −7.939. Standard error 0.2485, so an approximate 95% interval is 0.06859 to 1.043.');
  await page.getByTestId('mle-model-poisson').click();
  await page.getByTestId('mle-data').fill('2 0 3 1 4 2 1 3 5');
  await expect(page.getByTestId('mle-answer')).toHaveText('Poisson λ from 9 values: the MLE is λ = 2.333, log-likelihood −16.14. Standard error 0.5092, so an approximate 95% interval is 1.335 to 3.331.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mle&seed=7');
  const set = practiceSet(7, 5, ['mle']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Maximum likelihood estimates');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
