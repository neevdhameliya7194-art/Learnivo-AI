import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The power method lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Power method lab: iterations, a negative eigenvalue, a failing case, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dominant eigenvalue');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 391');
  await page.getByTestId('lab-dominant').click();
  await expect(page).toHaveURL(/\/lab\/powermethod$/);

  await expect(page.getByTestId('pw-answer')).toHaveText('Dominant eigenvalue ≈ 5.372 after 6 iterations, eigenvector ≈ (0.4574, 1).');
  await expect(page.getByTestId('pw-rayleigh')).toHaveText('Rayleigh quotient xᵀAx / xᵀx of the last vector: 5.372.');
  await expect(page.getByTestId('lab-note')).toHaveText('Iteration 1: y = A·x = (3, 7). Largest component λ = 7, so x = y / 7 = (0.4286, 1).');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Iteration 2: y = A·x = (2.429, 5.286). Largest component λ = 5.286, so x = y / 5.286 = (0.4595, 1). λ changed by 1.714, x by at most 0.03089.');
  await expect(page.getByTestId('pw-table')).toContainText('(0.4574, 1)');
  await both(page, '/lab/powermethod 2x2', findings);

  await page.getByTestId('pw-example-1').click();
  await expect(page.getByTestId('pw-answer')).toHaveText('Dominant eigenvalue ≈ 25.18 after 5 iterations, eigenvector ≈ (1, 0.04508, 0.06854).');
  await page.getByTestId('pw-example-2').click();
  await expect(page.getByTestId('pw-answer')).toHaveText('Dominant eigenvalue ≈ −5 after 13 iterations, eigenvector ≈ (1, −0.000007829).');
  await page.getByTestId('pw-example-3').click();
  await expect(page.getByTestId('pw-answer')).toHaveText('Not settled after 10 iterations: the last estimate is 1 (change 0). Allow more iterations; if the vector keeps flipping, the two largest eigenvalues are equal in size.');
  await both(page, '/lab/powermethod not settled', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pw-start').fill('0 0');
  await expect(page.getByTestId('pw-error')).toContainText('The starting vector cannot be all zeros.');
  await expect(page.getByTestId('pw-answer')).toContainText('Not settled after 10 iterations');
  await page.getByTestId('pw-matrix').fill('2 1\n1 2');
  await page.getByTestId('pw-start').fill('');
  await expect(page.getByTestId('pw-error')).toHaveCount(0);
  await expect(page.getByTestId('pw-answer')).toHaveText('Dominant eigenvalue ≈ 3 after 2 iterations, eigenvector ≈ (1, 1).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=power&seed=7');
  const set = practiceSet(7, 5, ['power']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Power method');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
