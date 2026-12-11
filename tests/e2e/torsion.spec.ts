import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The torsion lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('torsion lab: solid and hollow shafts, torque from power, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('torsion');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 126');
  await page.getByTestId('lab-torsion').click();
  await expect(page).toHaveURL(/\/lab\/torsion$/);

  await expect(page.getByTestId('torsion-answer')).toHaveText('τmax = 40.744 MPa, twist = 2.3344°');
  await expect(page.getByTestId('torsion-line-j')).toHaveText('Polar moment of area J = πD⁴/32 = π × 50⁴/32 = 6.1359 × 10⁵ mm⁴');
  await expect(page.getByTestId('torsion-line-tau')).toHaveText('Largest shear stress τmax = T(D/2)/J = (1000 × 10³ N·mm × 25 mm)/(6.1359 × 10⁵ mm⁴) = 40.744 MPa, at the outer surface');
  await expect(page.getByTestId('torsion-line-theta')).toHaveText('Angle of twist θ = TL/(GJ) = (1000 × 10³ × 2 × 10³)/(80 × 10³ × 6.1359 × 10⁵) = 0.040744 rad = 2.3344°');
  await expect(page.getByTestId('torsion-line-stiffness')).toHaveText('Torsional stiffness T/θ = GJ/L = 24544 N·m per radian');
  await expect(page.getByTestId('torsion-line-inner')).toHaveCount(0);
  await expect(page.getByTestId('torsion-inner')).toHaveCount(0);
  await both(page, '/lab/torsion solid', findings);

  await page.getByTestId('torsion-example-1').click();
  await expect(page.getByTestId('torsion-answer')).toHaveText('τmax = 46.81 MPa, twist = 2.682°');
  await expect(page.getByTestId('torsion-line-inner')).toHaveText('At the inner surface τ = τmax × d/D = 46.81 × 30/50 = 28.086 MPa');
  await expect(page.getByTestId('torsion-line-compare')).toHaveText('Against a solid shaft of the same outer diameter: it keeps 1 − (d/D)⁴ = 87.04% of the strength and stiffness with 1 − (d/D)² = 64% of the material.');
  await both(page, '/lab/torsion hollow', findings);

  await page.getByTestId('torsion-example-2').click();
  await expect(page.getByTestId('torsion-answer')).toHaveText('τmax = 56.29 MPa, twist = 2.0157°');
  await expect(page.getByTestId('torsion-line-t')).toHaveText('Power P = 2πNT/60, so T = 60P/(2πN) = 60 × 75000/(2π × 300) = 2387.3 N·m');
  await expect(page.getByTestId('torsion-torque')).toHaveCount(0);
  await page.getByTestId('torsion-shape-hollow').click();
  await expect(page.getByTestId('torsion-answer')).toHaveText('τmax = 60.042 MPa, twist = 2.1501°');

  await page.getByTestId('torsion-example-3').click();
  await expect(page.getByTestId('torsion-answer')).toHaveText('τmax = 20.218 MPa, twist = 2.2277°');

  // Mistakes keep the last answer.
  await page.getByTestId('torsion-inner').fill('40');
  await expect(page.getByTestId('torsion-error')).toContainText('The inner diameter (40 mm) must be smaller than the outer diameter (40 mm).');
  await expect(page.getByTestId('torsion-answer')).toHaveText('τmax = 20.218 MPa, twist = 2.2277°');
  await page.getByTestId('torsion-inner').fill('32');
  await expect(page.getByTestId('torsion-error')).toHaveCount(0);
  await page.getByTestId('torsion-modulus').fill('abc');
  await expect(page.getByTestId('torsion-error')).toContainText('Type the shear modulus G in GPa as a positive number, like 80 for steel.');
  await page.getByTestId('torsion-modulus').fill('26');
  await page.getByTestId('torsion-length').fill('0');
  await expect(page.getByTestId('torsion-error')).toContainText('Type the length in m as a positive number, like 2.');
  await page.getByTestId('torsion-length').fill('1');
  await page.getByTestId('torsion-drive-power').click();
  await page.getByTestId('torsion-speed').fill('');
  await expect(page.getByTestId('torsion-error')).toContainText('Type the speed in rev/min as a positive number, like 300.');
  await page.getByTestId('torsion-drive-torque').click();
  await expect(page.getByTestId('torsion-error')).toHaveCount(0);
  // A solid shaft ignores whatever is in the hidden inner-diameter field.
  await page.getByTestId('torsion-shape-solid').click();
  await expect(page.getByTestId('torsion-line-compare')).toHaveCount(0);
  await expect(page.getByTestId('torsion-line-j')).toContainText('J = πD⁴/32 = π × 40⁴/32');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=torsion&seed=7');
  const set = practiceSet(7, 5, ['torsion']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Torsion of a shaft');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
