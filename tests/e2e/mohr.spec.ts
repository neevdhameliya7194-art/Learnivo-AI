import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The Mohr's circle lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test("Mohr's circle lab: principal stresses, maximum shear and an inclined plane", async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-mohr').click();
  await expect(page).toHaveURL(/\/lab\/mohr$/);

  // The textbook state: σx = −20, σy = 90, τxy = 60 MPa.
  await expect(page.getByTestId('mohr-principal')).toHaveText('σ1 = 116.39 MPa, σ2 = −46.39 MPa');
  await expect(page.getByTestId('mohr-shear')).toHaveText('Maximum in-plane shear = 81.39 MPa');
  await expect(page.getByTestId('mohr-angles')).toHaveText('Principal planes at 66.26° (σ1) and −23.74° (σ2); maximum shear on the plane at 21.26°, where the normal stress is 35 MPa.');
  await expect(page.getByTestId('mohr-step').nth(1)).toHaveText('2. Radius = √(((σx − σy) ÷ 2)² + τxy²) = √(−55² + 60²) = 81.39.');
  await expect(page.getByTestId('mohr-legend')).toHaveCount(3);
  await both(page, '/lab/mohr general', findings);

  // Uniaxial tension on a 30° plane.
  await page.getByTestId('mohr-example-1').click();
  await expect(page.getByTestId('mohr-principal')).toHaveText('σ1 = 100 MPa, σ2 = 0 MPa');
  await expect(page.getByTestId('mohr-plane')).toHaveText('On the plane at 30°: σ = 75 MPa, τ = −43.3 MPa');
  await expect(page.getByTestId('mohr-legend')).toHaveCount(4);
  await both(page, '/lab/mohr plane', findings);

  // Pure shear and a biaxial state.
  await page.getByTestId('mohr-example-2').click();
  await expect(page.getByTestId('mohr-principal')).toHaveText('σ1 = 40 MPa, σ2 = −40 MPa');
  await expect(page.getByTestId('mohr-angles')).toContainText('Principal planes at 45° (σ1) and −45° (σ2)');
  await page.getByTestId('mohr-example-3').click();
  await expect(page.getByTestId('mohr-shear')).toHaveText('Maximum in-plane shear = 20 MPa');
  await expect(page.getByTestId('mohr-absolute')).toHaveText('Largest shear in the material (third principal stress zero) = 50 MPa, out of the plane.');

  // Equal stresses: the circle is a point. Then a mistake keeps the last answer.
  await page.getByTestId('mohr-sy').fill('100');
  await expect(page.getByTestId('mohr-angles')).toHaveText('Every direction is a principal direction.');
  await page.getByTestId('mohr-txy').fill('lots');
  await expect(page.getByText('Type a number, such as 60 or -20.')).toBeVisible();
  await expect(page.getByTestId('mohr-principal')).toHaveText('σ1 = 100 MPa, σ2 = 100 MPa');
  await page.getByTestId('mohr-txy').fill('0');
  await page.getByTestId('mohr-theta').fill('500');
  await expect(page.getByText('The angle must be between −360° and 360°.')).toBeVisible();
  await both(page, '/lab/mohr error', findings);
  expect(findings).toEqual([]);
});
