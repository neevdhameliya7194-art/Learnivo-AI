import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The clutch lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Clutch lab: plate, multi-plate and cone clutches, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('clutch');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 507');
  await page.getByTestId('lab-clutches').click();
  await expect(page).toHaveURL(/\/lab\/clutch$/);

  await expect(page.getByTestId('cl-answer')).toHaveText('Uniform wear: T = 300 N·m, 47.12 kW; uniform pressure: T = 304 N·m, 47.75 kW.');
  await expect(page.getByTestId('cl-line').nth(1)).toHaveText('Uniform pressure (new clutch): p = W/π(R² − r²) = 4000/π(150² − 100²) = 0.1019 N/mm²');
  await expect(page.getByTestId('cl-line').nth(3)).toHaveText('Uniform wear (worn clutch): p·r = C = W/2π(R − r) = 12.73 N/mm; largest pressure at the inner edge C/r = 0.1273 N/mm², least at the outer edge C/R = 0.08488 N/mm²');
  await both(page, '/lab/clutch single plate', findings);

  await page.getByTestId('cl-example-1').click();
  await expect(page.getByTestId('cl-answer')).toHaveText('Uniform wear: T = 180 N·m, 18.85 kW; uniform pressure: T = 183.7 N·m, 19.24 kW.');
  await expect(page.getByTestId('cl-line').nth(6)).toHaveText('Uniform pressure gives 2.083% more torque; designers use uniform wear because it is the safer (lower) value for a clutch in service');

  await page.getByTestId('cl-example-2').click();
  await expect(page.getByTestId('cl-answer')).toHaveText('Uniform wear: T = 173.3 N·m, 18.14 kW; uniform pressure: T = 173.5 N·m, 18.17 kW.');
  await expect(page.getByTestId('cl-line').nth(0)).toHaveText('R = 160 mm, r = 140 mm, 1 pair of contact surfaces, semi-cone angle 12.5° (sin α = 0.2164), face width b = (R − r)/sin α = 92.4 mm');
  await both(page, '/lab/clutch cone', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cl-din').fill('400');
  await expect(page.getByTestId('cl-error')).toContainText('The inner diameter must be smaller than the outer diameter.');
  await expect(page.getByTestId('cl-answer')).toHaveText('Uniform wear: T = 173.3 N·m, 18.14 kW; uniform pressure: T = 173.5 N·m, 18.17 kW.');
  await page.getByTestId('cl-din').fill('280');
  await expect(page.getByTestId('cl-error')).toHaveCount(0);
  await page.getByTestId('cl-n').fill('2.5');
  await expect(page.getByTestId('cl-error')).toContainText('The number of contact surfaces must be a whole number.');
  await page.getByTestId('cl-n').fill('1');
  await expect(page.getByTestId('cl-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=clutch&seed=7');
  const set = practiceSet(7, 5, ['clutch']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Friction clutches');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
