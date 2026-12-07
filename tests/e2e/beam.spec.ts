import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The beam lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('beam lab: reactions, shear force and bending moment', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-beams').click();
  await expect(page).toHaveURL(/\/lab\/beam$/);

  // A point load of 10 kN at 2 m on a 6 m span.
  await expect(page.getByTestId('beam-reaction').nth(0)).toHaveText('R_A = 6.667 kN at x = 0 m');
  await expect(page.getByTestId('beam-reaction').nth(1)).toHaveText('R_B = 3.333 kN at x = 6 m');
  await expect(page.getByTestId('beam-step').nth(1)).toHaveText('2. Moments about A (x = 0 m), clockwise positive: R_B × 6 = 10 × 2 = 20 kN·m.');
  await expect(page.getByTestId('beam-summary')).toHaveText('Largest sagging moment 13.333 kN·m at x = 2 m. Largest hogging moment none. Largest shear force 6.667 kN at x = 0 m.');
  await expect(page.getByTestId('beam-zero')).toContainText('zero at x = 2 m');
  await expect(page.getByTestId('beam-table')).toContainText('6.667 → −3.333');
  await both(page, '/lab/beam point load', findings);

  // Uniform load: wL²/8.
  await page.getByTestId('beam-example-1').click();
  await expect(page.getByTestId('beam-reaction').nth(0)).toHaveText('R_A = 20 kN at x = 0 m');
  await expect(page.getByTestId('beam-summary')).toContainText('Largest sagging moment 40 kN·m at x = 4 m.');

  // Overhang: hogging over the support and a point of contraflexure.
  await page.getByTestId('beam-example-2').click();
  await expect(page.getByTestId('beam-reaction').nth(1)).toHaveText('R_B = 32.5 kN at x = 8 m');
  await expect(page.getByTestId('beam-summary')).toContainText('Largest hogging moment 20 kN·m at x = 8 m.');
  await expect(page.getByTestId('beam-contra')).toHaveText('Point of contraflexure (the moment changes sign): x = 6.75 m.');
  await both(page, '/lab/beam overhang', findings);

  // Cantilever, triangular load and a couple.
  await page.getByTestId('beam-example-3').click();
  await expect(page.getByTestId('beam-reaction').nth(0)).toHaveText('R = 13 kN at the fixed end');
  await expect(page.getByTestId('beam-reaction').nth(1)).toHaveText('M = 36 kN·m fixing moment (hogging)');
  await expect(page.getByTestId('beam-a')).toHaveCount(0);
  await page.getByTestId('beam-kind-fixed-right').click();
  await expect(page.getByTestId('beam-reaction').nth(1)).toHaveText('M = 16 kN·m fixing moment (hogging)');
  await page.getByTestId('beam-example-4').click();
  await expect(page.getByTestId('beam-summary')).toContainText('Largest sagging moment 27.713 kN·m at x = 3.464 m.');
  await page.getByTestId('beam-example-5').click();
  await expect(page.getByTestId('beam-reaction').nth(0)).toHaveText('R_A = −3 kN at x = 0 m');
  await expect(page.getByTestId('beam-step').nth(3)).toContainText('It acts downward');
  await expect(page.getByTestId('beam-table')).toContainText('−6 → 6');

  // Typed loads; mistakes are explained and the last beam stays.
  await page.getByTestId('beam-loads').fill('P 4 at 1\nP 4 at 3');
  await expect(page.getByTestId('beam-reaction').nth(0)).toHaveText('R_A = 4 kN at x = 0 m');
  await expect(page.getByTestId('beam-summary')).toContainText('Largest sagging moment 4 kN·m at x = 1 m.');
  await page.getByTestId('beam-loads').fill('P 4 at 9');
  await expect(page.getByText('"P 4 at 9": x = 9 is not on a beam 4 m long.')).toBeVisible();
  await expect(page.getByTestId('beam-reaction').nth(0)).toHaveText('R_A = 4 kN at x = 0 m');
  await page.getByTestId('beam-loads').fill('push 4');
  await expect(page.getByText(/"push 4" is not a load/)).toBeVisible();
  await page.getByTestId('beam-loads').fill('P 4 at 1');
  await page.getByTestId('beam-a').fill('3');
  await page.getByTestId('beam-b').fill('2');
  await expect(page.getByTestId('beam-support-error')).toHaveText('Support B must be to the right of support A.');
  await page.getByTestId('beam-length').fill('');
  await expect(page.getByText('Type the length of the beam in metres, such as 6.')).toBeVisible();
  await both(page, '/lab/beam error', findings);
  expect(findings).toEqual([]);
});
