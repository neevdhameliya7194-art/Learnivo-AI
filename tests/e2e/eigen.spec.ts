import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The eigenvalue lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('eigenvalue lab: 2×2, 3×3, repeated, defective, complex, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('eigen');
  await page.getByTestId('lab-eigenvalues').click();
  await expect(page).toHaveURL(/\/lab\/eigen$/);

  await expect(page.getByTestId('eigen-answer')).toHaveText('λ = 3, 1');
  await expect(page.getByTestId('eigen-equation')).toHaveText('λ² − 4λ + 3 = 0');
  await expect(page.getByTestId('eigen-vector')).toHaveText(['λ = 3: v = (1, 1)', 'λ = 1: v = (1, −1)']);
  await expect(page.getByTestId('eigen-note').first()).toHaveText('Check: the eigenvalues add up to 4, the trace, and multiply to 3, the determinant.');
  await both(page, '/lab/eigen 2x2', findings);

  await page.getByTestId('eigen-example-1').click();
  await expect(page.getByTestId('eigen-answer')).toHaveText('λ = 3, 2, 1');
  await expect(page.getByTestId('eigen-equation')).toHaveText('λ³ − 6λ² + 11λ − 6 = 0');
  await expect(page.getByTestId('eigen-vector').first()).toHaveText('λ = 3: v = (1, −1, −2)');
  await both(page, '/lab/eigen 3x3', findings);

  await page.getByTestId('eigen-example-2').click();
  await expect(page.getByTestId('eigen-answer')).toHaveText('λ = 4, 1 (2 times)');
  await page.getByTestId('eigen-example-3').click();
  await expect(page.getByTestId('eigen-answer')).toHaveText('λ = 2 (2 times)');
  await expect(page.getByTestId('eigen-note')).toContainText(['cannot be diagonalised']);
  await page.getByTestId('eigen-example-4').click();
  await expect(page.getByTestId('eigen-answer')).toHaveText('λ = i, −i');
  await expect(page.getByTestId('eigen-vector').first()).toHaveText('λ = i: complex eigenvector, not shown');

  // A mistake keeps the last matrix.
  await page.getByTestId('eigen-matrix').fill('1 2; 3');
  await expect(page.getByTestId('eigen-error')).toContainText('must be square');
  await expect(page.getByTestId('eigen-answer')).toHaveText('λ = i, −i');
  await page.getByTestId('eigen-matrix').fill('1 2; 2 4');
  await expect(page.getByTestId('eigen-answer')).toHaveText('λ = 5, 0');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=eigen&seed=6');
  const set = practiceSet(6, 5, ['eigen']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Eigenvalues of a matrix');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
