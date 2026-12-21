import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The aliasing lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('sampling and aliasing lab: Nyquist rate, folding, units, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('alias');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 2 of 481');
  await page.getByTestId('lab-sampling').click();
  await expect(page).toHaveURL(/\/lab\/aliasing$/);

  const steps = page.getByTestId('al-step');
  await expect(page.getByTestId('al-answer')).toHaveText('fs = 10 Hz is below the Nyquist rate 14 Hz: 7 appears as 3 Hz.');
  await expect(steps).toHaveText([
    'Highest frequency fmax = 7 Hz, so the Nyquist rate is 2·fmax = 14 Hz; the folding frequency is fs/2 = 5 Hz.',
    '3 Hz is below fs/2, so it is kept as 3 Hz.',
    '7 Hz: nearest multiple of fs is 1 × 10 = 10 Hz, so it appears at |7 − 10| = 3 Hz.',
    '3 Hz and 7 Hz land on the same 3 Hz, so after sampling they cannot be told apart.',
  ]);
  await both(page, '/lab/aliasing below', findings);

  await page.getByTestId('al-example-1').click();
  await expect(page.getByTestId('al-answer')).toHaveText('fs = 20 Hz is above the Nyquist rate 14 Hz: no aliasing.');
  await page.getByTestId('al-example-2').click();
  await expect(page.getByTestId('al-answer')).toHaveText('fs = 24 Hz is below the Nyquist rate 46 Hz: 23 appears as 1 Hz.');
  await page.getByTestId('al-example-3').click();
  await expect(page.getByTestId('al-answer')).toHaveText('fs = 44.1 kHz is below the Nyquist rate 60 kHz: 30 appears as 14.1 kHz.');
  await expect(steps.nth(2)).toHaveText('30 kHz: nearest multiple of fs is 1 × 44.1 = 44.1 kHz, so it appears at |30 − 44.1| = 14.1 kHz.');
  await both(page, '/lab/aliasing audio', findings);
  await page.getByTestId('al-example-4').click();
  await expect(page.getByTestId('al-answer')).toHaveText('fs = 10 Hz equals the Nyquist rate: 5 Hz sits exactly at fs/2, so sample faster in practice.');
  await expect(steps.nth(1)).toHaveText('5 Hz is exactly at fs/2: a cosine survives, but a sine would be sampled at its zeros.');

  // Units and far-off frequencies.
  await page.getByTestId('al-unit-MHz').click();
  await page.getByTestId('al-freqs').fill('25 40 8');
  await page.getByTestId('al-fs').fill('8');
  await expect(page.getByTestId('al-answer')).toHaveText('fs = 8 MHz is below the Nyquist rate 80 MHz: 25 appears as 1, 40 appears as 0, 8 appears as 0 MHz.');
  await both(page, '/lab/aliasing far', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('al-freqs').fill('25 x');
  await expect(page.getByTestId('al-error')).toHaveText('"x" is not a frequency; type positive numbers like 3 or 7.5. Showing the last answer that worked.');
  await expect(page.getByTestId('al-answer')).toHaveText('fs = 8 MHz is below the Nyquist rate 80 MHz: 25 appears as 1, 40 appears as 0, 8 appears as 0 MHz.');
  await page.getByTestId('al-freqs').fill('500');
  await expect(page.getByTestId('al-error')).toContainText('A frequency of more than 50 × fs is hard to draw; use fs of at least 10.');
  await page.getByTestId('al-fs').fill('0');
  await expect(page.getByTestId('al-error')).toContainText('Type the sampling frequency fs as a positive number, like 10.');
  await page.getByTestId('al-fs').fill('1200');
  await expect(page.getByTestId('al-error')).toHaveCount(0);
  await expect(page.getByTestId('al-answer')).toHaveText('fs = 1200 MHz is above the Nyquist rate 1000 MHz: no aliasing.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=aliasing&seed=7');
  const set = practiceSet(7, 5, ['aliasing']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Sampling and aliasing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
