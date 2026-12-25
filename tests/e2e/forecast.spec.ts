import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The forecasting lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Forecasting lab: exponential smoothing, moving average, error measures, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('forecasting');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 719');
  await page.getByTestId('lab-forecasting').click();
  await expect(page).toHaveURL(/\/lab\/forecast$/);

  await expect(page.getByTestId('fc-answer')).toHaveText('Exponential smoothing with α = 0.3 forecasts 145 for period 9. Scored on periods 2 to 8: MAD 11.89, MSE 170, MAPE 8.26%.');
  await expect(page.getByTestId('fc-step-0')).toHaveText('F1 = A1 = 120 (the first forecast is set to the first actual value)');
  await expect(page.getByTestId('fc-step-1')).toHaveText('F2 = 0.3 × 120 + 0.7 × 120 = 120');
  await expect(page.getByTestId('fc-step-2')).toHaveText('F3 = 0.3 × 132 + 0.7 × 120 = 123.6');
  await expect(page.getByTestId('fc-step-3')).toHaveText('F4 = 0.3 × 128 + 0.7 × 123.6 = 124.9');
  await expect(page.getByTestId('fc-step-4')).toHaveText('… and so on to F9 = 0.3 × 158 + 0.7 × 139.4 = 145');
  await expect(page.getByTestId('fc-step-5')).toHaveText('MAD = sum of |actual − forecast| / periods scored = 83.25 / 7 = 11.89');
  await expect(page.getByTestId('fc-step-6')).toHaveText('Bias (mean error) = 11.89: on average the forecasts run below the actual values.');
  await expect(page.getByTestId('fc-table')).toContainText('18.61');
  await expect(page.getByTestId('fc-options')).toContainText('90.73');
  await expect(page.getByTestId('fc-options')).toContainText('lowest MSE');
  await both(page, '/lab/forecast smoothing', findings);

  await page.getByTestId('fc-example-1').click();
  await expect(page.getByTestId('fc-answer')).toHaveText('A 3-period moving average forecasts 151 for period 9. Scored on periods 4 to 8: MAD 9.733, MSE 126.9, MAPE 6.57%.');
  await expect(page.getByTestId('fc-step-0')).toHaveText('F4 = (120 + 132 + 128) / 3 = 126.7');
  await expect(page.getByTestId('fc-step-2')).toHaveText('… and so on to F9 = (150 + 145 + 158) / 3 = 151');
  await expect(page.getByTestId('fc-options')).toContainText('61.04');
  await both(page, '/lab/forecast moving average', findings);

  await page.getByTestId('fc-example-2').click();
  await expect(page.getByTestId('fc-answer')).toHaveText('Exponential smoothing with α = 0.8 forecasts 155.5 for period 9. Scored on periods 2 to 8: MAD 7.918, MSE 90.73, MAPE 5.503%.');

  await page.getByTestId('fc-example-3').click();
  await expect(page.getByTestId('fc-answer')).toHaveText('Exponential smoothing with α = 0.2 forecasts 50.19 for period 9. Scored on periods 2 to 8: MAD 1.322, MSE 2.395, MAPE 2.628%.');

  // A scored month with no sales: MAPE cannot be worked out, so it is left out.
  await page.getByTestId('fc-example-4').click();
  await expect(page.getByTestId('fc-answer')).toHaveText('A 2-period moving average forecasts 10 for period 7. Scored on periods 3 to 6: MAD 5.875, MSE 55.94.');
  await both(page, '/lab/forecast zero month', findings);

  // Switching the method resets the setting to a sensible value.
  await page.getByTestId('fc-method-ses').click();
  await expect(page.getByTestId('fc-param')).toHaveValue('0.3');
  await page.getByTestId('fc-method-ma').click();
  await expect(page.getByTestId('fc-param')).toHaveValue('3');

  // Mistakes keep the last answer.
  await page.getByTestId('fc-example-1').click();
  await page.getByTestId('fc-param').fill('8');
  await expect(page.getByTestId('fc-error')).toHaveText('With 8 values the window can be 2 to 7 periods. Showing the last answer that worked.');
  await expect(page.getByTestId('fc-answer')).toContainText('A 3-period moving average forecasts 151');
  await page.getByTestId('fc-param').fill('4');
  await expect(page.getByTestId('fc-error')).toHaveCount(0);
  await expect(page.getByTestId('fc-answer')).toHaveText('A 4-period moving average forecasts 147.3 for period 9. Scored on periods 5 to 8: MAD 10.94, MSE 141.7, MAPE 7.303%.');
  await page.getByTestId('fc-data').fill('120, abc');
  await expect(page.getByTestId('fc-error')).toHaveText('“abc” is not a number of 0 or more. Use values such as 120 or 13.5. Showing the last answer that worked.');
  await expect(page.getByTestId('fc-answer')).toContainText('A 4-period moving average forecasts 147.3');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=forecast&seed=7');
  const set = practiceSet(7, 5, ['forecast']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Forecasting: moving average and smoothing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
