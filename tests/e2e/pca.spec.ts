import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The PCA lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('PCA lab: covariance, eigenvalues, scaling, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('pca');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 384');
  await page.getByTestId('lab-principal').click();
  await expect(page).toHaveURL(/\/lab\/pca$/);

  await expect(page.getByTestId('pc-answer')).toHaveText('PC1 points along (0.6779, 0.7352) and explains 96.32% of the variance (λ1 = 1.284, λ2 = 0.04908).');
  await expect(page.getByTestId('pc-angle')).toHaveText('PC1 is 47.32° above the x axis. Keeping PC1 alone turns each point into one number, its score.');
  await expect(page.getByTestId('pc-line-1')).toHaveText('Covariance matrix (÷ n − 1 = 9): [[0.6166, 0.6154], [0.6154, 0.7166]].');
  await expect(page.getByTestId('pc-line-3')).toHaveText('Check: λ1 + λ2 = 1.333 = trace, and λ1 × λ2 = 0.06302 = determinant.');
  await expect(page.getByTestId('pc-table')).toContainText('0.828');
  await both(page, '/lab/pca tutorial set', findings);

  // Different units: raw covariance against the correlation matrix.
  await page.getByTestId('pc-example-2').click();
  await expect(page.getByTestId('pc-answer')).toHaveText('PC1 points along (0.7071, 0.7071) and explains 99.65% of the variance (λ1 = 1.993, λ2 = 0.007036).');
  await expect(page.getByTestId('pc-line-0')).toHaveText('Mean = (168.8, 64.83). Standard deviations sx = 14.06, sy = 10.5; each axis is divided by its own.');
  await page.getByTestId('pc-scale-off').click();
  await expect(page.getByTestId('pc-answer')).toHaveText('PC1 points along (0.802, 0.5974) and explains 99.68% of the variance (λ1 = 306.9, λ2 = 0.9953).');
  await both(page, '/lab/pca height and mass', findings);

  await page.getByTestId('pc-example-1').click();
  await expect(page.getByTestId('pc-line-2')).toHaveText('λ = (2.5 + 2.623)/2 ± √(((2.5 − 2.623)/2)² + (−2.55)²) = 2.561 ± 2.551, so λ1 = 5.112 and λ2 = 0.01076.');
  await page.getByTestId('pc-example-3').click();
  await expect(page.getByTestId('pc-answer')).toHaveText('λ1 = λ2 = 1.333: the covariance matrix spreads equally in every direction, so no single principal direction exists.');

  // Mistakes keep the last answer.
  await page.getByTestId('pc-points').fill('1, 2; 1, 2; 1, 2');
  await expect(page.getByTestId('pc-error')).toContainText('All the points are the same, so there is no spread to analyse.');
  await expect(page.getByTestId('pc-answer')).toContainText('λ1 = λ2 = 1.333');
  await page.getByTestId('pc-points').fill('0, 0; 2, 0; 4, 0');
  await expect(page.getByTestId('pc-error')).toHaveCount(0);
  await expect(page.getByTestId('pc-answer')).toHaveText('PC1 points along (1, 0) and explains 100% of the variance (λ1 = 4, λ2 = 0).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pca&seed=7');
  const set = practiceSet(7, 5, ['pca']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Principal component analysis');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
