import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Taylor series lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Taylor series lab: Maclaurin polynomials, a new centre, divergence, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('maclaurin');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 149');
  await page.getByTestId('lab-taylor').click();
  await expect(page).toHaveURL(/\/lab\/taylor$/);

  await expect(page.getByTestId('ty-answer')).toHaveText('P₃(0.5) = 1.646 for eˣ about a = 0. The true value is 1.649, so the error is 0.002888; the Lagrange bound is 0.004294.');
  await expect(page.getByTestId('ty-poly')).toHaveText('P(x) = 1 + x + 0.5x² + 0.1667x³');
  await expect(page.getByTestId('ty-term-0')).toHaveText('0 · 1 · 1 · 1 · 1');
  await expect(page.getByTestId('ty-term-3')).toHaveText('3 · 1 · 0.1667 · 0.02083 · 1.646');
  await expect(page.getByTestId('ty-bound')).toHaveText('Lagrange remainder: |f⁽ⁿ⁺¹⁾(t)| = eᵗ ≤ e^0.5 between a and x, so |R| ≤ e^0.5·|x − a|^4/4! = 0.004294. Actual error 0.002888.');
  await expect(page.getByTestId('ty-convergence')).toHaveText('The series for eˣ converges for every x, so with enough terms P gets as close to f as you like.');
  await both(page, '/lab/taylor exp', findings);

  await page.getByTestId('ty-example-1').click();
  await expect(page.getByTestId('ty-answer')).toHaveText('P₅(1) = 0.8417 for sin x about a = 0. The true value is 0.8415, so the error is 0.0001957; the Lagrange bound is 0.001389.');
  await expect(page.getByTestId('ty-poly')).toHaveText('P(x) = x − 0.1667x³ + 0.008333x⁵');
  await page.getByTestId('ty-example-2').click();
  await expect(page.getByTestId('ty-answer')).toHaveText('P₆(1.5) = −0.1453 for ln(1 + x) about a = 0. The true value is 0.9163, so the error is 1.062; the Lagrange bound is 2.441.');
  await expect(page.getByTestId('ty-convergence')).toHaveText('The series about a = 0 converges only for |x − a| < 1; here |x − a| = 1.5, outside, so more terms make it worse.');
  await both(page, '/lab/taylor outside the radius', findings);
  await page.getByTestId('ty-example-3').click();
  const centred = 'P₂(1.5) = 4.417 for eˣ about a = 1. The true value is 4.482, so the error is 0.06448; the Lagrange bound is 0.09337.';
  await expect(page.getByTestId('ty-answer')).toHaveText(centred);
  await expect(page.getByTestId('ty-poly')).toHaveText('P(x) = 2.718 + 2.718(x − 1) + 1.359(x − 1)²');

  // Mistakes keep the last answer.
  await page.getByTestId('ty-a').fill('12');
  await expect(page.getByTestId('ty-error')).toContainText('Keep the centre a between −10 and 10.');
  await expect(page.getByTestId('ty-answer')).toHaveText(centred);
  await page.getByTestId('ty-a').fill('0');
  await page.getByTestId('ty-n').fill('4');
  await page.getByTestId('ty-x').fill('0.5');
  await page.getByTestId('ty-fn-ln').click();
  await expect(page.getByTestId('ty-error')).toHaveCount(0);
  await expect(page.getByTestId('ty-answer')).toHaveText('P₄(0.5) = 0.401 for ln(1 + x) about a = 0. The true value is 0.4055, so the error is 0.004423; the Lagrange bound is 0.00625.');
  await page.getByTestId('ty-x').fill('-2');
  await expect(page.getByTestId('ty-error')).toContainText('ln(1 + x) is only defined for x > −1, so x must be more than −1.');
  await page.getByTestId('ty-n').fill('13');
  await expect(page.getByTestId('ty-error')).toContainText('The order n must be a whole number from 0 to 12.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=taylor&seed=7');
  const set = practiceSet(7, 5, ['taylor']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Taylor polynomials');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
