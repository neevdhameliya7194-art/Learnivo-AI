import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The directional derivative lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Directional derivative lab: gradient, unit vector, level curve, stationary point, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('steepest');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 821');
  await page.getByTestId('lab-directional').click();
  await expect(page).toHaveURL(/\/lab\/dirderiv$/);

  await expect(page.getByTestId('dd-f')).toHaveText('f(x, y) = x² + y²');
  await expect(page.getByTestId('dd-answer')).toHaveText('At (1, 2), ∇f = (2, 4) and the directional derivative along (3, 4) is 4.4: f rises that way. The steepest rise is 4.472 per unit distance, along ∇f.');
  await expect(page.getByTestId('dd-step-0')).toHaveText('f_x = 2x = 2 and f_y = 2y = 4 at (1, 2).');
  await expect(page.getByTestId('dd-step-2')).toHaveText('Unit vector: û = (3, 4) / 5 = (0.6, 0.8).');
  await expect(page.getByTestId('dd-step-3')).toHaveText('D_û f = ∇f · û = (2)(0.6) + (4)(0.8) = 4.4.');
  await expect(page.getByTestId('dd-step-4')).toHaveText('Angle between ∇f and û: θ = 10.3°, and |∇f| cos θ = 4.4 again.');
  await expect(page.getByTestId('dd-step-5')).toHaveText('Tangent plane at (1, 2): z = 5 + 2(x − 1) + 4(y − 2).');
  await expect(page.getByTestId('dd-dirs')).toHaveText('Steepest rise: along (0.4472, 0.8944) at 4.472. Steepest fall: along (−0.4472, −0.8944) at −4.472. No change: along ±(−0.8944, 0.4472), the tangent to the level curve.');
  await expect(page.getByTestId('dd-compare')).toContainText('cos θ = 0.9839 of the way along, so you get 98.39% of the steepest rate.');
  await both(page, '/lab/dirderiv bowl', findings);

  await page.getByTestId('dd-example-1').click();
  await expect(page.getByTestId('dd-answer')).toHaveText('At (3, 4), ∇f = (6, 8) and the directional derivative along (−4, 3) is 0: that way runs along the level curve, so f does not change at first. The steepest rise is 10 per unit distance, along ∇f.');
  await page.getByTestId('dd-example-2').click();
  await expect(page.getByTestId('dd-f')).toHaveText('f(x, y) = x² − y²');
  await expect(page.getByTestId('dd-answer')).toHaveText('At (1, 2), ∇f = (2, −4) and the directional derivative along (0, 1) is −4: f falls that way. The steepest rise is 4.472 per unit distance, along ∇f.');
  await expect(page.getByTestId('dd-compare')).toContainText('so you get 89.44% of the steepest rate, downhill.');
  await both(page, '/lab/dirderiv saddle', findings);

  await page.getByTestId('dd-example-4').click();
  await expect(page.getByTestId('dd-answer')).toHaveText('At (2, 3), ∇f = (0, 0): a stationary point, so the directional derivative is 0 in every direction.');
  await expect(page.getByTestId('dd-dirs')).toHaveCount(0);
  await expect(page.getByTestId('dd-compare')).toHaveText('At a stationary point the surface is level to first order, so no direction goes up or down.');
  await both(page, '/lab/dirderiv stationary', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('dd-dir').fill('0, 0');
  await expect(page.getByTestId('dd-error')).toHaveText('The direction cannot be (0, 0): that points nowhere. Showing the last answer that worked.');
  await expect(page.getByTestId('dd-answer')).toContainText('a stationary point');
  await page.getByTestId('dd-dir').fill('1, 0');
  await page.getByTestId('dd-point').fill('3, 3');
  await expect(page.getByTestId('dd-error')).toHaveCount(0);
  await expect(page.getByTestId('dd-answer')).toHaveText('At (3, 3), ∇f = (2, 0) and the directional derivative along (1, 0) is 2: f rises that way. The steepest rise is 2 per unit distance, along ∇f.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dirderiv&seed=7');
  const set = practiceSet(7, 5, ['dirderiv']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Directional derivative and gradient');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
