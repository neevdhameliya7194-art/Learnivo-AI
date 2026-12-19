import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The regression lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Regression lab: coefficients, R², residuals, a sign flip, an exact plane, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('multiple regression');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 409');
  await page.getByTestId('lab-regression').click();
  await expect(page).toHaveURL(/\/lab\/mreg$/);

  await expect(page.getByTestId('mr-answer')).toHaveText('ŷ = 3.7 + 1.575x₁ + 1.225x₂, R² = 0.9999. At x₁ = 7, x₂ = 3: ŷ = 18.4.');
  await expect(page.getByTestId('mr-fit')).toHaveText('Adjusted R² = 0.9998, standard error s = 0.09129 on 3 degrees of freedom.');
  await expect(page.getByTestId('lab-note')).toHaveText('Point 1: x₁ = 2, x₂ = 1, y = 8. Fitted ŷ = 8.075, residual y − ŷ = −0.075.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Point 2: x₁ = 3, x₂ = 2, y = 11. Fitted ŷ = 10.88, residual y − ŷ = 0.125.');
  await expect(page.getByTestId('mr-normal-1')).toHaveText('Σx₁y = b₀Σx₁ + b₁Σx₁² + b₂Σx₁x₂:  603 = 33b₀ + 219b₁ + 111b₂');
  await expect(page.getByTestId('mr-step-1')).toHaveText('Centred sums: S₁₁ = 37.5, S₂₂ = 10.83, S₁₂ = 17.5, S₁y = 80.5, S₂y = 40.83; D = S₁₁S₂₂ − S₁₂² = 100.');
  await expect(page.getByTestId('mr-corr')).toHaveText('r(x₁, y) = 0.9885, r(x₂, y) = 0.9329, r(x₁, x₂) = 0.8682.');
  await expect(page.getByTestId('mr-flip')).toHaveText('Each coefficient has the same sign as its simple correlation with y.');
  await both(page, '/lab/mreg advertising', findings);

  await page.getByTestId('mr-example-1').click();
  await expect(page.getByTestId('mr-answer')).toHaveText('ŷ = 10 + 2x₁ + 0.5x₂, R² = 1.');
  await expect(page.getByTestId('mr-fit')).toHaveText('Adjusted R² = 1, standard error s = 0 on 2 degrees of freedom.');

  await page.getByTestId('mr-example-2').click();
  await expect(page.getByTestId('mr-answer')).toHaveText('ŷ = 29.86 + 4.1x₁ + 1.332x₂, R² = 0.9984. At x₁ = 9, x₂ = 6: ŷ = 74.75.');
  await expect(page.getByTestId('mr-corr')).toHaveText('r(x₁, y) = 0.9956, r(x₂, y) = −0.7764, r(x₁, x₂) = −0.8275.');
  await expect(page.getByTestId('mr-flip')).toContainText('A coefficient has the opposite sign to its simple correlation with y');
  await both(page, '/lab/mreg sign flip', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mr-x2').fill('4 8 10 14 16 20 22');
  await expect(page.getByTestId('mr-error')).toHaveText('x₁ and x₂ are collinear (x₂ is an exact straight-line function of x₁), so the normal equations have no unique solution. Showing the last answer that worked.');
  await expect(page.getByTestId('mr-answer')).toContainText('ŷ = 29.86 + 4.1x₁ + 1.332x₂');
  await page.getByTestId('mr-x2').fill('8 7 6 7 5 6 4');
  await page.getByTestId('mr-at').fill('7');
  await expect(page.getByTestId('mr-error')).toHaveText('Type the point to predict at as two numbers, x₁ and x₂, such as 7, 3 (or leave it empty). Showing the last answer that worked.');
  await page.getByTestId('mr-at').fill('');
  await expect(page.getByTestId('mr-error')).toHaveCount(0);
  await expect(page.getByTestId('mr-answer')).toHaveText('ŷ = 29.86 + 4.1x₁ + 1.332x₂, R² = 0.9984.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mreg&seed=7');
  const set = practiceSet(7, 5, ['mreg']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Multiple regression');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
