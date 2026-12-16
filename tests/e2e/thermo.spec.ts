import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The thermodynamics lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('thermodynamics lab: gas processes, cycle efficiency, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-tag-thermodynamics-and-fluids').click();
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 20 of 315');
  await page.getByTestId('lab-thermodynamics').click();
  await expect(page).toHaveURL(/\/lab\/thermo$/);

  // Isothermal compression of 1 kg of air from 100 to 500 kPa at 300 K.
  await expect(page.getByTestId('thermo-work')).toHaveText('W = −138.6 kJ (done on the gas)');
  await expect(page.getByTestId('thermo-heat')).toHaveText('Q = −138.6 kJ (rejected), ΔU = 0 kJ, ΔH = 0 kJ, ΔS = −0.4619 kJ/K');
  await expect(page.getByTestId('thermo-states')).toHaveText('State 1: 100 kPa, 0.861 m³, 300 K. State 2: 500 kPa, 0.1722 m³, 300 K.');
  await expect(page.getByTestId('thermo-step')).toHaveCount(6);
  await expect(page.getByTestId('thermo-step').nth(2)).toHaveText('3. Work W = mRT ln(V₂/V₁) = 1 × 0.287 × 300 × ln(0.2) = −138.6 kJ.');
  await both(page, '/lab/thermo isothermal', findings);

  await page.getByTestId('thermo-process-adiabatic').click();
  await expect(page.getByTestId('thermo-work')).toHaveText('W = −125.7 kJ (done on the gas)');
  await expect(page.getByTestId('thermo-heat')).toContainText('Q = 0 kJ, ΔU = 125.7 kJ');
  await expect(page.getByTestId('thermo-states')).toContainText('State 2: 500 kPa, 0.2727 m³, 475 K.');

  // Constant pressure: the final pressure can no longer be the given value.
  await page.getByTestId('thermo-process-isobaric').click();
  await expect(page.getByTestId('thermo-end-P')).toHaveCount(0);
  await page.getByTestId('thermo-end-T').click();
  await page.getByTestId('thermo-value').fill('600');
  await expect(page.getByTestId('thermo-work')).toHaveText('W = 86.1 kJ (done by the gas)');
  await expect(page.getByTestId('thermo-heat')).toContainText('Q = 301.5 kJ (supplied)');
  await both(page, '/lab/thermo isobaric', findings);

  // Mistakes keep the last answer on screen.
  await page.getByTestId('thermo-t1').fill('-5');
  await expect(page.getByTestId('thermo-error')).toHaveText('The first temperature must be above 0 K. For °C, add 273.15. Showing the last answer that worked.');
  await expect(page.getByTestId('thermo-work')).toHaveText('W = 86.1 kJ (done by the gas)');
  await page.getByTestId('thermo-t1').fill('300');
  await page.getByTestId('thermo-process-polytropic').click();
  await page.getByTestId('thermo-n').fill('1');
  await expect(page.getByTestId('thermo-error')).toContainText('n = 1 is the isothermal process. Choose Isothermal instead.');

  // Cycles.
  await page.getByRole('tab', { name: 'Cycle efficiency' }).click();
  await expect(page.getByTestId('thermo-efficiency')).toHaveText('Carnot efficiency = 62.5%');
  await expect(page.getByTestId('thermo-cycle-step').first()).toHaveText('1. η = 1 − T_L ÷ T_H = 1 − 300 ÷ 800 = 62.5%.');
  await page.getByTestId('thermo-cycle-otto').click();
  await expect(page.getByTestId('thermo-efficiency')).toHaveText('Otto efficiency = 56.47%');
  await page.getByTestId('thermo-cycle-diesel').click();
  await expect(page.getByTestId('thermo-efficiency')).toHaveText('Diesel efficiency = 63.16%');
  await both(page, '/lab/thermo cycle', findings);
  await page.getByTestId('thermo-rc').fill('1');
  await expect(page.getByTestId('thermo-cycle-error')).toHaveText('The cut-off ratio must be more than 1 and less than the compression ratio.');

  // Practise: answers with a unit and a real minus sign are accepted.
  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('2 topics chosen.');
  await page.goto('/lab/practice?topic=gaswork,cycle&seed=6');
  const set = practiceSet(6, 5, ['gaswork', 'cycle']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText(q.name);
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
