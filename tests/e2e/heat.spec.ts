import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The heat conduction lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('heat conduction lab: one layer, a composite wall with convection, direction, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('thermal resistance');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 139');
  await page.getByTestId('lab-heat').click();
  await expect(page).toHaveURL(/\/lab\/heat$/);

  await expect(page.getByTestId('heat-answer')).toHaveText('Q = 608.7 W, from side 1 to side 2');
  await expect(page.getByTestId('heat-total')).toHaveText('There is one resistance: R = 0.032857 K/W');
  await expect(page.getByTestId('heat-q')).toHaveText('Q = (T₁ − T₂)/R = (25 − 5)/0.032857 = 608.7 W');
  await expect(page.getByTestId('heat-flux')).toHaveText('Heat flux q = Q/A = 608.7/10 = 60.87 W/m²');
  await expect(page.getByTestId('heat-u')).toHaveText('Overall coefficient U = 1/(RA) = 1/(0.032857 × 10) = 3.0435 W/m²·K, so Q = UA(T₁ − T₂)');
  await expect(page.getByTestId('heat-row-0')).toHaveText('brick: R = L/(kA) = 0.23/(0.7 × 10) = 0.032857 K/W');
  await expect(page.getByTestId('heat-control')).toHaveText('With a single layer the whole temperature drop is across it.');
  await expect(page.getByTestId('heat-temps')).toContainText('Surface on side 1');
  await both(page, '/lab/heat one layer', findings);

  await page.getByTestId('heat-example-1').click();
  await expect(page.getByTestId('heat-answer')).toHaveText('Q = 14.144 W, from side 1 to side 2');
  await expect(page.getByTestId('heat-total')).toHaveText('Resistances in series add: R = 0.125 + 0.32857 + 1.25 + 0.024 + 0.04 = 1.7676 K/W');
  await expect(page.getByTestId('heat-q')).toHaveText('Q = (T₁ − T₂)/R = (22 − (−3))/1.7676 = 14.144 W');
  await expect(page.getByTestId('heat-row-0')).toHaveText('Convection, side 1: R = 1/(h₁A) = 1/(8 × 1) = 0.125 K/W');
  await expect(page.getByTestId('heat-control')).toHaveText('insulation has the largest resistance, 70.718% of the total, so it takes the same share of the temperature drop.');
  await expect(page.getByTestId('heat-temps')).toContainText('Fluid on side 1');
  await expect(page.getByTestId('heat-temps')).toContainText('Between brick and insulation');
  await expect(page.getByTestId('heat-temps')).toContainText('15.58');
  await expect(page.getByTestId('heat-temps')).toContainText('−2.09');
  await expect(page.getByTestId('heat-table')).toContainText('17.68');
  await both(page, '/lab/heat composite', findings);

  await page.getByTestId('heat-example-2').click();
  await expect(page.getByTestId('heat-answer')).toHaveText('Q = 2015.7 W, from side 1 to side 2');
  await expect(page.getByTestId('heat-row-2')).toHaveText('steel: R = L/(kA) = 0.006/(45 × 2) = 6.6667 × 10⁻⁵ K/W');
  await expect(page.getByTestId('heat-temps')).toContainText('732.03');

  await page.getByTestId('heat-example-3').click();
  await expect(page.getByTestId('heat-answer')).toHaveText('Q = 176.47 W, from side 1 to side 2');
  // Double glazing: an air gap cuts the heat loss.
  await page.getByTestId('heat-layers').fill('glass 4 0.8\nair gap 10 0.026\nglass 4 0.8');
  await expect(page.getByTestId('heat-answer')).toHaveText('Q = 53.608 W, from side 1 to side 2');
  await expect(page.getByTestId('heat-control')).toContainText('air gap has the largest resistance, 68.729% of the total');

  // Direction, equal temperatures and mistakes that keep the last answer.
  await page.getByTestId('heat-example-0').click();
  await page.getByTestId('heat-hot').fill('5');
  await page.getByTestId('heat-cold').fill('25');
  await expect(page.getByTestId('heat-answer')).toHaveText('Q = 608.7 W, from side 2 to side 1');
  await page.getByTestId('heat-cold').fill('5');
  await expect(page.getByTestId('heat-answer')).toHaveText('Q = 0 W: both sides are at the same temperature');
  await page.getByTestId('heat-layers').fill('brick 230');
  await expect(page.getByTestId('heat-error')).toContainText('Layer 1 ("brick 230") needs two numbers: the thickness in mm and the conductivity in W/m·K.');
  await expect(page.getByTestId('heat-answer')).toHaveText('Q = 0 W: both sides are at the same temperature');
  await page.getByTestId('heat-layers').fill('brick 230 0.7');
  await page.getByTestId('heat-area').fill('0');
  await expect(page.getByTestId('heat-error')).toContainText('Type the area in m² as a positive number, like 10.');
  await page.getByTestId('heat-area').fill('10');
  await page.getByTestId('heat-h1').fill('x');
  await expect(page.getByTestId('heat-error')).toContainText('The convection coefficient on side 1 must be a positive number in W/m²·K, like 10, or left empty.');
  await page.getByTestId('heat-h1').fill('');
  await expect(page.getByTestId('heat-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=heat&seed=7');
  const set = practiceSet(7, 5, ['heat']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Heat conduction through a wall');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
