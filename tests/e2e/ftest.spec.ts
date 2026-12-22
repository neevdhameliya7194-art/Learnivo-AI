import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The F-test lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('F-test lab: raw data, n and s, tails, α, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('f-test');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 535');
  await page.getByTestId('lab-f-test').click();
  await expect(page).toHaveURL(/\/lab\/ftest$/);

  await expect(page.getByTestId('ft-answer')).toHaveText('F = 10 with (4, 4) df, p = 0.0466: reject H0 at α = 0.05, the variances differ.');
  await expect(page.getByTestId('ft-data')).toHaveText('Sample 1: n = 5, mean = 27.2, s² = Σ(x − x̄)² ÷ (n − 1) = 3.7. Sample 2: n = 5, mean = 27, s² = Σ(x − x̄)² ÷ (n − 1) = 37');
  await expect(page.getByTestId('ft-f')).toHaveText('F = s2² ÷ s1² = 37 ÷ 3.7 = 10 (larger variance on top), with (4, 4) degrees of freedom');
  await expect(page.getByTestId('ft-crit')).toHaveText('Critical value F(α/2 = 0.025; 4, 4) = 9.605');
  await expect(page.getByTestId('ft-ci')).toHaveText('95% confidence interval for σ1² ÷ σ2²: 0.01041 to 0.9605 (does not contain 1)');
  await both(page, '/lab/ftest raw data', findings);

  await page.getByTestId('ft-alpha-0.01').click();
  await expect(page.getByTestId('ft-answer')).toHaveText('F = 10 with (4, 4) df, p = 0.0466: do not reject H0 at α = 0.01.');
  await expect(page.getByTestId('ft-crit')).toHaveText('Critical value F(α/2 = 0.005; 4, 4) = 23.15');

  await page.getByTestId('ft-example-1').click();
  await expect(page.getByTestId('ft-answer')).toHaveText('F = 1.538 with (8, 7) df, p = 0.2920: do not reject H0 at α = 0.05.');
  await expect(page.getByTestId('ft-crit')).toHaveText('Critical value F(α = 0.05; 8, 7) = 3.726');
  await expect(page.getByTestId('ft-p')).toHaveText('p-value = P(F > 1.538) = 0.2920');
  await both(page, '/lab/ftest summary', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ft-n2').fill('1');
  await expect(page.getByTestId('ft-error')).toHaveText('n2 must be a whole number, at least 2. Showing the last answer that worked.');
  await expect(page.getByTestId('ft-answer')).toHaveText('F = 1.538 with (8, 7) df, p = 0.2920: do not reject H0 at α = 0.05.');
  await page.getByTestId('ft-n2').fill('8');
  await expect(page.getByTestId('ft-error')).toHaveCount(0);
  await page.getByTestId('ft-example-2').click();
  await expect(page.getByTestId('ft-answer')).toHaveText('F = 1.081 with (5, 6) df, p = 0.9097: do not reject H0 at α = 0.1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ftest&seed=7');
  const set = practiceSet(7, 5, ['ftest']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('F-test for two variances');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
