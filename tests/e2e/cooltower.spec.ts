import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Cooling tower lab: range, approach, water balance, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('blowdown');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 829');
  await page.getByTestId('lab-cooling').click();
  await expect(page).toHaveURL(/\/lab\/cooltower$/);

  await expect(page.getByTestId('ctw-answer')).toHaveText('Range 10 °C, approach 5 °C, effectiveness 66.67%. The tower needs 20.4 m³ of new water an hour.');
  await expect(page.getByTestId('ctw-heat')).toHaveText('Heat rejected: 1000 × 1000 × 4.187 × 10 ÷ 3600 = 11630 kW, or 3307 tons of refrigeration.');
  await expect(page.getByTestId('ctw-blow')).toHaveText('Blowdown (drained on purpose): 15.3 ÷ (4 − 1) − 0.2 = 4.9 m³/h.');
  await both(page, '/lab/cooltower power plant', findings);
  await page.getByTestId('ctw-example-1').click();
  await expect(page.getByTestId('ctw-eff')).toHaveText('Effectiveness: 8 ÷ (8 + 2) = 80%.');
  await page.getByTestId('ctw-example-2').click();
  await expect(page.getByTestId('ctw-blow')).toHaveText('Blowdown: none. Drift alone carries so much salt away that the water reaches only 4.825 cycles, not 6.');
  // Mistakes keep the last answer.
  await page.getByTestId('ctw-wet').fill('32');
  await expect(page.getByTestId('ctw-error')).toHaveText('The water cannot be cooled to the wet-bulb temperature or below it. Showing the last answer that worked.');
  await expect(page.getByTestId('ctw-answer')).toContainText('4.825 m³');
  await page.getByTestId('ctw-wet').fill('31.5');
  await expect(page.getByTestId('ctw-error')).toHaveCount(0);
  await page.getByTestId('ctw-cycles').fill('20');
  await both(page, '/lab/cooltower close approach', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cooltower&seed=7');
  const set = practiceSet(7, 5, ['cooltower']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Cooling towers');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
