import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The ripple counter lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('ripple counter lab: flip-flops, reset gate, fmax, divided output, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('asynchronous');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 561');
  await page.getByTestId('lab-ripple').click();
  await expect(page).toHaveURL(/\/lab\/ripple$/);

  const steps = page.getByTestId('rp-step');
  await expect(page.getByTestId('rp-answer')).toHaveText('Mod-10: 4 flip-flops, clear when Q3, Q1 = 1; fmax 25 MHz; Q3 at 10 kHz');
  await expect(page.getByTestId('rp-seq')).toHaveText('Count sequence (Q3 … Q0): 0000, 0001, 0010, 0011, 0100, 0101, 0110, 0111, 1000, 1001, then back to 0000.');
  await expect(steps.nth(2)).toHaveText('Each flip-flop toggles on the falling edge of the one before, so the change from 0111 to 1000 ripples through 4 flip-flops: settling time n·tpd = 4 × 10 = 40 ns.');
  await expect(steps.nth(4)).toHaveText('The last flip-flop Q3 goes through one cycle per 10 clock pulses: f = 100/10 = 10 kHz, high for 2 of 10 counts (duty cycle 20%).');
  await both(page, '/lab/ripple decade', findings);

  await page.getByTestId('rp-example-1').click();
  await expect(page.getByTestId('rp-answer')).toHaveText('Mod-6: 3 flip-flops, clear when Q2, Q1 = 1; fmax 16.67 MHz; Q2 at 10 kHz');
  await page.getByTestId('rp-example-2').click();
  await expect(page.getByTestId('rp-answer')).toHaveText('Mod-16: 4 flip-flops, no reset gate; fmax 25 MHz; Q3 at 10 kHz');
  await expect(steps.nth(1)).toHaveText('16 is a power of two, so the 4 flip-flops count 0 to 15 and wrap round on their own: no reset gate.');
  await both(page, '/lab/ripple mod-16', findings);
  await page.getByTestId('rp-example-3').click();
  await expect(page.getByTestId('rp-answer')).toHaveText('Mod-12: 4 flip-flops, clear when Q3, Q2 = 1; fmax 10 MHz; Q3 at 83.33 kHz');
  await page.getByTestId('rp-example-4').click();
  await expect(steps.nth(3)).toHaveText('Largest clock: fmax = 1/(n·tpd) = 1/40 ns = 25 MHz. The chosen 30 MHz clock is faster than this, so the counter would show wrong states.');

  // A large modulus shortens the sequence text.
  await page.getByTestId('rp-modulus').fill('100');
  await expect(page.getByTestId('rp-answer')).toHaveText('Mod-100: 7 flip-flops, clear when Q6, Q5, Q2 = 1; fmax 14.29 MHz; Q6 at 300 kHz');
  await expect(page.getByTestId('rp-seq')).toHaveText('Count sequence (Q6 … Q0): 0000000, 0000001, 0000010, 0000011, 0000100, 0000101, 0000110, 0000111, …, 1100010, 1100011, then back to 0000000.');
  await both(page, '/lab/ripple mod-100', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rp-modulus').fill('1');
  await expect(page.getByTestId('rp-error')).toHaveText('A counter needs a modulus of at least 2. Showing the last answer that worked.');
  await expect(page.getByTestId('rp-answer')).toHaveText('Mod-100: 7 flip-flops, clear when Q6, Q5, Q2 = 1; fmax 14.29 MHz; Q6 at 300 kHz');
  await page.getByTestId('rp-modulus').fill('10');
  await page.getByTestId('rp-tpd').fill('0');
  await expect(page.getByTestId('rp-error')).toContainText('Type the flip-flop delay in ns as a positive number, like 10.');
  await page.getByTestId('rp-tpd').fill('10');
  await expect(page.getByTestId('rp-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ripple&seed=7');
  const set = practiceSet(7, 5, ['ripple']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Ripple counters');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
