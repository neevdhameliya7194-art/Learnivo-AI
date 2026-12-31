import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The load curve lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Load curve lab: energy, average, load, demand and capacity factors, duration curve, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('load-duration');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 815');
  await page.getByTestId('lab-load').click();
  await expect(page).toHaveURL(/\/lab\/loadcurve$/);

  await expect(page.getByTestId('lc-answer')).toHaveText('The station supplies 1360 kWh in the day: an average of 56.67 kW against a maximum demand of 100 kW, so the load factor is 56.67%. The demand factor is 0.6667, the plant capacity factor is 45.33% and the reserve is 25 kW.');
  await expect(page.getByTestId('lc-step-0')).toHaveText('Energy = 6 × 20 + 4 × 50 + 6 × 80 + 4 × 100 + 4 × 40 = 1360 kWh');
  await expect(page.getByTestId('lc-step-1')).toHaveText('Average load = energy / 24 h = 1360 / 24 = 56.67 kW');
  await expect(page.getByTestId('lc-step-2')).toHaveText('Maximum demand = 100 kW, held for 4 h');
  await expect(page.getByTestId('lc-step-3')).toHaveText('Load factor = average / maximum = 56.67 / 100 = 0.5667 (56.67%)');
  await expect(page.getByTestId('lc-step-4')).toHaveText('Demand factor = maximum demand / connected load = 100 / 150 = 0.6667');
  await expect(page.getByTestId('lc-step-5')).toHaveText('Plant capacity factor = average / capacity = 56.67 / 125 = 0.4533 (45.33%)');
  await expect(page.getByTestId('lc-step-6')).toHaveText('Utilisation factor = maximum / capacity = 100 / 125 = 0.8, leaving a reserve of 25 kW');
  await expect(page.getByTestId('lc-table')).toContainText('18');
  await both(page, '/lab/loadcurve five blocks', findings);

  await page.getByTestId('lc-example-1').click();
  await expect(page.getByTestId('lc-answer')).toHaveText('The station supplies 8400 kWh in the day: an average of 350 kW against a maximum demand of 500 kW, so the load factor is 70%. The demand factor is 0.625, the plant capacity factor is 58.33% and the reserve is 100 kW.');
  await both(page, '/lab/loadcurve three shifts', findings);

  await page.getByTestId('lc-example-2').click();
  await expect(page.getByTestId('lc-answer')).toHaveText('The station supplies 1440 kWh in the day: an average of 60 kW against a maximum demand of 60 kW, so the load factor is 100%. The demand factor is 1, the plant capacity factor is 100% and the reserve is 0 kW.');

  await page.getByTestId('lc-example-3').click();
  await expect(page.getByTestId('lc-answer')).toHaveText('The station supplies 540 kWh in the day: an average of 22.5 kW against a maximum demand of 90 kW, so the load factor is 25%. The demand factor is 0.75, the plant capacity factor is 22.5% and the reserve is 10 kW.');
  await expect(page.getByTestId('lc-step-0')).toHaveText('Energy = 18 × 0 + 6 × 90 = 540 kWh');
  await both(page, '/lab/loadcurve evening peak', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('lc-example-0').click();
  await page.getByTestId('lc-capacity').fill('90');
  await expect(page.getByTestId('lc-error')).toHaveText('The plant capacity cannot be less than the maximum demand of 100 kW. Showing the last answer that worked.');
  await expect(page.getByTestId('lc-answer')).toContainText('the plant capacity factor is 45.33% and the reserve is 25 kW');
  await page.getByTestId('lc-capacity').fill('200');
  await expect(page.getByTestId('lc-error')).toHaveCount(0);
  await expect(page.getByTestId('lc-answer')).toHaveText('The station supplies 1360 kWh in the day: an average of 56.67 kW against a maximum demand of 100 kW, so the load factor is 56.67%. The demand factor is 0.6667, the plant capacity factor is 28.33% and the reserve is 100 kW.');
  await page.getByTestId('lc-blocks').fill('6x20, 4x50');
  await expect(page.getByTestId('lc-error')).toHaveText('The hours must add up to 24 for one day; yours add up to 10. Showing the last answer that worked.');
  await expect(page.getByTestId('lc-answer')).toContainText('The station supplies 1360 kWh in the day');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=loadcurve&seed=7');
  const set = practiceSet(7, 5, ['loadcurve']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Load curve and load factor');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
