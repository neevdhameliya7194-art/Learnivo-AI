import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The z-test lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('z-test lab: two-tailed and one-tailed tests, levels, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hypothesis');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 147');
  await page.getByTestId('lab-hypothesis').click();
  await expect(page).toHaveURL(/\/lab\/ztest$/);

  await expect(page.getByTestId('z-answer')).toHaveText("z = 2: reject H₀ at 5%");
  await expect(page.getByTestId('z-line-h')).toHaveText("H₀: μ = 50 against H₁: μ ≠ 50, at the 5% level of significance.");
  await expect(page.getByTestId('z-line-se')).toHaveText("Standard error: σ/√n = 6/√36 = 1");
  await expect(page.getByTestId('z-line-z')).toHaveText("Test statistic: z = (x̄ − μ₀)/(σ/√n) = (52 − 50)/1 = 2");
  await expect(page.getByTestId('z-line-crit')).toHaveText("Critical region for a two-tailed test at 5%: reject H₀ when |z| > 1.96.");
  await expect(page.getByTestId('z-line-p')).toHaveText("p-value: 2 × P(Z > 2) = 0.0455");
  await expect(page.getByTestId('z-line-ci')).toHaveText("95% confidence interval for the mean: x̄ ± 1.96 × σ/√n = 52 ± 1.96 = (50.04, 53.96)");
  await both(page, '/lab/ztest two-tailed', findings);

  await page.getByTestId('z-alpha-1').click();
  await expect(page.getByTestId('z-answer')).toHaveText("z = 2: do not reject H₀ at 1%");
  await expect(page.getByTestId('z-line-decision')).toHaveText("z = 2 is not in the critical region, so H₀ is not rejected: the sample does not give enough evidence at the 1% level that the mean is different from 50. This does not prove that H₀ is true.");
  await page.getByTestId('z-alpha-5').click();
  await page.getByTestId('z-tail-greater').click();
  await expect(page.getByTestId('z-line-p')).toHaveText("p-value: P(Z > 2) = 0.0228");
  await expect(page.getByTestId('z-answer')).toHaveText("z = 2: reject H₀ at 5%");
  await page.getByTestId('z-tail-less').click();
  await expect(page.getByTestId('z-answer')).toHaveText("z = 2: do not reject H₀ at 5%");
  await page.getByTestId('z-example-1').click();
  await expect(page.getByTestId('z-answer')).toHaveText("z = −2.5: reject H₀ at 1%");
  await expect(page.getByTestId('z-line-p')).toHaveText("p-value: P(Z < −2.5) = 0.0062");
  await expect(page.getByTestId('z-line-decision')).toHaveText("z = −2.5 is in the critical region, so H₀ is rejected: the sample gives evidence at the 1% level that the mean is less than 1600.");
  await both(page, '/lab/ztest left-tailed', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('z-n').fill("1");
  await expect(page.getByTestId('z-error')).toContainText("The sample size must be a whole number, 2 or more.");
  await expect(page.getByTestId('z-answer')).toHaveText("z = −2.5: reject H₀ at 1%");
  await page.getByTestId('z-n').fill("100");
  await page.getByTestId('z-sigma').fill("abc");
  await expect(page.getByTestId('z-error')).toContainText("\"abc\" is not a number (the standard deviation σ).");
  await page.getByTestId('z-sigma').fill("120");
  await expect(page.getByTestId('z-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ztest&seed=7');
  const set = practiceSet(7, 5, ['ztest']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('z-test statistic');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
