import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The amplitude modulation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Amplitude modulation lab: index, envelope, power, overmodulation, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('sideband');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 498');
  await page.getByTestId('lab-amplitude').click();
  await expect(page).toHaveURL(/\/lab\/ammod$/);

  await expect(page.getByTestId('amm-answer')).toHaveText('μ = 0.5 (50% modulation): side frequencies at 995 kHz and 1.005 MHz of 25 V each, bandwidth 10 kHz; total power 112.5 W, of which 12.5 W (11.11%) is in the sidebands.');
  await expect(page.getByTestId('amm-working')).toContainText('Pc = Ac²/(2R) = 100²/(2 × 50) = 100 W; each sideband μ²Pc/4 = 6.25 W');
  await expect(page.getByTestId('amm-working')).toContainText('the antenna current rises by √(1 + μ²/2) = 1.061 times');
  await expect(page.getByTestId('amm-table')).toContainText('SSB-SC');
  await expect(page.getByTestId('amm-over')).toHaveCount(0);
  await both(page, '/lab/ammod broadcast', findings);

  await page.getByTestId('amm-example-2').click();
  await expect(page.getByTestId('amm-answer')).toHaveText('μ = 0.5 (50% modulation): side frequencies at 98 kHz and 102 kHz of 2.5 V each, bandwidth 4 kHz; total power 5.625 W, of which 625 mW (11.11%) is in the sidebands.');
  await expect(page.getByTestId('amm-working')).toContainText('Ac = (Vmax + Vmin)/2 = 10 V and Am = (Vmax − Vmin)/2 = 5 V');

  await page.getByTestId('amm-example-3').click();
  await expect(page.getByTestId('amm-answer')).toHaveText('μ = 1.5 (150% modulation, overmodulated): side frequencies at 190 kHz and 210 kHz of 7.5 V each, bandwidth 20 kHz; total power 2.125 W, of which 1.125 W (52.94%) is in the sidebands.');
  await expect(page.getByTestId('amm-over')).toContainText('goes negative (to −5 V)');
  await both(page, '/lab/ammod overmodulated', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('amm-fm').fill('500');
  await expect(page.getByTestId('amm-error')).toContainText('The carrier frequency must be higher than the message frequency');
  await expect(page.getByTestId('amm-answer')).toContainText('μ = 1.5 (150% modulation');
  await page.getByTestId('amm-example-0').click();
  await page.getByTestId('amm-b').fill('5');
  await page.getByTestId('amm-a').fill('20');
  await page.getByTestId('amm-fc').fill('100');
  await page.getByTestId('amm-fm').fill('1');
  await expect(page.getByTestId('amm-error')).toHaveCount(0);
  await expect(page.getByTestId('amm-answer')).toHaveText('μ = 0.25 (25% modulation): side frequencies at 99 kHz and 101 kHz of 2.5 V each, bandwidth 2 kHz; total power 4.125 W, of which 125 mW (3.03%) is in the sidebands.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ammod&seed=7');
  const set = practiceSet(7, 5, ['ammod']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Amplitude modulation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
