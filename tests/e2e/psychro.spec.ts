import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The psychrometry lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Psychrometry lab: relative humidity, wet bulb, low pressure, cold air, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('psychrometric');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 250');
  await page.getByTestId('lab-psychrometry').click();
  await expect(page).toHaveURL(/\/lab\/psychro$/);

  await expect(page.getByTestId('ps-answer')).toHaveText('At 35 °C and 40 % relative humidity: ω = 14.13 g/kg, dew point 19.38 °C, wet bulb 23.93 °C, h = 71.47 kJ/kg.');
  await expect(page.getByTestId('ps-summary')).toHaveText('pv = 2.251 kPa, v = 0.8928 m³/kg dry air, degree of saturation 0.3864.');
  await expect(page.getByTestId('ps-line-2')).toHaveText('Humidity ratio ω = 0.622·pv / (p − pv) = 0.622 × 2.251 / (101.325 − 2.251) = 0.01413 kg/kg (14.13 g per kg of dry air).');
  await expect(page.getByTestId('lab-note')).toHaveText('Saturation pressure at the dry bulb 35 °C (Hyland–Wexler): pws = 5.628 kPa.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Vapour pressure pv = φ·pws = 0.4 × 5.628 = 2.251 kPa.');
  await both(page, '/lab/psychro summer', findings);

  // Dry and wet bulb from a sling psychrometer.
  await page.getByTestId('ps-example-1').click();
  await expect(page.getByTestId('ps-answer')).toHaveText('At 30 °C and 49.97 % relative humidity: ω = 13.3 g/kg, dew point 18.44 °C, wet bulb 22 °C, h = 64.19 kJ/kg.');
  await expect(page.getByTestId('ps-line-2')).toHaveText('Vapour pressure pv = ω·p / (0.622 + ω) = 2.122 kPa, so the relative humidity φ = pv / pws = 49.97 %.');

  // Low pressure, then cold dry air with a dew point below 0 °C.
  await page.getByTestId('ps-example-2').click();
  await expect(page.getByTestId('ps-answer')).toHaveText('At 20 °C and 60 % relative humidity: ω = 11.1 g/kg, dew point 12.01 °C, wet bulb 14.72 °C, h = 48.31 kJ/kg.');
  await page.getByTestId('ps-example-4').click();
  await expect(page.getByTestId('ps-answer')).toHaveText('At 5 °C and 10 % relative humidity: ω = 0.536 g/kg, dew point below 0 °C, wet bulb below 0 °C, h = 6.376 kJ/kg.');
  await expect(page.getByTestId('ps-line-3')).toHaveText('Dew point: the vapour pressure 0.08725 kPa is below pws at 0 °C (0.6112 kPa), so the dew point is below 0 °C (a frost point, not computed here).');
  await both(page, '/lab/psychro cold', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ps-mode-wb').click();
  await page.getByTestId('ps-x').fill('9');
  await expect(page.getByTestId('ps-error')).toContainText('The wet bulb cannot be warmer than the dry bulb.');
  await expect(page.getByTestId('ps-answer')).toHaveText('At 5 °C and 10 % relative humidity: ω = 0.536 g/kg, dew point below 0 °C, wet bulb below 0 °C, h = 6.376 kJ/kg.');
  await page.getByTestId('ps-t').fill('75');
  await expect(page.getByTestId('ps-error')).toContainText('Keep the dry-bulb temperature between 0 and 60 °C.');
  await page.getByTestId('ps-example-0').click();
  await expect(page.getByTestId('ps-error')).toHaveCount(0);
  await expect(page.getByTestId('ps-answer')).toHaveText('At 35 °C and 40 % relative humidity: ω = 14.13 g/kg, dew point 19.38 °C, wet bulb 23.93 °C, h = 71.47 kJ/kg.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=psychro&seed=7');
  const set = practiceSet(7, 5, ['psychro']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Psychrometry of moist air');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
