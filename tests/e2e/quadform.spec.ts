import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The quadratic forms lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Quadratic forms lab: eigenvalues, canonical form, nature, Sylvester, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('signature');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 491');
  await page.getByTestId('lab-quadratic').click();
  await expect(page).toHaveURL(/\/lab\/quadform$/);

  await expect(page.getByTestId('qf-answer')).toHaveText('The form is positive semidefinite: eigenvalues 15, 3, 0, canonical form 15y₁² + 3y₂², rank 2, index 2, signature 2.');
  await expect(page.getByTestId('qf-step-4')).toHaveText('Leading principal minors: D₁ = 8, D₂ = 20, D₃ = 0: a leading minor is 0, so these minors alone cannot decide; the eigenvalues do.');
  await expect(page.getByTestId('qf-matrix')).toContainText('−6');
  await expect(page.getByTestId('lab-note')).toHaveText('λ₁ = 15 with unit eigenvector (0.6667, −0.6667, 0.3333): along it Q = 15 × (distance)², so it adds a positive term to the canonical form.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('λ₃ = 0 with unit eigenvector (0.3333, 0.6667, 0.6667): along it Q = 0 × (distance)², so it adds nothing, a zero term to the canonical form.');
  await both(page, '/lab/quadform 3 variables', findings);

  await page.getByTestId('qf-example-1').click();
  await expect(page.getByTestId('qf-answer')).toHaveText('The form is positive definite: eigenvalues 6, 3, 2, canonical form 6y₁² + 3y₂² + 2y₃², rank 3, index 3, signature 3.');
  await expect(page.getByTestId('qf-step-4')).toHaveText("Leading principal minors: D₁ = 3, D₂ = 14, D₃ = 36: all positive, so the form is positive definite (Sylvester's test).");

  await page.getByTestId('qf-example-2').click();
  await expect(page.getByTestId('qf-answer')).toHaveText('The form is indefinite: eigenvalues 3, −1, canonical form 3y₁² − y₂², rank 2, index 1, signature 0.');
  await both(page, '/lab/quadform level curves', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('qf-form').fill('3x² + 5');
  await expect(page.getByTestId('qf-error')).toHaveText('"+5" is a constant; a quadratic form has only squared and product terms. Showing the last answer that worked.');
  await expect(page.getByTestId('qf-answer')).toContainText('indefinite');
  await page.getByTestId('qf-form').fill('-x^2 - 2xy - y^2');
  await expect(page.getByTestId('qf-error')).toHaveCount(0);
  await expect(page.getByTestId('qf-answer')).toHaveText('The form is negative semidefinite: eigenvalues 0, −2, canonical form −2y₂², rank 1, index 0, signature −1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=quadform&seed=7');
  const set = practiceSet(7, 5, ['quadform']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Quadratic forms');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
