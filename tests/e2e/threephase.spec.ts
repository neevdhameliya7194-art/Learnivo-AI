import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The three-phase lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('three-phase lab: star and delta, resistive and capacitive loads, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('three-phase');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 123');
  await page.getByTestId('lab-three-phase').click();
  await expect(page).toHaveURL(/\/lab\/threephase$/);

  await expect(page.getByTestId('tp-answer')).toHaveText('Star load: 12.8 kW at a line current of 23.094 A');
  await expect(page.getByTestId('tp-line-z')).toHaveText('Impedance of each phase: |Z| = √(R² + X²) = √(8² + 6²) = 10 Ω, angle 36.87°');
  await expect(page.getByTestId('tp-line-vph')).toHaveText('Phase voltage: Vph = VL/√3 = 400/√3 = 230.94 V');
  await expect(page.getByTestId('tp-line-iph')).toHaveText('Phase current: Iph = Vph/|Z| = 230.94/10 = 23.094 A');
  await expect(page.getByTestId('tp-line-il')).toHaveText('Line current: IL = Iph = 23.094 A (each line feeds one phase)');
  await expect(page.getByTestId('tp-line-pf')).toHaveText('Power factor: cos φ = R/|Z| = 8/10 = 0.8 lagging');
  await expect(page.getByTestId('tp-line-p')).toHaveText('Real power: P = √3 × VL × IL × cos φ = √3 × 400 × 23.094 × 0.8 = 12.8 kW');
  await expect(page.getByTestId('tp-line-q')).toHaveText('Reactive power: Q = √3 × VL × IL × sin φ = √3 × 400 × 23.094 × 0.6 = 9.6 kVAR (absorbed by the inductive load)');
  await expect(page.getByTestId('tp-line-s')).toHaveText('Apparent power: S = √3 × VL × IL = √3 × 400 × 23.094 = 16 kVA');
  await expect(page.getByTestId('tp-line-check')).toHaveText('Check: P = 3 × Iph² × R = 3 × 23.094² × 8 = 12.8 kW');
  await expect(page.getByTestId('tp-other')).toHaveText('Connected in delta instead, the same impedances would draw a line current of 69.282 A and 38.4 kW: three times as much.');
  await expect(page.getByTestId('tp-table')).toContainText('230.94');
  await both(page, '/lab/threephase star', findings);

  await page.getByTestId('tp-delta').click();
  await expect(page.getByTestId('tp-answer')).toHaveText('Delta load: 38.4 kW at a line current of 69.282 A');
  await expect(page.getByTestId('tp-line-vph')).toHaveText('Phase voltage: Vph = VL = 400 V (each impedance is connected across two lines)');
  await expect(page.getByTestId('tp-line-il')).toHaveText('Line current: IL = √3 × Iph = √3 × 40 = 69.282 A');
  await expect(page.getByTestId('tp-other')).toHaveText('Connected in star instead, the same impedances would draw a line current of 23.094 A and 12.8 kW: one third as much.');

  await page.getByTestId('tp-example-2').click();
  await expect(page.getByTestId('tp-line-z')).toHaveText('Impedance of each phase: Z = R = 20 Ω (purely resistive, angle 0°)');
  await expect(page.getByTestId('tp-line-pf')).toHaveText('Power factor: cos φ = R/|Z| = 1 (unity)');
  await expect(page.getByTestId('tp-line-q')).toHaveText('Reactive power: Q = 0, because the load has no reactance');
  await expect(page.getByTestId('tp-answer')).toHaveText(/^Star load: 8\.611\d kW at a line current of 11\.98 A$/);

  await page.getByTestId('tp-example-3').click();
  await expect(page.getByTestId('tp-line-z')).toHaveText('Impedance of each phase: |Z| = √(R² + X²) = √(12² + 16²) = 20 Ω, angle −53.13°');
  await expect(page.getByTestId('tp-line-pf')).toHaveText('Power factor: cos φ = R/|Z| = 12/20 = 0.6 leading');
  await expect(page.getByTestId('tp-line-q')).toContainText('(supplied by the capacitive load)');
  await both(page, '/lab/threephase capacitive', findings);

  // Mistakes keep the last answer.
  const before = await page.getByTestId('tp-answer').textContent();
  await page.getByTestId('tp-vl').fill('0');
  await expect(page.getByTestId('tp-error')).toContainText('Type the line voltage in volts as a positive number, like 400.');
  await expect(page.getByTestId('tp-answer')).toHaveText(before!);
  await page.getByTestId('tp-vl').fill('230');
  await page.getByTestId('tp-x').fill('j16');
  await expect(page.getByTestId('tp-error')).toContainText('Type the reactance of each phase in ohms, like 6.');
  await page.getByTestId('tp-x').fill('0');
  await page.getByTestId('tp-r').fill('0');
  await expect(page.getByTestId('tp-error')).toContainText('The impedance cannot be zero: give a resistance, a reactance or both.');
  await page.getByTestId('tp-x').fill('10');
  await expect(page.getByTestId('tp-error')).toHaveCount(0);
  await expect(page.getByTestId('tp-line-pf')).toHaveText('Power factor: cos φ = R/|Z| = 0/10 = 0 lagging');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=threephase&seed=7');
  const set = practiceSet(7, 5, ['threephase']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Three-phase loads');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
