import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The ANOVA lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('ANOVA lab: three groups, no difference, two groups, unequal sizes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('anova');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 472');
  await page.getByTestId('lab-one-way').click();
  await expect(page).toHaveURL(/\/lab\/anova$/);

  await expect(page.getByTestId('anova-answer')).toHaveText('F = 9.265: reject H₀ at 5%');
  await expect(page.getByTestId('anova-line-means')).toHaveText('Group means: A = 30/6 = 5, B = 54/6 = 9, C = 60/6 = 10');
  await expect(page.getByTestId('anova-line-ssb')).toHaveText('Between groups: SSB = Σ nᵢ(x̄ᵢ − x̄)² = 6(5 − 8)² + 6(9 − 8)² + 6(10 − 8)² = 84');
  await expect(page.getByTestId('anova-line-ssw')).toHaveText('Within groups: SSW = Σ (x − x̄ᵢ)² in each group = 16 + 24 + 28 = 68');
  await expect(page.getByTestId('anova-line-crit')).toHaveText('Critical value at 5%: F(2, 15) = 3.682. Reject H₀ when F is larger.');
  await expect(page.getByTestId('anova-line-p')).toHaveText('p-value: P(F > 9.265) = 0.0024');
  await expect(page.getByTestId('anova-row-1')).toHaveText('Between842429.265');
  await expect(page.getByTestId('anova-row-2')).toHaveText('Within68154.533');
  await expect(page.getByTestId('anova-row-3')).toHaveText('Total15217');
  await both(page, '/lab/anova three groups', findings);

  // The level of significance changes the critical value only.
  await page.getByTestId('anova-alpha-1').click();
  await expect(page.getByTestId('anova-line-crit')).toHaveText('Critical value at 1%: F(2, 15) = 6.359. Reject H₀ when F is larger.');
  await expect(page.getByTestId('anova-answer')).toHaveText('F = 9.265: reject H₀ at 1%');

  await page.getByTestId('anova-example-1').click();
  await expect(page.getByTestId('anova-answer')).toHaveText('F = 0.8: do not reject H₀ at 5%');
  await expect(page.getByTestId('anova-line-ms')).toHaveText('Mean squares: MSB = SSB/(k − 1) = 4/3 = 1.333; MSW = SSW/(N − k) = 20/12 = 1.667');
  await expect(page.getByTestId('anova-line-p')).toHaveText('p-value: P(F > 0.8) = 0.5174');
  await page.getByTestId('anova-example-2').click();
  await expect(page.getByTestId('anova-answer')).toHaveText('F = 19.44: reject H₀ at 5%');
  await expect(page.getByTestId('anova-line-crit')).toHaveText('Critical value at 5%: F(1, 7) = 5.591. Reject H₀ when F is larger.');
  await page.getByTestId('anova-example-3').click();
  await expect(page.getByTestId('anova-answer')).toHaveText('F = 37.47: reject H₀ at 1%');
  await expect(page.getByTestId('anova-line-means')).toHaveText('Group means: A = 143/3 = 47.67, B = 282/5 = 56.4, C = 167/4 = 41.75');
  await expect(page.getByTestId('anova-line-p')).toHaveText('p-value: P(F > 37.47) is less than 0.0001');
  await both(page, '/lab/anova unequal sizes', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('anova-group-1').fill('55 6o');
  await expect(page.getByTestId('anova-error')).toHaveText('Group B: "6o" is not a number. Showing the last answer that worked.');
  await expect(page.getByTestId('anova-answer')).toHaveText('F = 37.47: reject H₀ at 1%');
  // While group B is still wrong, change the rest so the next state has no spread within groups.
  await page.getByTestId('anova-group-2').fill('');
  await page.getByTestId('anova-group-0').fill('5 5');
  await page.getByTestId('anova-group-1').fill('7 7');
  await expect(page.getByTestId('anova-error')).toContainText('Every value inside each group is the same');
  await expect(page.getByTestId('anova-answer')).toHaveText('F = 37.47: reject H₀ at 1%');
  await page.getByTestId('anova-group-1').fill('6 8');
  await expect(page.getByTestId('anova-error')).toHaveCount(0);
  await expect(page.getByTestId('anova-answer')).toHaveText('F = 4: do not reject H₀ at 1%');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=anova&seed=7');
  const set = practiceSet(7, 5, ['anova']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('One-way ANOVA');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
