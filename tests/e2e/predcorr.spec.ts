import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The predictor–corrector lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Predictor–corrector lab: Adams and Milne, error estimates, repeated correction, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('milne');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 507');
  await page.getByTestId('lab-predictor–corrector').click();
  await expect(page).toHaveURL(/\/lab\/predcorr$/);

  await expect(page.getByTestId('pc-answer')).toHaveText('Adams–Bashforth–Moulton for y′ = x + y, y(0) = 1, h = 0.1: y₁, y₂, y₃ by Runge–Kutta, then 1 predict-and-correct step. y(0.4) ≈ 1.583649 (predicted 1.58364, corrected once; estimated error 6.2 × 10⁻⁷). Exact 1.583649, so the true error is −3.1 × 10⁻⁷.');
  await expect(page.getByTestId('pc-formulas')).toHaveText('Predictor: yₙ₊₁ = yₙ + h/24 · (55fₙ − 59fₙ₋₁ + 37fₙ₋₂ − 9fₙ₋₃). Corrector: yₙ₊₁ = yₙ + h/24 · (9fₙ₊₁ + 19fₙ − 5fₙ₋₁ + fₙ₋₂). Error of the corrected value ≈ 19/270 · |corrected − predicted|.');
  await expect(page.getByTestId('pc-table')).toContainText('1.110342');
  await expect(page.getByTestId('pc-table')).toContainText('P–C');
  await expect(page.getByTestId('pc-check')).toHaveText('The largest estimated error is 6.2 × 10⁻⁷. If that is more than you can accept, halve h and work again.');
  await both(page, '/lab/predcorr Adams', findings);

  await page.getByTestId('pc-method-milne').click();
  await expect(page.getByTestId('pc-answer')).toHaveText('Milne for y′ = x + y, y(0) = 1, h = 0.1: y₁, y₂, y₃ by Runge–Kutta, then 1 predict-and-correct step. y(0.4) ≈ 1.583649 (predicted 1.583642, corrected once; estimated error 2.5 × 10⁻⁷). Exact 1.583649, so the true error is −4.3 × 10⁻⁷.');
  await expect(page.getByTestId('pc-check')).toHaveText('Predicted and corrected values agree to six decimal places at every step, so the step size is small enough.');
  await expect(page.getByTestId('pc-formulas')).toContainText('Error of the corrected value ≈ |corrected − predicted| / 29.');

  await page.getByTestId('pc-example-2').click();
  await expect(page.getByTestId('pc-answer')).toHaveText('Milne for y′ = x − y^2, y(0) = 1, h = 0.2: y₁, y₂, y₃ by Runge–Kutta, then 2 predict-and-correct steps. y(1) ≈ 0.833395 (predicted 0.834351, corrected 2 times; estimated error 3.7 × 10⁻⁵).');
  await expect(page.getByTestId('pc-table')).toContainText('corr 2');
  await expect(page.getByTestId('pc-table')).toContainText('0.783499');
  await page.getByTestId('pc-example-3').click();
  await expect(page.getByTestId('pc-answer')).toContainText('y(0.6) ≈ 5.302756 (predicted 5.139084, corrected once; estimated error 0.012). Exact 5.331855, so the true error is −0.029.');
  await expect(page.getByTestId('pc-check')).toHaveText('The largest estimated error is 0.012. If that is more than you can accept, halve h and work again.');
  await both(page, '/lab/predcorr large error', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pc-steps').fill('3');
  await expect(page.getByTestId('pc-error')).toHaveText('The number of steps is a whole number from 4 to 30: three starting steps and at least one predict-and-correct step. Showing the last answer that worked.');
  await expect(page.getByTestId('pc-answer')).toContainText('y(0.6) ≈ 5.302756');
  await page.getByTestId('pc-f').fill('x + z');
  await expect(page.getByTestId('pc-error')).toContainText('f(x, y): "z" is not known.');
  await page.getByTestId('pc-example-0').click();
  await page.getByTestId('pc-h').fill('0.05');
  await page.getByTestId('pc-steps').fill('8');
  await expect(page.getByTestId('pc-error')).toHaveCount(0);
  await expect(page.getByTestId('pc-answer')).toContainText('then 5 predict-and-correct steps. y(0.4) ≈ 1.583649');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=predcorr&seed=7');
  const set = practiceSet(7, 5, ['predcorr']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Predictor–corrector methods');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
