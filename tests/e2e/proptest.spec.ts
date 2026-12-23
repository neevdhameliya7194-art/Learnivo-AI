import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The proportion test lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Proportion test lab: z, exact p-value, interval, sample size, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('binomial p-value');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 588');
  await page.getByTestId('lab-test').click();
  await expect(page).toHaveURL(/\/lab\/proptest$/);

  await expect(page.getByTestId('pt-answer')).toHaveText('p̂ = 0.14, z = 2.667, p-value = 0.0038: reject H₀ at 5%.');
  await expect(page.getByTestId('pt-line').nth(5)).toHaveText('Exact binomial p-value = 0.0066, which gives the same decision');
  await both(page, '/lab/proptest right-tailed', findings);

  await page.getByTestId('pt-example-1').click();
  await expect(page.getByTestId('pt-answer')).toHaveText('p̂ = 0.6, z = 2, p-value = 0.0455: reject H₀ at 5%.');
  await expect(page.getByTestId('pt-line').nth(7)).toHaveText('Sample size for a margin of ±0.03 at 95%: n = z²p(1 − p)/E² = 1025 using p̂, 1068 using the safe guess p = 0.5 (round up)');
  await page.getByTestId('pt-alpha-1').click();
  await expect(page.getByTestId('pt-answer')).toHaveText('p̂ = 0.6, z = 2, p-value = 0.0455: do not reject H₀ at 1%.');
  await expect(page.getByTestId('pt-line').nth(6)).toHaveText('99% confidence interval for p: p̂ ± 2.576 × √(p̂(1 − p̂)/n) = (0.4738, 0.7262)');

  await page.getByTestId('pt-example-2').click();
  await expect(page.getByTestId('pt-line').nth(4)).toHaveText('Careful: np₀ = 1 and n(1 − p₀) = 9; one is under 5, so the normal approximation is poor. Trust the exact binomial p-value');
  await expect(page.getByTestId('pt-line').nth(5)).toHaveText('Exact binomial p-value = 0.0702, so the exact test would not reject H₀: the two decisions differ');
  await both(page, '/lab/proptest small sample', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pt-x').fill('12');
  await expect(page.getByTestId('pt-error')).toContainText('Enter the number of successes x as a whole number from 0 to n (10). Showing the last answer that worked.');
  await expect(page.getByTestId('pt-answer')).toHaveText('p̂ = 0.3, z = 2.108, p-value = 0.0175: reject H₀ at 5%.');
  await page.getByTestId('pt-x').fill('3');
  await expect(page.getByTestId('pt-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=proptest&seed=7');
  const set = practiceSet(7, 5, ['proptest']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Test for a proportion');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
