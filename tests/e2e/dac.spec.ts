import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The DAC lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('DAC lab: R-2R ladder, weighted resistors, bit toggles, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('r-2r');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 413');
  await page.getByTestId('lab-digital-to-analog').click();
  await expect(page).toHaveURL(/\/lab\/dac$/);

  // 4-bit R-2R with Vref = 10 V and Rf = R: Vout = −10 × 11/16.
  await expect(page.getByTestId('dac-answer')).toHaveText('1011 = 11 of 15: Vout = −6.875 V. Step 0.625 V, full scale −9.375 V, resolution 6.667 % of full scale.');
  await expect(page.getByTestId('dac-step-3')).toHaveText('3. Vout = −Rf × I = −10 kΩ × 0.6875 mA = −6.875 V. One step (D = 1) is 0.625 V and full scale (D = 15) is −9.375 V.');
  await expect(page.getByTestId('dac-table')).toContainText('0.0625');
  await both(page, '/lab/dac ladder', findings);

  // Switching bit 2 on gives 1111, full scale.
  await page.getByTestId('dac-bit-2').click();
  await expect(page.getByTestId('dac-bits')).toHaveValue('1111');
  await expect(page.getByTestId('dac-answer')).toHaveText('1111 = 15 of 15: Vout = −9.375 V. Step 0.625 V, full scale −9.375 V, resolution 6.667 % of full scale.');

  await page.getByTestId('dac-example-2').click();
  await expect(page.getByTestId('dac-answer')).toHaveText('1011 = 11 of 15: Vout = −6.875 V. Step 0.625 V, full scale −9.375 V, resolution 6.667 % of full scale.');
  await expect(page.getByTestId('dac-step-2')).toContainText('from 10 kΩ for the MSB to 80 kΩ for the LSB (a spread of 8 : 1)');
  await page.getByTestId('dac-example-3').click();
  await expect(page.getByTestId('dac-answer')).toHaveText('110101 = 53 of 63: Vout = −19.88 V. Step 0.375 V, full scale −23.63 V, resolution 1.587 % of full scale.');
  await both(page, '/lab/dac weighted', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('dac-bits').fill('1021');
  await expect(page.getByTestId('dac-error')).toHaveText('Enter the digital input as 1s and 0s, such as 1011. Showing the last answer that worked.');
  await expect(page.getByTestId('dac-answer')).toContainText('110101 = 53 of 63');
  await page.getByTestId('dac-bits').fill('1011');
  await page.getByTestId('dac-vref').fill('0');
  await expect(page.getByTestId('dac-error')).toContainText('The reference voltage must be between −100 V and 100 V, and not 0.');
  await page.getByTestId('dac-vref').fill('10');
  await page.getByTestId('dac-r').fill('10');
  await page.getByTestId('dac-rf').fill('10');
  await expect(page.getByTestId('dac-error')).toHaveCount(0);
  await expect(page.getByTestId('dac-answer')).toHaveText('1011 = 11 of 15: Vout = −13.75 V. Step 1.25 V, full scale −18.75 V, resolution 6.667 % of full scale.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dac&seed=7');
  const set = practiceSet(7, 5, ['dac']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('R-2R and weighted DACs');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
