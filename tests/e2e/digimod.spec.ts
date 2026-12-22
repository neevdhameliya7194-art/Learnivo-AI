import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The digital modulation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Digital modulation lab: QAM and PSK constellations, bandwidth, error rates, padding, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('constellation');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 550');
  await page.getByTestId('lab-digital').click();
  await expect(page).toHaveURL(/\/lab\/digimod$/);

  await expect(page.getByTestId('dm-answer')).toHaveText('16-QAM sends 4 bits per symbol: 10 kbit/s is 2.5 kbaud in 3.75 kHz with roll-off 0.5 (2.667 bit/s/Hz); d_min = 0.6325 at Es = 1, and at Eb/N0 = 10 dB the symbol error rate is 0.007004.');
  await expect(page.getByTestId('dm-working')).toContainText('d_min = √(6/(16 − 1)) = 0.6325, the same as the closest pair found by checking every pair. Peak-to-average energy 1.8 (2.553 dB).');
  await expect(page.getByTestId('dm-errors')).toContainText('so Es/N0 = k·Eb/N0 = 40.');
  await expect(page.getByTestId('dm-errors')).toContainText('= 0.007004; bit error rate ≈ Ps/k = 0.001751.');
  await expect(page.getByTestId('dm-gray')).toContainText('all 24 pairs of nearest neighbours differ in exactly one bit');
  await expect(page.getByTestId('dm-table')).toContainText('1011');
  await expect(page.getByTestId('dm-padded')).toHaveCount(0);
  await both(page, '/lab/digimod 16-QAM', findings);

  // Same M as PSK: closer points, more errors.
  await page.getByTestId('dm-scheme-psk').click();
  await expect(page.getByTestId('dm-answer')).toHaveText('16-PSK sends 4 bits per symbol: 10 kbit/s is 2.5 kbaud in 3.75 kHz with roll-off 0.5 (2.667 bit/s/Hz); d_min = 0.3902 at Es = 1, and at Eb/N0 = 10 dB the symbol error rate is about 0.081.');

  await page.getByTestId('dm-example-1').click();
  await expect(page.getByTestId('dm-answer')).toHaveText('QPSK sends 2 bits per symbol: 2 kbit/s is 1 kbaud in 1.25 kHz with roll-off 0.25 (1.6 bit/s/Hz); d_min = 1.414 at Es = 1, and at Eb/N0 = 8 dB the symbol error rate is 3.818 × 10⁻⁴.');
  await expect(page.getByTestId('dm-errors')).toContainText('QPSK: Pb = Q(√(2Eb/N0)) and Ps = 2Q − Q² = 3.818 × 10⁻⁴; bit error rate = 1.909 × 10⁻⁴.');

  await page.getByTestId('dm-example-4').click();
  await expect(page.getByTestId('dm-answer')).toHaveText('64-QAM sends 6 bits per symbol: 60 kbit/s is 10 kbaud in 13.5 kHz with roll-off 0.35 (4.444 bit/s/Hz); d_min = 0.3086 at Es = 1, and at Eb/N0 = 18 dB the symbol error rate is 3.811 × 10⁻⁵.');
  await expect(page.getByTestId('dm-padded')).toHaveText('7 bits do not split evenly into 6-bit symbols, so 5 zeros were added at the end.');
  await expect(page.getByTestId('dm-gray')).toContainText('all 112 pairs');
  await both(page, '/lab/digimod 64-QAM', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('dm-m').fill('32');
  await expect(page.getByTestId('dm-error')).toHaveText('For square QAM the number of symbols M is one of 4, 16, 64. Showing the last answer that worked.');
  await expect(page.getByTestId('dm-answer')).toContainText('64-QAM sends 6 bits per symbol');
  await page.getByTestId('dm-example-2').click();
  await page.getByTestId('dm-bits').fill('1012');
  await expect(page.getByTestId('dm-error')).toContainText('The bits to send may only contain 0 and 1');
  await expect(page.getByTestId('dm-answer')).toHaveText('8-PSK sends 3 bits per symbol: 9 kbit/s is 3 kbaud in 3 kHz with roll-off 0 (3 bit/s/Hz); d_min = 0.7654 at Es = 1, and at Eb/N0 = 12 dB the symbol error rate is about 1.901 × 10⁻⁴.');
  await page.getByTestId('dm-bits').fill('101 110 011');
  await expect(page.getByTestId('dm-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=digimod&seed=7');
  const set = practiceSet(7, 5, ['digimod']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Digital modulation (PSK and QAM)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
