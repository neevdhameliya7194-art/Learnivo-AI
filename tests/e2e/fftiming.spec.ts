import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The flip-flop timing lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Flip-flop timing lab: setup, hold, skew, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('setup');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 421');
  await page.getByTestId('lab-flip-flop').click();
  await expect(page).toHaveURL(/\/lab\/fftiming$/);

  await expect(page.getByTestId('ft-answer')).toHaveText('Tmin = 5.5 ns, fmax = 181.8 MHz; at 10 ns setup slack 4.5 ns (met), hold slack 1.2 ns (met).');
  await expect(page.getByTestId('ft-line').nth(1)).toHaveText('Setup: the latest data arrives at tcq + tpd = 1 + 4 = 5 ns and must be steady tsu before the next capturing edge at T + skew, so T ≥ tcq + tpd + tsu − skew = 5 + 0.5 = 5.5 ns');
  await expect(page.getByTestId('ft-line').nth(5)).toHaveText('Hold does not depend on the clock period. Positive skew gives setup more time but eats into the hold margin.');
  await both(page, '/lab/fftiming met', findings);

  await page.getByTestId('ft-example-1').click();
  await expect(page.getByTestId('ft-answer')).toHaveText('Tmin = 12 ns, fmax = 83.33 MHz; at 10 ns setup slack −2 ns (violated), hold slack 3.5 ns (met).');
  await expect(page.getByTestId('ft-line').nth(3)).toHaveText('At T = 10 ns: setup slack = T − Tmin = 10 − 12 = −2 ns, a setup violation: slow the clock to at least 12 ns or shorten the longest path');

  await page.getByTestId('ft-example-2').click();
  await expect(page.getByTestId('ft-answer')).toHaveText('Tmin = 3.5 ns, fmax = 285.7 MHz; at 5 ns setup slack 1.5 ns (met), hold slack −0.5 ns (violated).');
  await expect(page.getByTestId('ft-line').nth(5)).toHaveText('A hold violation cannot be fixed by slowing the clock: add at least 0.5 ns of delay (buffers) to the shortest path or reduce the skew.');
  await both(page, '/lab/fftiming hold violation', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ft-tcd').fill('5');
  await expect(page.getByTestId('ft-error')).toContainText('The shortest logic delay cannot be more than the longest logic delay.');
  await expect(page.getByTestId('ft-answer')).toHaveText('Tmin = 3.5 ns, fmax = 285.7 MHz; at 5 ns setup slack 1.5 ns (met), hold slack −0.5 ns (violated).');
  await page.getByTestId('ft-tcd').fill('0.4');
  await expect(page.getByTestId('ft-error')).toHaveCount(0);
  // Removing the skew fixes hold and costs setup margin.
  await page.getByTestId('ft-skew').fill('0');
  await expect(page.getByTestId('ft-answer')).toHaveText('Tmin = 4.5 ns, fmax = 222.2 MHz; at 5 ns setup slack 0.5 ns (met), hold slack 0.5 ns (met).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fftiming&seed=7');
  const set = practiceSet(7, 5, ['fftiming']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Flip-flop setup and hold timing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
