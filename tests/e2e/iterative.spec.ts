import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Jacobi and Gauss–Seidel lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Jacobi and Gauss–Seidel lab: iterations, divergence, reordering, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('seidel');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 421');
  await page.getByTestId('lab-jacobi').click();
  await expect(page).toHaveURL(/\/lab\/iterative$/);

  await expect(page.getByTestId('iter-answer')).toHaveText('x = 1, y = 1, z = 1 (Gauss–Seidel 4 iterations, Jacobi 6 iterations)');
  await expect(page.getByTestId('iter-formula-0')).toHaveText('x = (12 − y − z) / 10');
  await expect(page.getByTestId('iter-dominance')).toContainText('Strictly diagonally dominant');
  await expect(page.getByTestId('iter-exact')).toHaveText('Exact solution by elimination: x = 1, y = 1, z = 1');
  await expect(page.getByTestId('iter-table-title')).toHaveText('Gauss–Seidel: settled after 4 iterations');
  await expect(page.getByTestId('iter-k-1')).toHaveText('11.21.080.9721.2');
  await page.getByTestId('iter-method-jacobi').click();
  await expect(page.getByTestId('iter-table-title')).toHaveText('Jacobi: settled after 6 iterations');
  await expect(page.getByTestId('iter-k-1')).toHaveText('11.21.21.21.2');
  await expect(page.getByTestId('iter-k-6')).toHaveText('60.99990.99990.99990.000384');
  await both(page, '/lab/iterative 10x', findings);

  await page.getByTestId('iter-example-1').click();
  await expect(page.getByTestId('iter-answer')).toHaveText('x = 1, y = −1, z = 1 (Gauss–Seidel 4 iterations, Jacobi 6 iterations)');
  await expect(page.getByTestId('iter-formula-1')).toHaveText('y = (−18 − 3x + z) / 20');

  await page.getByTestId('iter-example-2').click();
  await expect(page.getByTestId('iter-answer')).toHaveText('Neither method settles: Jacobi diverges, Gauss–Seidel diverges');
  await expect(page.getByTestId('iter-dominance')).toHaveText('Not strictly diagonally dominant in equation 1 and 2: convergence is not guaranteed. Reordering the equations often helps.');
  await expect(page.getByTestId('iter-exact')).toHaveText('Exact solution by elimination: x = 1, y = 2');
  await page.getByTestId('iter-method-seidel').click();
  await expect(page.getByTestId('iter-k-1')).toHaveText('17−2222');
  await both(page, '/lab/iterative diverges', findings);

  await page.getByTestId('iter-example-3').click();
  await expect(page.getByTestId('iter-answer')).toHaveText('x = 1, y = 2 (Gauss–Seidel 5 iterations, Jacobi 8 iterations)');
  await expect(page.getByTestId('iter-k-2')).toHaveText('21.0421.9860.4583');
  await page.getByTestId('iter-tol').fill('0.00001');
  await expect(page.getByTestId('iter-answer')).toHaveText('x = 1, y = 2 (Gauss–Seidel 7 iterations, Jacobi 11 iterations)');

  // Mistakes keep the last answer.
  await page.getByTestId('iter-row-1').fill('1 0 7');
  await expect(page.getByTestId('iter-error')).toHaveText('The coefficient of y in equation 2 is 0, so y cannot be found from it. Reorder the equations so every diagonal coefficient is non-zero. Showing the last answer that worked.');
  await expect(page.getByTestId('iter-answer')).toHaveText('x = 1, y = 2 (Gauss–Seidel 7 iterations, Jacobi 11 iterations)');
  await page.getByTestId('iter-row-1').fill('1 3');
  await expect(page.getByTestId('iter-error')).toContainText('Equation 2 has 2 numbers;');
  await page.getByTestId('iter-row-1').fill('1 3 7');
  await page.getByTestId('iter-tol').fill('0');
  await expect(page.getByTestId('iter-error')).toContainText('Use a tolerance between 0.00000001 and 1.');
  await page.getByTestId('iter-tol').fill('0.001');
  await expect(page.getByTestId('iter-error')).toHaveCount(0);
  await expect(page.getByTestId('iter-answer')).toHaveText('x = 1, y = 2 (Gauss–Seidel 5 iterations, Jacobi 8 iterations)');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=iterative&seed=7');
  const set = practiceSet(7, 5, ['iterative']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Jacobi and Gauss–Seidel');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
