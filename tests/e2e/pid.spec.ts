import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The PID lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('PID lab: P, PD, PID, an unstable loop, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('pid');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 141');
  await page.getByTestId('lab-pid').click();
  await expect(page).toHaveURL(/\/lab\/pid$/);

  const lines = page.getByTestId('pid-line');
  await expect(page.getByTestId('pid-answer')).toHaveText('Overshoot 34.63%, settling time 2.382 s, steady-state error 0.09091');
  await expect(lines.nth(0)).toHaveText('Closed loop: (τ1s + 1)(τ2s + 1) + K(Kd·s + Kp) = 0.5s² + 1.5s + 11 = 0.');
  await expect(lines.nth(1)).toHaveText('All coefficients positive, so the loop is stable: ωn = 4.69 rad/s and ζ = 0.3198 (underdamped).');
  await expect(lines.nth(4)).toHaveText('Check: a second-order loop with ζ = 0.3198 overshoots by e^(−ζπ/√(1 − ζ²)) = 34.63%.');
  await both(page, '/lab/pid p only', findings);

  await page.getByTestId('pid-example-1').click();
  await expect(page.getByTestId('pid-answer')).toHaveText('Overshoot 13.82%, settling time 1.234 s, steady-state error 0.09091');
  await page.getByTestId('pid-example-2').click();
  await expect(page.getByTestId('pid-answer')).toHaveText('Overshoot 20.06%, settling time 1.985 s, steady-state error 0');
  await expect(lines.nth(1)).toHaveText('Routh: all coefficients positive and a2·a1 = 12 > a3·a0 = 2, so the loop is stable.');
  await expect(lines.nth(3)).toHaveText('From the simulated response: rise time (10% to 90%) 0.5099 s, peak 1.201 at 1.175 s, overshoot 20.06%, settling time (2%) 1.985 s.');
  await page.getByTestId('pid-example-3').click();
  await expect(page.getByTestId('pid-answer')).toHaveText('Unstable: the output grows or oscillates without settling');
  await expect(lines.nth(1)).toHaveText('Routh: a2·a1 = 3 is not above a3·a0 = 5, so the first column changes sign and the loop is unstable.');
  await both(page, '/lab/pid unstable', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pid-kp').fill('0');
  await page.getByTestId('pid-ki').fill('0');
  await expect(page.getByTestId('pid-error')).toContainText('Give Kp or Ki a value above 0: with neither, the controller never pushes the output towards the set point.');
  await expect(page.getByTestId('pid-answer')).toHaveText('Unstable: the output grows or oscillates without settling');
  await page.getByTestId('pid-kp').fill('10');
  await page.getByTestId('pid-ki').fill('2');
  await page.getByTestId('pid-time').fill('6');
  await expect(page.getByTestId('pid-error')).toHaveCount(0);
  await expect(page.getByTestId('pid-answer')).toHaveText('Overshoot 28.01%, settling time over 6 s, steady-state error 0');
  await page.getByTestId('pid-t1').fill('abc');
  await expect(page.getByTestId('pid-error')).toContainText('τ1: "abc" is not a number.');
  await expect(page.getByTestId('pid-answer')).toHaveText('Overshoot 28.01%, settling time over 6 s, steady-state error 0');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pid&seed=7');
  const set = practiceSet(7, 5, ['pid']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('PID controller');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
