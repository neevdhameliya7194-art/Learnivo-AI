import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The op-amp lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('op-amp lab: five circuits, saturation, switching circuit, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('op-amp');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 101');
  await page.getByTestId('lab-op-amp').click();
  await expect(page).toHaveURL(/\/lab\/opamp$/);

  await expect(page.getByTestId('opamp-title')).toHaveText('Inverting amplifier');
  await expect(page.getByTestId('opamp-answer')).toHaveText('Vout = −5 V');
  await expect(page.getByTestId('opamp-line-0')).toHaveText('Gain = −Rf/R1 = −100/10 = −10');
  await expect(page.getByTestId('opamp-line-1')).toHaveText('Vout = gain × Vin = −10 × 0.5 = −5 V');
  await expect(page.getByTestId('opamp-line-2')).toContainText('the input current is Vin/R1 = 0.5/10 = 0.05 mA');
  await expect(page.getByTestId('opamp-note')).toContainText('input resistance of R1 = 10 kΩ');
  await both(page, '/lab/opamp inverting', findings);

  await page.getByTestId('opamp-example-1').click();
  await expect(page.getByTestId('opamp-answer')).toHaveText('Vout = −2 V');
  await expect(page.getByTestId('opamp-line-0')).toHaveText('Gain = 1 + Rf/R1 = 1 + 9/1 = 10');

  await page.getByTestId('opamp-example-2').click();
  await expect(page.getByTestId('opamp-title')).toHaveText('Inverting summing amplifier, 2 inputs');
  await expect(page.getByTestId('opamp-line-0')).toHaveText('Vout = −Rf(V1/R1 + V2/R2) = −10 × (1/10 + 2/10) = −10 × 0.3 = −3 V');
  await expect(page.getByTestId('opamp-note')).toHaveText('With equal input resistors this is −(Rf/R)(V1 + V2): an adder with gain −1.');
  // Half of the optional third input is a mistake; both halves make three inputs.
  await page.getByTestId('opamp-r3').fill('10');
  await expect(page.getByTestId('opamp-error')).toContainText('V3 (V): type a voltage, like 0.5 or -2.');
  await expect(page.getByTestId('opamp-answer')).toHaveText('Vout = −3 V');
  await page.getByTestId('opamp-v3').fill('-3');
  await expect(page.getByTestId('opamp-error')).toHaveCount(0);
  await expect(page.getByTestId('opamp-title')).toHaveText('Inverting summing amplifier, 3 inputs');
  await expect(page.getByTestId('opamp-answer')).toHaveText('Vout = 0 V');
  await both(page, '/lab/opamp summing', findings);

  await page.getByTestId('opamp-example-3').click();
  await expect(page.getByTestId('opamp-answer')).toHaveText('Vout = 1.5 V');
  await expect(page.getByTestId('opamp-line-0')).toHaveText('Vout = (R2/R1)(V2 − V1) = (50/10) × (1.5 − 1.2) = 5 × 0.3 = 1.5 V');

  // Saturation at the supply.
  await page.getByTestId('opamp-example-4').click();
  await expect(page.getByTestId('opamp-answer')).toHaveText('Vout ≈ −15 V (saturated)');
  await expect(page.getByTestId('opamp-line-3')).toHaveText('The ideal answer −50 V is beyond the ±15 V supply, so the output saturates at about −15 V and the formulas above no longer hold.');
  await page.getByTestId('opamp-supply').fill('60');
  await expect(page.getByTestId('opamp-answer')).toHaveText('Vout = −50 V');
  await page.getByTestId('opamp-supply').fill('0');
  await expect(page.getByTestId('opamp-error')).toContainText('Supply: type the supply voltage as a positive number, like 15 for ±15 V.');
  await page.getByTestId('opamp-supply').fill('15');

  // Switching circuit keeps what was typed and fills what the new circuit needs.
  await page.getByTestId('opamp-kind-follower').click();
  await expect(page.getByTestId('opamp-title')).toHaveText('Voltage follower (buffer)');
  await expect(page.getByTestId('opamp-answer')).toHaveText('Vout = 0.5 V');
  await expect(page.getByTestId('opamp-r1')).toHaveCount(0);
  await page.getByTestId('opamp-kind-difference').click();
  await expect(page.getByTestId('opamp-error')).toHaveCount(0);
  await expect(page.getByTestId('opamp-r2')).toHaveValue('50');
  await expect(page.getByTestId('opamp-answer')).toHaveText('Vout ≈ 15 V (saturated)');

  // Mistakes keep the last answer.
  await page.getByTestId('opamp-r1').fill('0');
  await expect(page.getByTestId('opamp-error')).toContainText('R1, both input resistors (kΩ): type a resistance greater than 0, like 10.');
  await expect(page.getByTestId('opamp-answer')).toHaveText('Vout ≈ 15 V (saturated)');
  await page.getByTestId('opamp-r1').fill('10');
  await page.getByTestId('opamp-v1').fill('half');
  await expect(page.getByTestId('opamp-error')).toContainText('type a voltage, like 0.5 or -2.');
  await page.getByTestId('opamp-v1').fill('0.5');
  await expect(page.getByTestId('opamp-answer')).toHaveText('Vout = 5 V');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=opamp&seed=7');
  const set = practiceSet(7, 5, ['opamp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Op-amp amplifiers');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
