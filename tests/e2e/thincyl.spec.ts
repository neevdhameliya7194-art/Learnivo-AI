import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The thin cylinders lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('thin cylinders lab: hoop and longitudinal stress, joints, spheres, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hoop');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 332');
  await page.getByTestId('lab-thin').click();
  await expect(page).toHaveURL(/\/lab\/thincyl$/);

  const steps = page.getByTestId('tc-step');
  await expect(page.getByTestId('tc-answer')).toHaveText('Hoop 100 MPa, longitudinal 50 MPa (within the 120 MPa allowed); volume grows by 1.433 L.');
  await expect(page.getByTestId('tc-treq')).toHaveText('Least thickness for 120 MPa: 8.333 mm');
  await expect(steps).toHaveCount(8);
  await expect(steps.nth(0)).toHaveText('d/t = 800/10 = 80 ≥ 20, so the thin-shell formulas apply (stress taken as uniform through the wall).');
  await expect(steps.nth(1)).toHaveText('Hoop stress σh = pd/(2tηl) = 2.5 × 800/(2 × 10 × 1) = 100 MPa.');
  await expect(steps.nth(3)).toHaveText('Strains in the plate (σh = 100, σl = 50 MPa): εh = (σh − νσl)/E = (100 − 0.3 × 50)/200000 = 4.25 × 10⁻⁴; εl = (σl − νσh)/E = 1 × 10⁻⁴.');
  await expect(steps.nth(7)).toHaveText('Changes: δd = εh·d = 0.34 mm, δL = εl·L = 0.3 mm; volume πd²L/4 = 1508 L grows by εv·V = 1.433 L.');
  await both(page, '/lab/thincyl cylinder', findings);

  // The same shell as a sphere: half the stress, no length.
  await page.getByTestId('tc-shape-sphere').click();
  await expect(page.getByTestId('tc-answer')).toHaveText('Stress 50 MPa in every direction (within the 120 MPa allowed); volume grows by 0.1407 L.');
  await expect(page.getByTestId('tc-length')).toHaveCount(0);
  await expect(page.getByTestId('tc-etaC')).toHaveCount(0);

  await page.getByTestId('tc-example-1').click();
  await expect(page.getByTestId('tc-answer')).toHaveText('Hoop 117.2 MPa, longitudinal 93.75 MPa (over the 100 MPa allowed); volume grows by 4.722 L.');
  await expect(page.getByTestId('tc-treq')).toHaveText('Least thickness for 100 MPa: 14.06 mm');
  await expect(steps.nth(5)).toHaveText('Least thickness for 100 MPa: the larger of pd/(2σηl) = 14.06 mm and pd/(4σηc) = 11.25 mm, so t = 14.06 mm.');
  await both(page, '/lab/thincyl riveted', findings);

  await page.getByTestId('tc-example-2').click();
  await expect(page.getByTestId('tc-answer')).toHaveText('Stress 50 MPa in every direction (within the 120 MPa allowed); volume grows by 0.2749 L.');
  await expect(steps.nth(1)).toHaveText('Stress in every direction σ = pd/(4tη) = 1.2 × 1000/(4 × 6 × 1) = 50 MPa.');
  await both(page, '/lab/thincyl sphere', findings);

  await page.getByTestId('tc-example-3').click();
  await expect(page.getByTestId('tc-answer')).toHaveText('Stress 100 MPa in every direction (within the 120 MPa allowed); volume grows by 3.299 L.');
  await page.getByTestId('tc-example-4').click();
  await expect(steps.nth(0)).toHaveText("d/t = 100/10 = 10 is below 20: the wall is not thin, so these results are rough (use Lamé's thick-cylinder equations).");
  await expect(page.getByTestId('tc-answer')).toHaveText('Hoop 12.5 MPa, longitudinal 6.25 MPa (within the 120 MPa allowed); volume grows by 0.002798 L.');

  // Mistakes keep the last answer.
  await page.getByTestId('tc-thickness').fill('60');
  await expect(page.getByTestId('tc-error')).toHaveText('A wall 60 mm thick is too thick for a 100 mm vessel; thin-shell formulas need the thickness well under the diameter. Showing the last answer that worked.');
  await expect(page.getByTestId('tc-answer')).toHaveText('Hoop 12.5 MPa, longitudinal 6.25 MPa (within the 120 MPa allowed); volume grows by 0.002798 L.');
  await page.getByTestId('tc-thickness').fill('10');
  await expect(page.getByTestId('tc-error')).toHaveCount(0);
  await page.getByTestId('tc-poisson').fill('0.6');
  await expect(page.getByTestId('tc-error')).toContainText("Poisson's ratio must be less than 0.5.");
  await page.getByTestId('tc-poisson').fill('0.3');
  await page.getByTestId('tc-etaL').fill('1.5');
  await expect(page.getByTestId('tc-error')).toContainText('Type the longitudinal joint efficiency as a fraction from 0 to 1, like 0.8 (1 for a seamless shell).');
  await expect(page.getByTestId('tc-answer')).toHaveText('Hoop 12.5 MPa, longitudinal 6.25 MPa (within the 120 MPa allowed); volume grows by 0.002798 L.');
  await page.getByTestId('tc-etaL').fill('1');
  await expect(page.getByTestId('tc-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=thincyl&seed=7');
  const set = practiceSet(7, 5, ['thincyl']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Thin cylinders');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
