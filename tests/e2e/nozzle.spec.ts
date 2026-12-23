import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The nozzle lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Nozzle lab: critical pressure, choking, areas, efficiency, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('nozzle');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 578');
  await page.getByTestId('lab-nozzle').click();
  await expect(page).toHaveURL(/\/lab\/nozzle$/);

  await expect(page.getByTestId('nz-answer')).toHaveText('Throat 5.532 cm², exit 10.68 cm² (Ae/A* = 1.931); exit velocity 695.9 m/s, M = 2.157.');
  await expect(page.getByTestId('nz-line').nth(1)).toHaveText('Critical pressure ratio p*/p0 = (2/(γ + 1))^(γ/(γ − 1)) = 0.5283, so p* = 528.3 kPa and T* = 416.7 K');
  await expect(page.getByTestId('nz-line').nth(2)).toHaveText('Throat (sonic, M = 1): V* = √(γRT*) = 409.2 m/s, ρ* = 4.418 kg/m³, A* = ṁ/(ρ*V*) = 5.532 cm²');
  await expect(page.getByTestId('nz-table')).toContainText('10.68');
  await both(page, '/lab/nozzle air', findings);

  await page.getByTestId('nz-example-1').click();
  await expect(page.getByTestId('nz-answer')).toHaveText('Choked: exit at 264.1 kPa, 366 m/s (M = 1); exit area 19.79 cm² for 2 kg/s.');
  await expect(page.getByTestId('nz-note')).toHaveText('The back pressure 100 kPa is below p* = 264.1 kPa, so the convergent nozzle is choked: the exit stays at p* and the gas expands further outside the nozzle.');
  await page.getByTestId('nz-example-2').click();
  await expect(page.getByTestId('nz-answer')).toHaveText('Throat 5.532 cm², exit 12.31 cm² (Ae/A* = 2.225); exit velocity 660.2 m/s, M = 1.957.');
  await expect(page.getByTestId('nz-line').nth(3)).toHaveText('Exit: pe = 100 kPa, isentropic Te = T0 (pe/p0)^((γ − 1)/γ) = 259 K, actual Te = T0 − η(T0 − Te,s) = 283.1 K');
  await page.getByTestId('nz-example-3').click();
  await expect(page.getByTestId('nz-answer')).toHaveText('Throat 5.138 cm², exit 9.876 cm² (Ae/A* = 1.922); exit velocity 910.9 m/s, M = 1.945.');
  await page.getByTestId('nz-example-4').click();
  await expect(page.getByTestId('nz-answer')).toHaveText('Not choked: exit at 150 kPa, 218.1 m/s (M = 0.6545); exit area 12.12 cm² for 0.5 kg/s.');
  await both(page, '/lab/nozzle subsonic', findings);

  // Switching the kind on the same numbers.
  await page.getByTestId('nz-example-1').click();
  await page.getByTestId('nz-kind-cd').click();
  await expect(page.getByTestId('nz-answer')).toContainText('Throat 19.79 cm²');

  // Mistakes keep the last answer.
  await page.getByTestId('nz-example-0').click();
  await page.getByTestId('nz-pb').fill('1200');
  await expect(page.getByTestId('nz-error')).toHaveText('The back pressure must be below the inlet pressure, or nothing flows. Showing the last answer that worked.');
  await expect(page.getByTestId('nz-answer')).toHaveText('Throat 5.532 cm², exit 10.68 cm² (Ae/A* = 1.931); exit velocity 695.9 m/s, M = 2.157.');
  await page.getByTestId('nz-gamma').fill('1');
  await expect(page.getByTestId('nz-error')).toHaveText('γ (ratio of specific heats) must be above 1 and at most 1.7, such as 1.4 for air. Showing the last answer that worked.');
  await page.getByTestId('nz-gamma').fill('1.4');
  await page.getByTestId('nz-pb').fill('100');
  await expect(page.getByTestId('nz-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=nozzle&seed=7');
  const set = practiceSet(7, 5, ['nozzle']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Nozzle flow');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
