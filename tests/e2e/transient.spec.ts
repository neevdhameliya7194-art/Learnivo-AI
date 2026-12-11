import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The RC and RL transient lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('RC and RL transient lab: charging, discharging, inductors, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('time constant');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 142');
  await page.getByTestId('lab-rc').click();
  await expect(page).toHaveURL(/\/lab\/transient$/);

  await expect(page.getByTestId('tr-answer')).toHaveText('v_C at 100 ms = 6.321 V');
  await expect(page.getByTestId('tr-tau')).toHaveText('Time constant τ = 100 ms. After about 5τ (500 ms) the circuit has practically settled.');
  await expect(page.getByTestId('tr-line').first()).toHaveText('τ = R × C = 1000 Ω × 100 µF = 100 ms');
  await expect(page.getByTestId('tr-line').nth(3)).toHaveText('v_C(t) = V(1 − e^(−t/τ)) = 6.321 V (63.21% of the final value)');
  await expect(page.getByTestId('tr-table')).toContainText('63.21%');
  await expect(page.getByTestId('tr-table')).toContainText('99.33%');
  await both(page, '/lab/transient RC charging', findings);

  await page.getByTestId('tr-example-1').click();
  await expect(page.getByTestId('tr-answer')).toHaveText('v_C at 200 ms = 0.6767 V');
  await expect(page.getByTestId('tr-line').nth(4)).toHaveText('Current i = −(V/R) e^(−t/τ) = −67.67 µA (flowing out of the capacitor)');
  await page.getByTestId('tr-example-2').click();
  await expect(page.getByTestId('tr-answer')).toHaveText('i_L at 10 ms = 103.8 mA');
  await expect(page.getByTestId('tr-line').nth(1)).toHaveText('Final current = V ÷ R = 12 V ÷ 100 Ω = 120 mA');
  await page.getByTestId('tr-example-3').click();
  await expect(page.getByTestId('tr-answer')).toHaveText('i_L at 5 ms = 44.15 mA');
  await both(page, '/lab/transient RL decay', findings);

  // Switching the circuit keeps the numbers: 100 mH and 1000 Ω settle in a fraction of a millisecond.
  await page.getByTestId('tr-example-0').click();
  await page.getByTestId('tr-rl').click();
  await expect(page.getByTestId('tr-answer')).toHaveText('i_L at 100 ms = 10 mA');
  await expect(page.getByTestId('tr-tau')).toContainText('τ = 100 µs');

  // Mistakes keep the last answer.
  await page.getByTestId('tr-ohms').fill('0');
  await expect(page.getByTestId('tr-error')).toContainText('The resistance (Ω) must be more than 0.');
  await expect(page.getByTestId('tr-answer')).toHaveText('i_L at 100 ms = 10 mA');
  await page.getByTestId('tr-ohms').fill('1000');
  await expect(page.getByTestId('tr-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=transient&seed=7');
  const set = practiceSet(7, 5, ['transient']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('RC and RL transients');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
