import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The maths lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('maths lab: linear equations in exact fractions, inverse and determinant', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-linear').filter({ hasText: 'Linear equations' }).click();
  await expect(page).toHaveURL(/\/lab\/linear$/);

  await expect(page.getByTestId('lin-kind')).toHaveText('One solution');
  await expect(page.getByTestId('lin-solution')).toHaveText(['x = 2', 'y = 3', 'z = -1']);
  await expect(page.getByTestId('lin-step').first()).toHaveText('1. R1 → R1 ÷ 2 (make the pivot 1)');
  await expect(page.getByTestId('lin-step').nth(1)).toContainText('R2 → R2 + 3R1, R3 → R3 + 2R1');
  await both(page, '/lab/linear', findings);

  await page.getByTestId('lin-example-1').click();
  await expect(page.getByTestId('lin-kind')).toHaveText('No solution');
  await expect(page.getByTestId('lin-reason')).toContainText('A row reads 0 = 2, which is impossible');
  await page.getByTestId('lin-example-2').click();
  await expect(page.getByTestId('lin-kind')).toHaveText('Infinitely many solutions');
  await expect(page.getByTestId('lin-solution')).toHaveText(['x = 4 − 2t', 'y = t (free)', 'z = 1']);

  // The augmented matrix typed as numbers; a mistake keeps the last valid answer.
  await page.getByTestId('lin-input').fill('1 2 5\n3 4 6');
  await expect(page.getByTestId('lin-solution')).toHaveText(['x = -4', 'y = 9/2']);
  await page.getByTestId('lin-input').fill('1 2 5\n3 4');
  await expect(page.getByText('Every row must have the same number of values.')).toBeVisible();
  await expect(page.getByTestId('lin-solution')).toHaveText(['x = -4', 'y = 9/2']);

  await page.getByTestId('lin-mode-inverse').click();
  await expect(page.getByTestId('inv-det')).toHaveText('Determinant = 10');
  await expect(page.getByTestId('inv-matrix')).toContainText('3/5');
  await expect(page.getByTestId('inv-matrix')).toContainText('-7/10');
  await page.getByTestId('inv-input').fill('1 2\n2 4');
  await expect(page.getByTestId('inv-det')).toHaveText('Determinant = 0');
  await expect(page.getByText('No inverse (singular matrix)')).toBeVisible();
  await both(page, '/lab/linear inverse', findings);
  expect(findings).toEqual([]);
});

test('maths lab: roots, integration and a differential equation', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-numerical').click();
  await expect(page).toHaveURL(/\/lab\/numerical$/);

  // Newton–Raphson on x³ − 2x − 5 from 2.
  await expect(page.getByTestId('nm-root')).toHaveText('Root ≈ 2.094551');
  await expect(page.getByTestId('nm-derivative')).toHaveText('f′(x) = 3x^2 - 2');
  await expect(page.getByTestId('nm-table')).toContainText('2.094568');
  await both(page, '/lab/numerical roots', findings);
  await page.getByTestId('nm-root-bisection').click();
  await expect(page.getByTestId('nm-root')).toContainText('Root ≈ 2.094');
  await expect(page.getByTestId('nm-table')).toContainText('5.625');
  await page.getByTestId('nm-a').fill('0');
  await page.getByTestId('nm-b').fill('1');
  await expect(page.getByTestId('nm-error')).toContainText('f(a) and f(b) must have opposite signs, but f(0) = -5 and f(1) = -6');
  await page.getByTestId('nm-f').fill('x^2 - ');
  await expect(page.getByText('The expression ends too early.')).toBeVisible();
  await page.getByTestId('nm-f').fill('x^2 - 2');
  await page.getByTestId('nm-root-secant').click();
  await page.getByTestId('nm-a').fill('1');
  await page.getByTestId('nm-b').fill('2');
  await expect(page.getByTestId('nm-root')).toHaveText('Root ≈ 1.414214');

  // Integration: the textbook ∫₀⁶ dx/(1 + x²).
  await page.getByTestId('nm-mode-integral').click();
  await expect(page.getByTestId('nm-integral')).toHaveText('∫ ≈ 1.366173');
  await expect(page.getByTestId('nm-step').first()).toHaveText('h = (b − a) / n = (6 − 0) / 6 = 1.');
  await expect(page.getByTestId('nm-reference')).toContainText('a very fine grid gives 1.405648');
  await page.getByTestId('nm-int-trapezoidal').click();
  await expect(page.getByTestId('nm-integral')).toHaveText('∫ ≈ 1.410799');
  await page.getByTestId('nm-int-simpson38').click();
  await expect(page.getByTestId('nm-integral')).toHaveText('∫ ≈ 1.357081');
  await page.getByTestId('nm-n').fill('4');
  await expect(page.getByTestId('nm-error')).toContainText('divisible by 3; 4 is not');
  await page.getByTestId('nm-n').fill('6');
  await both(page, '/lab/numerical integral', findings);

  // y′ = x + y, y(0) = 1.
  await page.getByTestId('nm-mode-ode').click();
  await expect(page.getByTestId('nm-ode-result')).toHaveText('y(0.2) ≈ 1.242805');
  await expect(page.getByTestId('nm-table')).toContainText('0.1105');
  await page.getByTestId('nm-ode-euler').click();
  await expect(page.getByTestId('nm-ode-result')).toHaveText('y(0.2) ≈ 1.22');
  await page.getByTestId('nm-ode-heun').click();
  await expect(page.getByTestId('nm-ode-result')).toHaveText('y(0.2) ≈ 1.24205');
  await page.getByTestId('nm-h').fill('0.3');
  await expect(page.getByTestId('nm-error')).toContainText('must be a whole number of steps');
  await page.getByTestId('nm-h').fill('0.1');
  await both(page, '/lab/numerical ode', findings);
  expect(findings).toEqual([]);
});
