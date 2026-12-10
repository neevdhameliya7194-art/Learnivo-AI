import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The interpolation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('interpolation lab: Newton table, Lagrange terms, lower degree, extrapolation, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('divided differences');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 121');
  await page.getByTestId('lab-interpolation').click();
  await expect(page).toHaveURL(/\/lab\/interpolation$/);

  await expect(page.getByTestId('interp-answer')).toHaveText('P(5/2) = 125/8 ≈ 15.625');
  await expect(page.getByTestId('interp-poly')).toHaveText('P(x) = x^3 (degree 3)');
  await expect(page.getByTestId('interp-newton')).toHaveText('P(x) = 1 + 7(x − 1) + 6(x − 1)(x − 2) + (x − 1)(x − 2)(x − 3)');
  await expect(page.getByTestId('interp-lagrange')).toHaveCount(4);
  await expect(page.getByTestId('interp-note')).toHaveText(['The x values are equally spaced (h = 1), so the Newton forward or backward difference formula would give the same polynomial.']);
  await expect(page.getByTestId('interp-table')).toContainText('37');
  await both(page, '/lab/interpolation cubes', findings);

  await page.getByTestId('interp-example-1').click();
  await expect(page.getByTestId('interp-answer')).toHaveText('P(2) = 21');
  await expect(page.getByTestId('interp-poly')).toHaveText('P(x) = 8x^2 − 6x + 1 (degree 2)');
  await expect(page.getByTestId('interp-newton')).toHaveText('P(x) = 1 + 2x + 8x(x − 1)');
  await expect(page.getByTestId('interp-lagrange').first()).toHaveText('L0 = (2 − 1)(2 − 3) / (0 − 1)(0 − 3) = -1 / 3 = -1/3');
  await expect(page.getByTestId('interp-value')).toHaveText('P(2) = 1 × (-1/3) + 3 × 1 + 55 × 1/3 = 21');
  await expect(page.getByTestId('interp-note')).toHaveCount(0);
  await both(page, '/lab/interpolation unequal', findings);

  await page.getByTestId('interp-example-2').click();
  await expect(page.getByTestId('interp-answer')).toHaveText('P(3) = 7');
  await expect(page.getByTestId('interp-poly')).toHaveText('P(x) = 2x + 1 (degree 1)');
  await page.getByTestId('interp-example-3').click();
  await expect(page.getByTestId('interp-answer')).toHaveText('P(10) = 20');
  await expect(page.getByTestId('interp-note')).toHaveCount(3);
  await expect(page.getByTestId('interp-note').nth(1)).toContainText('this is extrapolation');

  // Mistakes keep the last answer.
  await page.getByTestId('interp-points').fill('1, 2\n1, 5');
  await expect(page.getByTestId('interp-error')).toContainText('x = 1 is given twice.');
  await expect(page.getByTestId('interp-answer')).toHaveText('P(10) = 20');
  await page.getByTestId('interp-points').fill('0, 0\n1, 1\n2, 4');
  await page.getByTestId('interp-x').fill('abc');
  await expect(page.getByTestId('interp-error')).toContainText('Type the x to find, as a number like 2.5 or 5/2.');
  await page.getByTestId('interp-x').fill('1/2');
  await expect(page.getByTestId('interp-error')).toHaveCount(0);
  await expect(page.getByTestId('interp-answer')).toHaveText('P(1/2) = 1/4 ≈ 0.25');
  await expect(page.getByTestId('interp-poly')).toHaveText('P(x) = x^2 (degree 2)');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=interp&seed=7');
  const set = practiceSet(7, 5, ['interp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Interpolation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
