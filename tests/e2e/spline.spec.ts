import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Cubic spline lab: natural, clamped, Runge, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('spline');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 519');
  await page.getByTestId('lab-cubic').click();
  await expect(page).toHaveURL(/\/lab\/spline$/);

  await expect(page.getByTestId('spl-answer')).toHaveText('S(1.5) = 2.575 on the natural cubic spline.');
  await expect(page.getByTestId('spl-line').first()).toHaveText('Second derivatives at the points: M₀ = 0, M₁ = 6.8, M₂ = −15.2, M₃ = 0.');
  await expect(page.getByTestId('spl-equation').nth(2)).toHaveText('M₁ + 4M₂ + M₃ = −54');
  await expect(page.getByTestId('spl-piece').first()).toHaveText('1. From 1 to 2: S = 1 + 2.867t + 1.133t³  (your x is here)');
  await both(page, '/lab/spline natural', findings);

  await page.getByTestId('spl-example-2').click();
  await expect(page.getByTestId('spl-answer')).toHaveText('S(2) = 4 on the clamped cubic spline.');
  await expect(page.getByTestId('spl-equation').first()).toHaveText('2M₀ + M₁ = 12');
  await both(page, '/lab/spline clamped', findings);
  await page.getByTestId('spl-example-3').click();
  await expect(page.getByTestId('spl-answer')).toHaveText('S(0.85) = 0.07044 on the natural cubic spline.');
  await expect(page.getByTestId('spl-line').nth(3)).toHaveText('One degree-6 polynomial through all 7 points would give 0.6397.');

  // Mistakes keep the last answer.
  await page.getByTestId('spl-at').fill('3');
  await expect(page.getByTestId('spl-error')).toHaveText('The x to read must lie from −1 to 1: a spline is not meant for going outside the points. Showing the last answer that worked.');
  await expect(page.getByTestId('spl-answer')).toHaveText('S(0.85) = 0.07044 on the natural cubic spline.');
  await page.getByTestId('spl-points').fill('0 0\n1 1\n2 0');
  await page.getByTestId('spl-at').fill('0.5');
  await expect(page.getByTestId('spl-error')).toHaveCount(0);
  await expect(page.getByTestId('spl-answer')).toHaveText('S(0.5) = 0.6875 on the natural cubic spline.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=spline&seed=7');
  const set = practiceSet(7, 5, ['spline']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Cubic splines');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
