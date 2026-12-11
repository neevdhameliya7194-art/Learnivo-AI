import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The rectifier lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('rectifier lab: half-wave, centre-tap and bridge, diode drops, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('rectifier');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 134');
  await page.getByTestId('lab-rectifiers').click();
  await expect(page).toHaveURL(/\/lab\/rectifier$/);

  await expect(page.getByTestId('rect-answer')).toHaveText("Vdc = 5.402 V, Idc = 54.02 mA, ripple factor 1.211");
  await expect(page.getByTestId('rect-line-vm')).toHaveText("Peak secondary voltage: Vm = √2 × Vrms = 1.414 × 12 = 16.97 V");
  await expect(page.getByTestId('rect-line-vdc')).toHaveText("Average (DC) load voltage: Vdc = Vp/π = 0.3183 × 16.97 = 5.402 V");
  await expect(page.getByTestId('rect-line-eff')).toHaveText("Rectification efficiency: η = Pdc/Pac = (Vdc/Vrms)² = 40.53%");
  await expect(page.getByTestId('rect-line-piv')).toHaveText("Peak inverse voltage: each diode must stand PIV = Vm = 16.97 V when it is off");
  await expect(page.getByTestId('rect-line-freq')).toHaveText("Ripple frequency: one pulse per cycle, so it is the supply frequency, 50 Hz");
  await both(page, '/lab/rectifier half-wave', findings);

  await page.getByTestId('rect-kind-centre').click();
  await expect(page.getByTestId('rect-answer')).toHaveText("Vdc = 10.8 V, Idc = 108 mA, ripple factor 0.4834");
  await expect(page.getByTestId('rect-line-piv')).toHaveText("Peak inverse voltage: the diode that is off sees both halves of the secondary, so each diode must stand PIV = 2Vm = 33.94 V");
  await expect(page.getByTestId('rect-line-freq')).toHaveText("Ripple frequency: both half-cycles reach the load, so it is 2 × 50 = 100 Hz");
  await expect(page.getByTestId('rect-line-eff')).toHaveText("Rectification efficiency: η = Pdc/Pac = (Vdc/Vrms)² = 81.06%");
  await page.getByTestId('rect-kind-bridge').click();
  await page.getByTestId('rect-drop').click();
  await expect(page.getByTestId('rect-answer')).toHaveText("Vdc = 9.913 V, Idc = 99.13 mA, ripple factor 0.4834");
  await expect(page.getByTestId('rect-line-vp')).toHaveText("Peak load voltage: Vp = Vm − 2 × 0.7 = 16.97 − 1.4 = 15.57 V (two diodes conduct in series)");
  await both(page, '/lab/rectifier bridge with drops', findings);

  await page.getByTestId('rect-ideal').click();
  await page.getByTestId('rect-example-1').click();
  await expect(page.getByTestId('rect-line-idc')).toHaveText("DC load current: Idc = Vdc/RL = 207.1/10 = 20.71 A");
  await expect(page.getByTestId('rect-line-pdc')).toHaveText("DC power in the load: Pdc = Vdc × Idc = 4288 W");
  await expect(page.getByTestId('rect-line-freq')).toHaveText("Ripple frequency: both half-cycles reach the load, so it is 2 × 60 = 120 Hz");

  // Mistakes keep the last answer.
  await page.getByTestId('rect-load').fill("x");
  await expect(page.getByTestId('rect-error')).toContainText("Load resistance: \"x\" is not a positive number.");
  await expect(page.getByTestId('rect-line-idc')).toHaveText("DC load current: Idc = Vdc/RL = 207.1/10 = 20.71 A");
  await page.getByTestId('rect-load').fill("10");
  await expect(page.getByTestId('rect-error')).toHaveCount(0);
  await page.getByTestId('rect-drop').click();
  await page.getByTestId('rect-vrms').fill("0.9");
  await expect(page.getByTestId('rect-error')).toContainText("The peak voltage 1.273 V is not more than the diode drop of 1.4 V, so the diodes never conduct.");
  await page.getByTestId('rect-ideal').click();
  await expect(page.getByTestId('rect-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rectifier&seed=7');
  const set = practiceSet(7, 5, ['rectifier']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Rectifier output');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
