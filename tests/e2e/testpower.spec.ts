import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Power of a test lab: errors, tails, sample size, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('type ii errors');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 701');
  await page.getByTestId('lab-type').click();
  await expect(page).toHaveURL(/\/lab\/testpower$/);

  await expect(page.getByTestId('tp-answer')).toHaveText('Power 0.6387: with 36 values the test finds the difference in 63.87% of the samples. For 80% it needs 56.');
  await expect(page.getByTestId('tp-se')).toHaveText('Standard error: σ/√n = 6/√36 = 1.');
  await expect(page.getByTestId('tp-region')).toHaveText('The test rejects H₀ for x̄ > 51.65 (z = 1.645).');
  await expect(page.getByTestId('tp-beta')).toHaveText('The real mean is 52. The chance that x̄ does not get there is β = 0.3613, so the power is 1 − β = 0.6387.');
  await both(page, '/lab/testpower right-tailed', findings);
  await page.getByTestId('tp-alpha-1').click();
  await expect(page.getByTestId('tp-region')).toContainText('(z = 2.326)');

  await page.getByTestId('tp-example-1').click();
  await expect(page.getByTestId('tp-answer')).toContainText('Power 0.8074: with 50 values');
  await expect(page.getByTestId('tp-region')).toHaveText('The test rejects H₀ for x̄ < 95.84 or x̄ > 104.16 (z = 1.96).');
  await both(page, '/lab/testpower two-tailed', findings);
  await page.getByTestId('tp-example-2').click();
  await expect(page.getByTestId('tp-answer')).toContainText('For 90% it needs 326.');
  await expect(page.getByTestId('tp-table')).toContainText('326');
  await page.getByTestId('tp-example-3').click();
  await expect(page.getByTestId('tp-answer')).toHaveText('Power 0.0001337. This test looks only for a larger mean, so it cannot find a mean of 48.');
  await both(page, '/lab/testpower wrong side', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('tp-mu1').fill('50');
  await expect(page.getByTestId('tp-error')).toHaveText('The real mean equals the mean of H₀. Then there is no difference to find. Showing the last answer that worked.');
  await expect(page.getByTestId('tp-answer')).toContainText('Power 0.0001337.');
  await page.getByTestId('tp-mu1').fill('53');
  await expect(page.getByTestId('tp-error')).toHaveCount(0);
  await expect(page.getByTestId('tp-answer')).toContainText('For 80% it needs 25.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=testpower&seed=7');
  const set = practiceSet(7, 5, ['testpower']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Power of a test');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
