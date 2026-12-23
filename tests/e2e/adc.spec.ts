import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The ADC lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Successive-approximation ADC lab: bit trials, register, figures, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('successive');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 572');
  await page.getByTestId('lab-successive-approximation').click();
  await expect(page).toHaveURL(/\/lab\/adc$/);

  await expect(page.getByTestId('adc-answer')).toHaveText(
    'Vin = 3.3 V gives code 168 (10101000), which stands for 3.281 V. Quantisation error 18.75 mV, with one LSB = 19.53 mV. The conversion takes 8 clocks = 8 µs.',
  );
  await expect(page.getByTestId('lab-note')).toHaveText('Bit 7 (worth 2.5 V): try 10000000, the DAC gives 2.5 V. Vin = 3.3 V ≥ 2.5 V, so keep the 1.');
  await expect(page.getByTestId('adc-register')).toHaveAccessibleName('Register after bit 7: 10000000.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Bit 6 (worth 1.25 V): try 11000000, the DAC gives 3.75 V. Vin = 3.3 V < 3.75 V, so clear it to 0.');
  await expect(page.getByTestId('adc-register')).toHaveAccessibleName('Register after bit 6: 10000000.');
  await expect(page.getByTestId('adc-table')).toContainText('10110000');
  await expect(page.getByTestId('adc-figures')).toContainText('255 clocks = 255 µs');
  await both(page, '/lab/adc 8-bit', findings);

  await page.getByTestId('adc-example-2').click();
  await expect(page.getByTestId('adc-answer')).toHaveText(
    'Vin = 1.234 V gives code 382 (0101111110), which stands for 1.231 V. Quantisation error 2.945 mV, with one LSB = 3.223 mV. The conversion takes 10 clocks = 5 µs.',
  );
  await expect(page.getByTestId('adc-figures')).toContainText('1023');
  await both(page, '/lab/adc 10-bit', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('adc-vin').fill('4');
  await expect(page.getByTestId('adc-error')).toContainText('Vin must be between 0 and Vref (3.3 V).');
  await expect(page.getByTestId('adc-answer')).toContainText('code 382 (0101111110)');
  await page.getByTestId('adc-vin').fill('2');
  await page.getByTestId('adc-bits').fill('8');
  await page.getByTestId('adc-vref').fill('5');
  await page.getByTestId('adc-clock').fill('1000');
  await expect(page.getByTestId('adc-error')).toHaveCount(0);
  await expect(page.getByTestId('adc-answer')).toHaveText(
    'Vin = 2 V gives code 102 (01100110), which stands for 1.992 V. Quantisation error 7.813 mV, with one LSB = 19.53 mV. The conversion takes 8 clocks = 8 µs.',
  );

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=adc&seed=7');
  const set = practiceSet(7, 5, ['adc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Successive-approximation ADC');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
