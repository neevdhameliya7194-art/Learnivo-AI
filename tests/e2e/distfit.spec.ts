import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The distribution-fitting lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Fitting binomial and Poisson lab: parameter, expected frequencies, chi-square, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('goodness-of-fit');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 537');
  await page.getByTestId('lab-fitting').click();
  await expect(page).toHaveURL(/\/lab\/distfit$/);

  await expect(page.getByTestId('df-answer')).toHaveText('Poisson fit with λ = 0.61: χ² = 0.06278 on 1 degree of freedom is not above the 5% critical value 3.841, so the Poisson model fits the data.');
  await expect(page.getByTestId('df-summary')).toHaveText('N = 200, mean 0.61, λ = 0.61; variance 0.6079 in the data against 0.61 in the model.');
  await expect(page.getByTestId('df-table')).toContainText('108.7');
  await expect(page.getByTestId('df-table')).toContainText('≥ 4');
  await expect(page.getByTestId('df-groups')).toContainText('≥ 2');
  await expect(page.getByTestId('df-line-3')).toHaveText('Classes pooled so every expected frequency is at least 5: 0, 1, ≥ 2.');
  await both(page, '/lab/distfit Poisson', findings);

  await page.getByTestId('df-example-1').click();
  await expect(page.getByTestId('df-answer')).toHaveText('Binomial fit with n = 5, p = 0.568: χ² = 3.998 on 3 degrees of freedom is not above the 5% critical value 7.815, so the binomial model fits the data.');
  await expect(page.getByTestId('df-line-1')).toHaveText('n = 5 (the largest x), so p = x̄ / n = 2.84 / 5 = 0.568 and q = 1 − p = 0.432.');
  await page.getByTestId('df-alpha-10').click();
  await expect(page.getByTestId('df-answer')).toContainText('is not above the 10% critical value 6.251');
  await both(page, '/lab/distfit binomial', findings);

  await page.getByTestId('df-example-3').click();
  await expect(page.getByTestId('df-answer')).toContainText('is above the 5% critical value 9.488, so the Poisson model does not fit the data.');
  await page.getByTestId('df-example-0').click();
  await page.getByTestId('df-model-binomial').click();
  await expect(page.getByTestId('df-answer')).toContainText('Binomial fit with n = 4, p = 0.1525');

  // Mistakes keep the last answer.
  await page.getByTestId('df-freq').fill('3 x 2');
  await expect(page.getByTestId('df-error')).toHaveText('"x" is not a whole number of 0 or more. Frequencies are counts. Showing the last answer that worked.');
  await expect(page.getByTestId('df-answer')).toContainText('Binomial fit with n = 4, p = 0.1525');
  await page.getByTestId('df-freq').fill('5 0 0');
  await expect(page.getByTestId('df-error')).toContainText('Every observation is at x = 0, so the fitted p would be 0.');
  await page.getByTestId('df-freq').fill('3 4 2');
  await page.getByTestId('df-model-poisson').click();
  await expect(page.getByTestId('df-error')).toHaveCount(0);
  await expect(page.getByTestId('df-answer')).toHaveText('Poisson fit with λ = 0.8889. After pooling classes so each expects at least 5, only 1 group is left, too few for a chi-square test (degrees of freedom = groups − 2).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=distfit&seed=7');
  const set = practiceSet(7, 5, ['distfit']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Fitting binomial and Poisson');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
