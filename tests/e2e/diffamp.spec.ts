import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The differential amplifier lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Differential amplifier lab: gains, CMRR, large signals, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('common-mode');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 696');
  await page.getByTestId('lab-differential').click();
  await expect(page).toHaveURL(/\/lab\/diffamp$/);

  await expect(page.getByTestId('da-answer')).toHaveText('Differential gain 96.15, common-mode gain 0.349, CMRR 275.5 (48.8 dB), each transistor at 0.5 mA.');
  await expect(page.getByTestId('da-out')).toHaveText('Output at the second collector: 384.6 mV (384.6 mV from the difference, 0 mV from the common part). Differential input resistance 10.4 kΩ.');
  await expect(page.getByTestId('da-steps')).toContainText('re = 26 mV / IE = 26/0.5 = 52 Ω.');
  await both(page, '/lab/diffamp 1 mA', findings);
  await page.getByTestId('da-example-2').click();
  await expect(page.getByTestId('da-out')).toHaveText('The difference of 60 mV is not small beside 26 mV, so the straight-line gain does not hold: transistor 1 already takes 90.95% of the tail current.');
  await both(page, '/lab/diffamp large signal', findings);
  await page.getByTestId('da-example-3').click();
  await expect(page.getByTestId('da-answer')).toContainText('Not a working amplifier: VC would be −1.872 V');

  // Mistakes keep the last answer.
  await page.getByTestId('da-rc').fill('0');
  await expect(page.getByTestId('da-error')).toContainText('RC in kΩ must be a number from 0.01 to 1000.');
  await expect(page.getByTestId('da-answer')).toContainText('Not a working amplifier');
  await page.getByTestId('da-example-1').click();
  await expect(page.getByTestId('da-error')).toHaveCount(0);
  await expect(page.getByTestId('da-out')).toContainText('Output at the second collector: −3.49 mV');
  // A bigger tail resistor alone leaves the CMRR where it was.
  await page.getByTestId('da-re').fill('30');
  await expect(page.getByTestId('da-answer')).toContainText('CMRR 275.5 (48.8 dB)');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=diffamp&seed=7');
  const set = practiceSet(7, 5, ['diffamp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Differential amplifier');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
