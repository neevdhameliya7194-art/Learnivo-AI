import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The waveform lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Latch and flip-flop waveforms lab: edges, transparency, race-around, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('race-around');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 578');
  await page.getByTestId('lab-latch').click();
  await expect(page).toHaveURL(/\/lab\/ffwave$/);

  await expect(page.getByTestId('fw-answer')).toHaveText('Rising-edge D flip-flop: Q = 0011110000111100 over 16 slots, changing at t = 2, 6, 10, 14; 4 rising edges.');
  await expect(page.getByTestId('lab-note')).toHaveText('t = 0: no rising edge, so Q holds 0.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('t = 2: rising edge. Just before it D = 1, so Q = 1.');
  await both(page, '/lab/ffwave D flip-flop', findings);

  await page.getByTestId('fw-example-1').click();
  await expect(page.getByTestId('fw-answer')).toHaveText('D latch: Q = 0010000111111100 over 16 slots, changing at t = 2, 3, 7, 14; 8 slots with CLK = 1.');
  await page.getByTestId('fw-example-3').click();
  await expect(page.getByTestId('fw-answer')).toHaveText('JK latch: Q = 00???????00000 over 14 slots, changing at t = 2, 9; 6 slots with CLK = 1. Q is unknown (?) from t = 2: a toggle while the latch is enabled races around.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('t = 2: CLK = 1, the latch is transparent. J = 1, K = 1 while the latch is enabled: Q keeps toggling (race-around), so it is unknown.');
  await both(page, '/lab/ffwave race-around', findings);

  // On rising edges the same inputs are read before they rise, so Q only holds.
  await page.getByTestId('fw-trigger-rise').click();
  await expect(page.getByTestId('fw-answer')).toHaveText('Rising-edge JK flip-flop: Q = 00000000000000 over 14 slots, never changing; 2 rising edges.');

  await page.getByTestId('fw-example-2').click();
  await expect(page.getByTestId('fw-answer')).toHaveText('Falling-edge JK flip-flop: Q = 00001111000011111111 over 20 slots, changing at t = 4, 8, 12; 4 falling edges.');
  await expect(page.getByTestId('fw-table')).toContainText('12');

  // Mistakes keep the last answer.
  await page.getByTestId('fw-example-0').click();
  await page.getByTestId('fw-kind-jk').click();
  await expect(page.getByTestId('fw-error')).toHaveText('Type the K waveform as 0s and 1s, one per time slot. Showing the last answer that worked.');
  await expect(page.getByTestId('fw-answer')).toContainText('Rising-edge D flip-flop');
  await page.getByTestId('fw-b').fill('0000011111111000');
  await expect(page.getByTestId('fw-error')).toHaveCount(0);
  await expect(page.getByTestId('fw-answer')).toHaveText('Rising-edge JK flip-flop: Q = 0011110000111111 over 16 slots, changing at t = 2, 6, 10; 4 rising edges.');
  await page.getByTestId('fw-q0').fill('2');
  await expect(page.getByTestId('fw-error')).toHaveText('The starting output Q₀ is 0 or 1. Showing the last answer that worked.');

  await page.getByTestId('fw-example-5').click();
  await expect(page.getByTestId('fw-answer')).toHaveText('Rising-edge SR flip-flop: Q = 0011110000????00 over 16 slots, changing at t = 2, 6, 10, 14; 4 rising edges. Q is unknown (?) from t = 10: S = R = 1 is not allowed.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ffwave&seed=7');
  const set = practiceSet(7, 5, ['ffwave']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Latch and flip-flop waveforms');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
