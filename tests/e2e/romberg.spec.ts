import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Romberg integration lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Romberg integration lab: triangle, trapezoids, error estimate, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('romberg');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 512');
  await page.getByTestId('lab-romberg').click();
  await expect(page).toHaveURL(/\/lab\/romberg$/);

  await expect(page.getByTestId('rom-answer')).toHaveText('∫ f(x) dx from 0 to 1 ≈ 0.693147 (Romberg R(3,3) from 9 function values; the trapezoidal rule with the same 8 strips gives 0.694122).');
  await expect(page.getByTestId('rom-estimate')).toHaveText('Error estimate |R(3,3) − R(3,2)| = 4.24e−7.');
  await expect(page.getByTestId('rom-line-0')).toHaveText('R(0,0) = (b − a)/2 · (f(a) + f(b)) = 1/2 · (1.000000 + 0.500000) = 0.750000');
  await expect(page.getByTestId('rom-line-2')).toHaveText('R(1,1) = R(1,0) + (R(1,0) − R(0,0))/3 = 0.708333 + (0.708333 − 0.750000)/3 = 0.694444');
  await expect(page.getByTestId('lab-note')).toHaveText('Row 0: 1 strip of width 1; trapezoidal rule R(0,0) = 0.750000, best in this row R(0,0) = 0.750000.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Row 1: 2 strips of width 0.5; trapezoidal rule R(1,0) = 0.708333, best in this row R(1,1) = 0.694444.');
  await expect(page.getByTestId('rom-table')).toContainText('0.693175');
  await both(page, '/lab/romberg ln 2', findings);

  await page.getByTestId('rom-example-1').click();
  await expect(page.getByTestId('rom-answer')).toHaveText('∫ f(x) dx from 0 to 3.142 ≈ 2.000000 (Romberg R(4,4) from 17 function values; the trapezoidal rule with the same 16 strips gives 1.993570).');
  await both(page, '/lab/romberg sin', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rom-a').fill('4');
  await expect(page.getByTestId('rom-error')).toContainText('The lower limit must be less than the upper limit.');
  await expect(page.getByTestId('rom-answer')).toContainText('≈ 2.000000');
  await page.getByTestId('rom-f').fill('x^2');
  await page.getByTestId('rom-a').fill('0');
  await page.getByTestId('rom-b').fill('3');
  await page.getByTestId('rom-levels').fill('9');
  await expect(page.getByTestId('rom-error')).toContainText('Use 1 to 6 levels of halving (a whole number).');
  await page.getByTestId('rom-levels').fill('2');
  await expect(page.getByTestId('rom-error')).toHaveCount(0);
  await expect(page.getByTestId('rom-answer')).toHaveText('∫ f(x) dx from 0 to 3 ≈ 9.000000 (Romberg R(2,2) from 5 function values; the trapezoidal rule with the same 4 strips gives 9.281250).');
  await expect(page.getByTestId('rom-estimate')).toHaveText('Error estimate |R(2,2) − R(2,1)| = 0.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=romberg&seed=7');
  const set = practiceSet(7, 5, ['romberg']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Romberg integration');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
