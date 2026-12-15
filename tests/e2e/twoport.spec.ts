import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The two-port lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Two-port lab: T network, transistor h parameters, series resistor, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('two-port');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 297');
  await page.getByTestId('lab-two-port').click();
  await expect(page).toHaveURL(/\/lab\/twoport$/);

  await expect(page.getByTestId('tp-answer')).toHaveText('Reciprocal, not symmetric; with RL = 100 Ω the input resistance is 27.33 Ω and V2/V1 = 0.4878.');
  await expect(page.getByTestId('tp-summary')).toHaveText('Given as Z (impedance); 5 of 5 parameter sets exist for this network.');
  await expect(page.getByTestId('tp-set-abcd')).toHaveText('ABCD (transmission): V1 = A·V2 + B·(−I2);  I1 = C·V2 + D·(−I2), with A = 1.5, B = 55 Ω, C = 0.05 S, D = 2.5.');
  await expect(page.getByTestId('tp-line-3')).toHaveText('Equivalent T: series arms z11 − z12 = 10 Ω and z22 − z12 = 30 Ω, shunt arm z12 = 20 Ω.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Y (admittance): I1 = y11·V1 + y12·V2;  I2 = y21·V1 + y22·V2, with y11 = 0.04545 S, y12 = −0.01818 S, y21 = −0.01818 S, y22 = 0.02727 S.');
  await both(page, '/lab/twoport T network', findings);

  // A transistor in common emitter: not reciprocal, large voltage gain.
  await page.getByTestId('tp-example-3').click();
  await expect(page.getByTestId('tp-answer')).toHaveText('Not reciprocal; with RL = 10000 Ω the input resistance is 999.2 Ω and V2/V1 = −403.6.');
  await expect(page.getByTestId('tp-set-y')).toHaveText('Y (admittance): I1 = y11·V1 + y12·V2;  I2 = y21·V1 + y22·V2, with y11 = 9.091 × 10⁻⁴ S, y12 = −2.273 × 10⁻⁷ S, y21 = 0.04545 S, y22 = 1.264 × 10⁻⁵ S.');
  await expect(page.getByTestId('tp-line-4')).toHaveText('Voltage gain V2/V1 = −403.6; current gain IL/I1 = −I2/I1 = −40.32.');
  await both(page, '/lab/twoport transistor', findings);

  // A series resistor has no Z parameters.
  await page.getByTestId('tp-example-2').click();
  await expect(page.getByTestId('tp-set-z')).toHaveText('Z parameters do not exist: the open-circuit equations cannot be solved for V1 and V2 (Δy = 0 or the ports are shorted).');
  await expect(page.getByTestId('tp-answer')).toHaveText('Reciprocal and symmetric; with RL = 40 Ω the input resistance is 50 Ω and V2/V1 = 0.8.');

  // Mistakes keep the last answer.
  await page.getByTestId('tp-params').fill('1 10 0');
  await expect(page.getByTestId('tp-error')).toContainText('Type the four parameters in the order A B C D, such as 1.6 62 0.02 1.4.');
  await expect(page.getByTestId('tp-answer')).toHaveText('Reciprocal and symmetric; with RL = 40 Ω the input resistance is 50 Ω and V2/V1 = 0.8.');
  await page.getByTestId('tp-params').fill('1 10 0 1');
  await page.getByTestId('tp-load').fill('0');
  await expect(page.getByTestId('tp-error')).toContainText('The load resistance RL must be a number more than 0.');
  await page.getByTestId('tp-example-0').click();
  await expect(page.getByTestId('tp-error')).toHaveCount(0);
  await expect(page.getByTestId('tp-answer')).toHaveText('Reciprocal, not symmetric; with RL = 100 Ω the input resistance is 27.33 Ω and V2/V1 = 0.4878.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=twoport&seed=7');
  const set = practiceSet(7, 5, ['twoport']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Two-port parameters');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
