import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The t-test lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test("Student's t-test lab: one-sample, pooled, Welch, paired, mistakes and practice", async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('welch');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 443');
  await page.getByTestId('lab-student').click();
  await expect(page).toHaveURL(/\/lab\/ttest$/);

  await expect(page.getByTestId('tt-answer')).toHaveText('t = 3.32 with 9 df: reject H₀ at 5%');
  await expect(page.getByTestId('tt-line-se')).toHaveText('Standard error: s/√n = 0.04/√10 = 0.01265');
  await expect(page.getByTestId('tt-line-crit')).toHaveText('Critical value t(0.025, 9 df) = 2.262: reject H₀ when |t| > 2.262.');
  await expect(page.getByTestId('tt-line-p')).toHaveText('p-value: 2 × P(T > 3.32) with 9 df = 0.0089');
  await expect(page.getByTestId('tt-line-ci')).toHaveText('95% confidence interval for the mean: x̄ ± 2.262 × SE = 0.742 ± 0.02861 = (0.7134, 0.7706)');
  await both(page, '/lab/ttest one sample', findings);

  await page.getByTestId('tt-example-1').click();
  await expect(page.getByTestId('tt-answer')).toHaveText('t = 2.608 with 20 df: reject H₀ at 5%');
  await expect(page.getByTestId('tt-line-pool')).toHaveText('Pooled variance: s_p² = ((n₁ − 1)s₁² + (n₂ − 1)s₂²)/(n₁ + n₂ − 2) = (11 × 16 + 9 × 25)/20 = 20.05, so s_p = 4.478');
  await page.getByTestId('tt-example-2').click();
  await expect(page.getByTestId('tt-answer')).toHaveText('t = 1.477 with 8.867 df: do not reject H₀ at 5%');
  await expect(page.getByTestId('tt-line-crit')).toHaveText('Critical value t(0.025, 8.867 df) = 2.267: reject H₀ when |t| > 2.267.');
  await page.getByTestId('tt-example-3').click();
  await expect(page.getByTestId('tt-answer')).toHaveText('t = 3.273 with 5 df: reject H₀ at 5%');
  await expect(page.getByTestId('tt-line-data')).toHaveText('Differences d = second − first: 3, 4, 2, 3, −1, 4. Mean d̄ = 2.5, standard deviation s_d = √(Σ(d − d̄)²/(n − 1)) = 1.871');
  await expect(page.getByTestId('tt-line-crit')).toHaveText('Critical value t(0.05, 5 df) = 2.015: reject H₀ when t > 2.015.');
  await both(page, '/lab/ttest paired', findings);
  // A 1% test of the same differences: no longer significant (t(0.01, 5) = 3.365).
  await page.getByTestId('tt-alpha-1').click();
  await expect(page.getByTestId('tt-answer')).toHaveText('t = 3.273 with 5 df: do not reject H₀ at 1%');
  await page.getByTestId('tt-alpha-10').click();
  await page.getByTestId('tt-tail-two').click();
  await expect(page.getByTestId('tt-answer')).toHaveText('t = 3.273 with 5 df: reject H₀ at 10%');

  // Mistakes keep the last answer.
  await page.getByTestId('tt-second').fill('75 79 70');
  await expect(page.getByTestId('tt-error')).toContainText('Each subject needs two measurements: there are 6 first and 3 second values.');
  await expect(page.getByTestId('tt-answer')).toHaveText('t = 3.273 with 5 df: reject H₀ at 10%');
  await page.getByTestId('tt-kind-one').click();
  await page.getByTestId('tt-mean1').fill('52');
  await page.getByTestId('tt-sd1').fill('6');
  await page.getByTestId('tt-n1').fill('1');
  await expect(page.getByTestId('tt-error')).toContainText('The size of the sample must be a whole number, 2 or more.');
  await page.getByTestId('tt-n1').fill('16');
  await page.getByTestId('tt-mu0').fill('50');
  await expect(page.getByTestId('tt-error')).toHaveCount(0);
  await expect(page.getByTestId('tt-answer')).toHaveText('t = 1.333 with 15 df: do not reject H₀ at 10%');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ttest&seed=7');
  const set = practiceSet(7, 5, ['ttest']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText("Student's t-test");
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
