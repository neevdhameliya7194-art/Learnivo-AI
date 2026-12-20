import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The maxima and minima lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Maxima and minima lab: second-derivative test, Lagrange multiplier, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('saddle');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 426');
  await page.getByTestId('lab-maxima').click();
  await expect(page).toHaveURL(/\/lab\/extrema$/);

  await expect(page.getByTestId('ex-f')).toHaveText('f(x, y) = x² + y² − 4x − 6y + 13');
  await expect(page.getByTestId('ex-answer')).toHaveText('Minimum f = 0 at (2, 3): rt − s² = 4 > 0 and r = 2 > 0. On x + y = 1, minimum f = 8 at (0, 1) with λ = −4.');
  await expect(page.getByTestId('ex-partials')).toHaveText('f_x = 2x − 4 = 0 and f_y = 2y − 6 = 0');
  await expect(page.getByTestId('ex-test')).toHaveText('r = f_xx = 2, s = f_xy = 0, t = f_yy = 2, rt − s² = 4');
  await expect(page.getByTestId('ex-lagrange')).toHaveText('Lagrange: f_x = λp, f_y = λq and x + y = 1. Bordered Hessian |0 p q; p r s; q s t| = −4 < 0, so a minimum.');
  await both(page, '/lab/extrema bowl', findings);

  await page.getByTestId('ex-example-1').click();
  await expect(page.getByTestId('ex-answer')).toHaveText('Saddle point at (1, 1) with f = −5: rt − s² = −5 < 0, so it is neither a maximum nor a minimum.');
  await expect(page.getByTestId('ex-lagrange')).toHaveCount(0);
  await page.getByTestId('ex-example-3').click();
  await expect(page.getByTestId('ex-answer')).toHaveText('Saddle point at (0, 0) with f = 0: rt − s² = −1 < 0, so it is neither a maximum nor a minimum. On x + y = 10, maximum f = 25 at (5, 5) with λ = 5.');
  await both(page, '/lab/extrema largest xy', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ex-coef').fill('1, 2, 3');
  await expect(page.getByTestId('ex-error')).toContainText('Type six numbers a, b, c, d, e, g');
  await expect(page.getByTestId('ex-answer')).toContainText('maximum f = 25 at (5, 5)');
  await page.getByTestId('ex-coef').fill('-1, 1, -1, 3, 0, 0');
  await page.getByTestId('ex-line').fill('');
  await expect(page.getByTestId('ex-error')).toHaveCount(0);
  await expect(page.getByTestId('ex-answer')).toHaveText('Maximum f = 3 at (2, 1): rt − s² = 3 > 0 and r = −2 < 0.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=extrema&seed=7');
  const set = practiceSet(7, 5, ['extrema']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Maxima and minima of f(x, y)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
