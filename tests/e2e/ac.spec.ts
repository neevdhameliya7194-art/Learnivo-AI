import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The AC circuits lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('AC circuits lab: impedance, power, resonance and phasors', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-ac').click();
  await expect(page).toHaveURL(/\/lab\/ac$/);

  // Series RLC: 10 Ω, 100 mH, 100 µF on 230 V, 50 Hz. Just below resonance.
  await expect(page.getByTestId('ac-main')).toHaveText('Z = 10 Ω, I = 23 A');
  await expect(page.getByTestId('ac-pf')).toHaveText('Power factor 0.999 leading, phase angle 2.38°');
  await expect(page.getByTestId('ac-resonance')).toContainText('Resonant frequency f₀ = 50.3 Hz, Q factor 3.16, bandwidth 15.9 Hz. Below resonance X_C is larger');
  await expect(page.getByTestId('ac-step').first()).toHaveText('1. X_L = 2πfL = 2π × 50 × 0.1 = 31.4 Ω.');
  await expect(page.getByTestId('ac-phasor')).toHaveCount(5);
  await both(page, '/lab/ac series RLC', findings);

  // The 3-4-5 circuit.
  await page.getByTestId('ac-example-1').click();
  await expect(page.getByTestId('ac-main')).toHaveText('Z = 50 Ω, I = 2 A');
  await expect(page.getByTestId('ac-pf')).toHaveText('Power factor 0.6 lagging, phase angle 53.1°');
  await expect(page.getByTestId('ac-power')).toHaveText('P = 120 W, Q = 160 VAR, S = 200 VA');
  await expect(page.getByTestId('ac-part').nth(1)).toHaveText('V_L = I × X_L = 80 V, leading the current by 90°.');
  await expect(page.getByTestId('ac-resonance')).toHaveCount(0);

  // Parallel: branch currents 2, 3 and 1.5 A.
  await page.getByTestId('ac-example-3').click();
  await expect(page.getByTestId('ac-main')).toHaveText('Z = 48 Ω, I = 2.5 A');
  await expect(page.getByTestId('ac-pf')).toHaveText('Power factor 0.8 lagging, phase angle 36.9°');
  await expect(page.getByTestId('ac-part').nth(1)).toContainText('I_L = V ÷ X_L = 3 A');
  await both(page, '/lab/ac parallel', findings);

  // Typed values with prefixes; mistakes are explained and the last answer stays.
  await page.getByTestId('ac-example-2').click();
  await expect(page.getByTestId('ac-main')).toHaveText('Z = 1.88 kΩ, I = 6.38 mA');
  await page.getByTestId('ac-c').fill('lots');
  await expect(page.getByText('Type a value such as 100 uF.')).toBeVisible();
  await expect(page.getByTestId('ac-main')).toHaveText('Z = 1.88 kΩ, I = 6.38 mA');
  await page.getByTestId('ac-c').fill('');
  await page.getByTestId('ac-r').fill('');
  await expect(page.getByTestId('ac-error')).toHaveText('Add at least one of R, L and C.');
  await page.getByTestId('ac-r').fill('2.2 k');
  await expect(page.getByTestId('ac-main')).toHaveText('Z = 2.2 kΩ, I = 5.45 mA');
  await expect(page.getByTestId('ac-pf')).toContainText('Power factor unity');
  await page.getByTestId('ac-f').fill('fast');
  await expect(page.getByText('Type the frequency, such as 50 Hz or 1 kHz.')).toBeVisible();
  await both(page, '/lab/ac error', findings);

  // Practice on the same topic.
  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.getByTestId('practice-start').click();
  await expect(page.getByTestId('practice-name')).toHaveText('Series AC circuits');
  expect(findings).toEqual([]);
});
