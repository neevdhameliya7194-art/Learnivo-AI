import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Gaussian quadrature lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Gaussian quadrature lab: nodes, weights, bars, Newton–Cotes comparison, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('quadrature');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 489');
  await page.getByTestId('lab-gaussian').click();
  await expect(page).toHaveURL(/\/lab\/gaussquad$/);

  await expect(page.getByTestId('gq-answer')).toHaveText('∫ f(x) dx from 0 to 1 ≈ 0.692308 by 2-point Gauss–Legendre quadrature (exact for polynomials up to degree 3); the reference value is 0.693147, an error of 8.39e−4.');
  await expect(page.getByTestId('gq-compare')).toHaveText('With the same 2 points equally spaced, the trapezoidal rule gives 0.750000, an error of 5.69e−2.');
  await expect(page.getByTestId('gq-line-0')).toHaveText('Map [−1, 1] onto [0, 1]: x = (b − a)/2 · t + (a + b)/2 = 0.5·t + 0.5');
  await expect(page.getByTestId('gq-line-1')).toHaveText('Point 1: t = −0.577350, w = 1.000000, x = 0.211325, f(x) = 0.825542, w·f(x) = 0.825542');
  await expect(page.getByTestId('gq-line-3')).toHaveText('∫ ≈ (b − a)/2 · Σ w·f(x) = 0.5 × 1.384615 = 0.692308');
  await expect(page.getByTestId('lab-note')).toHaveText('Point 1 of 2: t = −0.577350 maps to x = 0.211325; w·f(x) = 1.000000 × 0.825542 = 0.825542; running sum 0.825542.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('All 2 points: Σ w·f(x) = 1.384615, times (b − a)/2 = 0.5 gives 0.692308.');
  await expect(page.getByTestId('gq-table')).toContainText('0.788675');
  await both(page, '/lab/gaussquad 1/(1+x)', findings);

  await page.getByTestId('gq-example-1').click();
  await expect(page.getByTestId('gq-answer')).toHaveText('∫ f(x) dx from 0 to 1 ≈ 0.746815 by 3-point Gauss–Legendre quadrature (exact for polynomials up to degree 5); the reference value is 0.746824, an error of 9.55e−6.');
  await expect(page.getByTestId('gq-compare')).toHaveText('With the same 3 points equally spaced, Simpson’s 1/3 rule gives 0.747180, an error of 3.56e−4.');
  await page.getByTestId('gq-example-3').click();
  await expect(page.getByTestId('gq-answer')).toContainText('≈ 7.500000 by 3-point');
  await both(page, '/lab/gaussquad polynomial', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('gq-a').fill('4');
  await expect(page.getByTestId('gq-error')).toContainText('The lower limit must be less than the upper limit.');
  await expect(page.getByTestId('gq-answer')).toContainText('≈ 7.500000');
  await page.getByTestId('gq-f').fill('ln(x)');
  await page.getByTestId('gq-a').fill('0');
  await expect(page.getByTestId('gq-error')).toContainText('f(x) is not a finite number at x = 0, so the integral cannot be checked.');
  await page.getByTestId('gq-n').fill('6');
  await expect(page.getByTestId('gq-error')).toContainText('Use 1 to 5 Gauss points (a whole number).');
  await page.getByTestId('gq-f').fill('x^4');
  await page.getByTestId('gq-n').fill('2');
  await page.getByTestId('gq-b').fill('1');
  await expect(page.getByTestId('gq-error')).toHaveCount(0);
  await expect(page.getByTestId('gq-answer')).toHaveText('∫ f(x) dx from 0 to 1 ≈ 0.194444 by 2-point Gauss–Legendre quadrature (exact for polynomials up to degree 3); the reference value is 0.200000, an error of 5.56e−3.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=gaussquad&seed=7');
  const set = practiceSet(7, 5, ['gaussquad']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Gaussian quadrature');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
