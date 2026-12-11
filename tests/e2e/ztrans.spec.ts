import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The z-transform lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('z-transform lab: real and complex poles, FIR, unstable, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('z-plane');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 150');
  await page.getByTestId('lab-z-transform').click();
  await expect(page).toHaveURL(/\/lab\/ztrans$/);

  const first = 'Poles 0.5, 0.25; zeros 0, −1: every pole is inside the unit circle (largest |p| = 0.5), so the causal system is stable. DC gain H(1) = 5.333.';
  await expect(page.getByTestId('zx-answer')).toHaveText(first);
  await expect(page.getByTestId('zx-equation')).toHaveText('y[n] = x[n] + x[n−1] + 0.75y[n−1] − 0.125y[n−2]');
  await expect(page.getByTestId('zx-impulse')).toHaveText('h[n] = 1, 1.75, 1.188, 0.6719, 0.3555, 0.1826, 0.09253, 0.04657, 0.02336, 0.0117, …');
  await expect(page.getByTestId('zx-gains')).toHaveText('Gain at ω = 0: 5.333; at ω = π: 0.');
  await both(page, '/lab/ztrans real poles', findings);

  await page.getByTestId('zx-example-1').click();
  await expect(page.getByTestId('zx-answer')).toHaveText('Poles 0.5 ± 0.5j; zeros 0 (twice): every pole is inside the unit circle (largest |p| = 0.7071), so the causal system is stable. DC gain H(1) = 2.');
  await expect(page.getByTestId('zx-impulse')).toHaveText('h[n] = 1, 1, 0.5, 0, −0.25, −0.25, −0.125, 0, 0.0625, 0.0625, 0.03125, 0, …');
  await page.getByTestId('zx-example-2').click();
  await expect(page.getByTestId('zx-answer')).toHaveText('Poles 0 (twice); zeros −0.5 ± 0.866j: the denominator is a constant, so the impulse response is finite (FIR) and always stable. DC gain H(1) = 3.');
  await page.getByTestId('zx-example-3').click();
  const unstable = 'Poles 1.2; zeros 0: a pole has |p| = 1.2, on or outside the unit circle, so the causal system is not stable. DC gain H(1) = −5.';
  await expect(page.getByTestId('zx-answer')).toHaveText(unstable);
  await both(page, '/lab/ztrans unstable', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('zx-den').fill('0 1');
  await expect(page.getByTestId('zx-error')).toContainText('The first denominator coefficient a0 cannot be 0.');
  await expect(page.getByTestId('zx-answer')).toHaveText(unstable);
  await page.getByTestId('zx-den').fill('1 0.5');
  await page.getByTestId('zx-num').fill('1 −1');
  await page.getByTestId('zx-samples').fill('4');
  await expect(page.getByTestId('zx-error')).toHaveCount(0);
  await expect(page.getByTestId('zx-answer')).toHaveText('Poles −0.5; zeros 1: every pole is inside the unit circle (largest |p| = 0.5), so the causal system is stable. DC gain H(1) = 0.');
  await expect(page.getByTestId('zx-equation')).toHaveText('y[n] = x[n] − x[n−1] − 0.5y[n−1]');
  await page.getByTestId('zx-num').fill('1 x');
  await expect(page.getByTestId('zx-error')).toContainText('Numerator: “x” is not a number.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ztrans&seed=7');
  const set = practiceSet(7, 5, ['ztrans']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Z-transform and impulse response');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
