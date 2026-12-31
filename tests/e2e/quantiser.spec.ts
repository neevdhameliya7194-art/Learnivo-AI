import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The PCM quantiser lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('PCM quantiser lab: levels, step, codes, rebuilt values, SQNR, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('quantiser');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 818');
  await page.getByTestId('lab-pcm').click();
  await expect(page).toHaveURL(/\/lab\/quantiser$/);

  await expect(page.getByTestId('pq-answer')).toHaveText('3 bits give 8 levels 1 V apart, so no sample is off by more than 0.5 V. The 7 samples become 21 bits: 101 111 110 100 011 001 000. A full-scale sine would have an SQNR of about 19.82 dB.');
  await expect(page.getByTestId('pq-step-0')).toHaveText('Levels L = 2^n = 2^3 = 8');
  await expect(page.getByTestId('pq-step-1')).toHaveText('Step Δ = (Vmax − Vmin) / L = 8 / 8 = 1 V, so the error is at most Δ/2 = 0.5 V');
  await expect(page.getByTestId('pq-step-2')).toHaveText('Sample 1: level = ⌊(1.3 + 4) / 1⌋ = 5, code 101, rebuilt at −4 + 5.5 × 1 = 1.5 V, error 0.2 V');
  await expect(page.getByTestId('pq-step-3')).toHaveText('Quantisation noise power = Δ²/12 = 0.08333 V²');
  await expect(page.getByTestId('pq-step-4')).toHaveText('SQNR of a full-scale sine ≈ 6.02 × 3 + 1.76 = 19.82 dB');
  await expect(page.getByTestId('pq-step-5')).toHaveText('These samples: signal power 5.463 V², error power 0.02714 V², SQNR = 10 log₁₀(5.463 / 0.02714) = 23.04 dB');
  await expect(page.getByTestId('pq-table')).toContainText('−3.5');
  await both(page, '/lab/quantiser textbook', findings);

  await page.getByTestId('pq-example-1').click();
  await expect(page.getByTestId('pq-answer')).toHaveText('4 bits give 16 levels 0.5 V apart, so no sample is off by more than 0.25 V. The 7 samples become 28 bits: 1010 1111 1100 1001 0110 0011 0001. A full-scale sine would have an SQNR of about 25.84 dB.');
  await expect(page.getByTestId('pq-step-2')).toHaveText('Sample 1: level = ⌊(1.3 + 4) / 0.5⌋ = 10, code 1010, rebuilt at −4 + 10.5 × 0.5 = 1.25 V, error −0.05 V');
  await both(page, '/lab/quantiser four bits', findings);

  await page.getByTestId('pq-example-2').click();
  await expect(page.getByTestId('pq-answer')).toHaveText('2 bits give 4 levels 2.5 V apart, so no sample is off by more than 1.25 V. The 4 samples become 8 bits: 11 10 01 00. A full-scale sine would have an SQNR of about 13.8 dB.');

  await page.getByTestId('pq-example-3').click();
  await expect(page.getByTestId('pq-answer')).toHaveText('8 bits give 256 levels 0.007813 V apart, so no sample is off by more than 0.003906 V. The 4 samples become 32 bits: 11000000 11110011 01100000 10000000. A full-scale sine would have an SQNR of about 49.92 dB.');
  await expect(page.getByTestId('pq-step-3')).toHaveText('Quantisation noise power = Δ²/12 = 5.086 × 10^−6 V²');
  await both(page, '/lab/quantiser eight bits', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pq-example-0').click();
  await page.getByTestId('pq-bits').fill('9');
  await expect(page.getByTestId('pq-error')).toHaveText('Use 1 to 8 bits per sample. Showing the last answer that worked.');
  await expect(page.getByTestId('pq-answer')).toContainText('3 bits give 8 levels 1 V apart');
  await page.getByTestId('pq-bits').fill('5');
  await expect(page.getByTestId('pq-error')).toHaveCount(0);
  await expect(page.getByTestId('pq-answer')).toHaveText('5 bits give 32 levels 0.25 V apart, so no sample is off by more than 0.125 V. The 7 samples become 35 bits: 10101 11110 11001 10010 01101 00110 00010. A full-scale sine would have an SQNR of about 31.86 dB.');
  await page.getByTestId('pq-samples').fill('1.3, -4.5');
  await expect(page.getByTestId('pq-error')).toHaveText('Every sample must lie between −4 V and +4 V; −4.5 V is outside that range. Showing the last answer that worked.');
  await expect(page.getByTestId('pq-answer')).toContainText('5 bits give 32 levels');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=quantiser&seed=7');
  const set = practiceSet(7, 5, ['quantiser']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('PCM uniform quantiser');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
