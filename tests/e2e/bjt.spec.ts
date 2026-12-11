import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The transistor biasing lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('transistor biasing lab: three bias circuits, saturation, cut-off, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('q-point');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 150');
  await page.getByTestId('lab-transistor').click();
  await expect(page).toHaveURL(/\/lab\/bjt$/);

  await expect(page.getByTestId('bjt-answer')).toHaveText("Q-point: IC = 2.354 mA, VCE = 6.821 V");
  await expect(page.getByTestId('bjt-ib')).toHaveText("Base loop: IB = (VCC − VBE)/RB = (12 − 0.7)/240 = 47.08 µA");
  await expect(page.getByTestId('bjt-vce')).toHaveText("VCE = VC = 6.821 V, because the emitter is grounded");
  await expect(page.getByTestId('bjt-region')).toHaveText("Active region: VCE is above 0 and IC = 2.354 mA is 43.16% of IC(sat) ≈ VCC/RC = 12/2.2 = 5.455 mA. The Q-point is near the middle of the load line, which leaves room for the signal to swing both ways.");
  await expect(page.getByTestId('bjt-load')).toHaveText("DC load line: from VCE = 12 V at IC = 0 (cut-off) to IC = VCC/RC = 5.455 mA at VCE = 0 (saturation).");
  await expect(page.getByTestId('bjt-table')).toContainText("47.08 µA");
  await expect(page.getByTestId('bjt-stiff')).toHaveCount(0);
  await both(page, '/lab/bjt fixed bias', findings);

  await page.getByTestId('bjt-example-1').click();
  await expect(page.getByTestId('bjt-answer')).toHaveText("Q-point: IC = 2.006 mA, VCE = 13.94 V");
  await expect(page.getByTestId('bjt-ib')).toHaveText("Base loop: IB = (VCC − VBE)/(RB + (β + 1)RE) = (20 − 0.7)/(430 + 51 × 1) = 40.12 µA");
  await expect(page.getByTestId('bjt-ie')).toHaveText("IE = (β + 1)IB = 51 × 40.12 µA = 2.046 mA");

  await page.getByTestId('bjt-example-2').click();
  await expect(page.getByTestId('bjt-answer')).toHaveText("Q-point: IC = 0.8385 mA, VCE = 12.35 V");
  await expect(page.getByTestId('bjt-vth')).toHaveText("Thevenin voltage at the base: VTH = VCC × R2/(R1 + R2) = 22 × 3.9/(39 + 3.9) = 2 V");
  await expect(page.getByTestId('bjt-rth')).toHaveText("Thevenin resistance: RTH = R1 ∥ R2 = (39 × 3.9)/(39 + 3.9) = 3.545 kΩ");
  await expect(page.getByTestId('bjt-stiff')).toHaveText("βRE = 150 kΩ is at least 10 × R2 = 39 kΩ, so the quick method (VB ≈ VCC × R2/(R1 + R2), ignoring the base current) would give nearly the same answer.");
  await both(page, '/lab/bjt voltage divider', findings);

  await page.getByTestId('bjt-example-3').click();
  await expect(page.getByTestId('bjt-answer')).toHaveText("Saturated: IC ≈ 5.455 mA, VCE ≈ 0 V");
  await expect(page.getByTestId('bjt-sat')).toHaveText("But the circuit cannot supply more than IC(sat) ≈ VCC/RC = 12/2.2 = 5.455 mA");
  await expect(page.getByTestId('bjt-region')).toHaveText("Saturation: βIB = 22.6 mA is more than IC(sat) = 5.455 mA, so the transistor is fully on and acts like a closed switch.");

  await page.getByTestId('bjt-example-4').click();
  await expect(page.getByTestId('bjt-answer')).toHaveText("Cut-off: IC = 0, VCE = 10 V");
  await expect(page.getByTestId('bjt-ib')).toHaveText("VTH = 0.4762 V is not more than VBE = 0.7 V, so the base-emitter junction is not forward biased: IB = 0");

  // A mistake keeps the last answer; a field the chosen circuit does not use is not read.
  await page.getByTestId('bjt-r2').fill("abc");
  await expect(page.getByTestId('bjt-error')).toContainText("R2: \"abc\" is not a number.");
  await expect(page.getByTestId('bjt-answer')).toHaveText("Cut-off: IC = 0, VCE = 10 V");
  await page.getByTestId('bjt-bias-fixed').click();
  await expect(page.getByTestId('bjt-error')).toHaveCount(0);
  await expect(page.getByTestId('bjt-answer')).toHaveText("Q-point: IC = 2.163 mA, VCE = 5.674 V");
  await page.getByTestId('bjt-rc').fill("0");
  await expect(page.getByTestId('bjt-error')).toContainText("RC must be more than 0.");
  await page.getByTestId('bjt-rc').fill("2");
  await page.getByTestId('bjt-beta').fill("");
  await expect(page.getByTestId('bjt-error')).toContainText("Type β.");
  await expect(page.getByTestId('bjt-answer')).toHaveText("Q-point: IC = 2.163 mA, VCE = 5.674 V");

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bjt&seed=7');
  const set = practiceSet(7, 5, ['bjt']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Transistor Q-point');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
