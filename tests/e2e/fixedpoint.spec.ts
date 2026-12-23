import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The fixed-point iteration lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Fixed-point iteration lab: convergence, divergence, a 2-cycle, the cobweb, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cobweb');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 570');
  await page.getByTestId('lab-fixed-point').click();
  await expect(page).toHaveURL(/\/lab\/fixedpoint$/);

  await expect(page.getByTestId('fx-answer')).toHaveText('x = g(x) converges to x* = 0.7391 after 23 iterations; g′(x*) = −0.6736, so each error is about 0.6736 times the last.');
  await expect(page.getByTestId('fx-outcome')).toHaveText('Outcome: converged. Aitken’s Δ² estimate from the first three values: 0.728.');
  await expect(page.getByTestId('fx-line-2')).toHaveText('x₁ = g(1) = 0.540302, x₂ = g(x₁) = 0.857553.');
  await expect(page.getByTestId('lab-note')).toContainText('Start at x₀ = 1 on the line y = x.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('x1 = g(1) = 0.540302');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/fixedpoint spiral', findings);

  await page.getByTestId('fx-example-1').click();
  await expect(page.getByTestId('fx-answer')).toHaveText('x = g(x) converges to x* = 2.095 after 5 iterations; g′(x*) = 0.152, so each error is about 0.152 times the last.');
  await page.getByTestId('fx-example-2').click();
  await expect(page.getByTestId('fx-answer')).toHaveText('Diverges: after 6 iterations x = −717900000. g′(x₀) = 6; rearrange so that |g′(x)| < 1 near the root.');
  await page.getByTestId('fx-example-4').click();
  await expect(page.getByTestId('fx-answer')).toHaveText('Does not converge: after 50 iterations the iterates jump between 0.4794 and 0.8236 (a 2-cycle). g′ is too steep at the fixed point.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/fixedpoint cycle', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fx-example-0').click();
  await page.getByTestId('fx-g').fill('cos(');
  await expect(page.getByTestId('fx-error')).toHaveText('The expression ends too early. Showing the last answer that worked.');
  await expect(page.getByTestId('fx-answer')).toContainText('x* = 0.7391');
  await page.getByTestId('fx-g').fill('x/2 + 1/x');
  await page.getByTestId('fx-max').fill('60');
  await expect(page.getByTestId('fx-error')).toHaveText('The most iterations must be a whole number from 1 to 50. Showing the last answer that worked.');
  await page.getByTestId('fx-max').fill('30');
  await expect(page.getByTestId('fx-error')).toHaveCount(0);
  await expect(page.getByTestId('fx-answer')).toHaveText('x = g(x) converges to x* = 1.414 after 4 iterations; g′(x*) = 0, so the error shrinks faster than linearly.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fixedpt&seed=7');
  const set = practiceSet(7, 5, ['fixedpt']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Fixed-point iteration');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
