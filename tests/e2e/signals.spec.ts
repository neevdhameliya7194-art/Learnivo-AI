import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The signals and control labs are fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Routh–Hurwitz lab: the array, both special cases and the roots', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-tag-signals-and-control').click();
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 22 of 347');
  await page.getByTestId('lab-routh–hurwitz').click();
  await expect(page).toHaveURL(/\/lab\/routh$/);

  await expect(page.getByTestId('routh-poly')).toHaveText('s³ + 6s² + 11s + 6 = 0');
  await expect(page.getByTestId('routh-verdict')).toHaveText('Stable: 0 sign changes in the first column');
  await expect(page.getByTestId('routh-roots')).toContainText('−1');
  await both(page, '/lab/routh stable', findings);

  await page.getByTestId('routh-example-1').click();
  await expect(page.getByTestId('routh-verdict')).toHaveText('Unstable: 2 sign changes in the first column');
  await expect(page.getByTestId('routh-message')).toHaveText('Unstable: the first column changes sign 2 times, so 2 roots are in the right half-plane.');
  await expect(page.getByTestId('routh-table')).toContainText('−6');

  await page.getByTestId('routh-example-2').click();
  await expect(page.getByTestId('routh-note')).toContainText('replaced by a small positive number ε');
  await expect(page.getByTestId('routh-table')).toContainText('ε');
  await expect(page.getByTestId('routh-verdict')).toHaveText('Unstable: 2 sign changes in the first column');
  await both(page, '/lab/routh epsilon', findings);

  await page.getByTestId('routh-example-3').click();
  await expect(page.getByTestId('routh-aux')).toHaveText('Auxiliary equation: 2s² + 2 = 0');
  await expect(page.getByTestId('routh-verdict')).toHaveText('Marginal: 0 sign changes in the first column');
  await page.getByTestId('routh-example-4').click();
  await expect(page.getByTestId('routh-aux')).toHaveText('Auxiliary equation: 21s² + 63 = 0');

  // Typed polynomial; a mistake keeps the last answer.
  await page.getByTestId('routh-coeffs').fill('1 -2 5');
  await expect(page.getByTestId('routh-extra')).toContainText('necessary condition');
  await page.getByTestId('routh-coeffs').fill('0 1 2');
  await expect(page.getByText('The first coefficient (the highest power) cannot be 0.')).toBeVisible();
  await expect(page.getByTestId('routh-poly')).toHaveText('s² − 2s + 5 = 0');
  expect(findings).toEqual([]);
});

test('convolution lab: every product, the table and the position of n = 0', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-discrete').click();
  await expect(page).toHaveURL(/\/lab\/convolution$/);

  await expect(page.getByTestId('conv-y')).toHaveText('y[n] = {1↑, 3, 6, 5, 3}');
  await expect(page.getByTestId('conv-step').nth(2)).toHaveText('y[2] = 1×1 + 2×1 + 3×1 = 6');
  await expect(page.getByTestId('conv-check').nth(1)).toHaveText('Check: sum of y = 18, which equals (sum of x) × (sum of h) = 6 × 3.');
  await both(page, '/lab/convolution', findings);

  await page.getByTestId('conv-example-1').click();
  await expect(page.getByTestId('conv-y')).toHaveText('y[n] = {2, 3, 5↑, 7, −1, 4}');
  await expect(page.getByTestId('conv-check').first()).toHaveText('Length = 4 + 3 − 1 = 6 samples, from n = −2 to n = 3.');

  // Typed sequences; mistakes keep the last answer.
  await page.getByTestId('conv-x').fill('1, 0, -1');
  await page.getByTestId('conv-h').fill('2 2');
  await page.getByTestId('conv-xs').fill('0');
  await page.getByTestId('conv-hs').fill('0');
  await expect(page.getByTestId('conv-y')).toHaveText('y[n] = {2↑, 2, −2, −2}');
  await page.getByTestId('conv-h').fill('2 two');
  await expect(page.getByText('"two" in h[n] is not a number.')).toBeVisible();
  await expect(page.getByTestId('conv-y')).toHaveText('y[n] = {2↑, 2, −2, −2}');
  await page.getByTestId('conv-xs').fill('first');
  await expect(page.getByText('Type a whole number such as 0 or -1.')).toBeVisible();
  await both(page, '/lab/convolution error', findings);
  expect(findings).toEqual([]);
});
