import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The FIR design lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('FIR window design lab: windows, high-pass, short filters, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('sinc');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 318');
  await page.getByTestId('lab-fir').click();
  await expect(page).toHaveURL(/\/lab\/firwin$/);

  await expect(page.getByTestId('fw-answer')).toHaveText('21-tap low-pass with a Hamming window: −6.005 dB at 1000 Hz, stopband attenuation 49.83 dB.');
  await expect(page.getByTestId('fw-line').nth(5)).toHaveText('Transition band ≈ 8π/N rad/sample = 1524 Hz wide, so the passband ends near 238.1 Hz and the stopband starts near 1762 Hz');
  await expect(page.getByTestId('fw-taps')).toContainText('0.25');
  await both(page, '/lab/firwin hamming', findings);

  await page.getByTestId('fw-blackman').click();
  await expect(page.getByTestId('fw-line').nth(5)).toHaveText('Transition band ≈ 12π/N rad/sample = 2286 Hz wide, so no passband is left (more taps needed), and the stopband starts near 2143 Hz');
  await page.getByTestId('fw-example-1').click();
  await expect(page.getByTestId('fw-answer')).toHaveText('51-tap low-pass with a Rectangular window: −5.915 dB at 1000 Hz, stopband attenuation 20.4 dB.');
  await page.getByTestId('fw-example-2').click();
  await expect(page.getByTestId('fw-answer')).toHaveText('31-tap high-pass with a Blackman window: −6.021 dB at 200 Hz, stopband attenuation 73.88 dB.');
  await expect(page.getByTestId('fw-line').nth(5)).toHaveText('Transition band ≈ 12π/N rad/sample = 193.5 Hz wide, so the stopband ends near 103.2 Hz and the passband starts near 296.8 Hz');
  await both(page, '/lab/firwin high-pass', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fw-n').fill('30');
  await expect(page.getByTestId('fw-error')).toContainText('Use an odd whole number of taps, such as 21, so the filter has a centre tap. Showing the last answer that worked.');
  await expect(page.getByTestId('fw-answer')).toContainText('31-tap high-pass');
  await page.getByTestId('fw-n').fill('31');
  await expect(page.getByTestId('fw-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=firwin&seed=7');
  const set = practiceSet(7, 5, ['firwin']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('FIR filter coefficients by windowing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
