import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The second-order response lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('second-order response lab: four kinds of damping, both ways in, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('overshoot');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 2 of 136');
  await page.getByTestId('lab-second-order').click();
  await expect(page).toHaveURL(/\/lab\/secondorder$/);

  await expect(page.getByTestId('second-answer')).toHaveText('Underdamped (0 < ζ < 1)');
  await expect(page.getByTestId('second-params')).toHaveText('ζ = 0.6, ωn = 5 rad/s');
  await expect(page.getByTestId('second-from-2')).toHaveText('2ζωn = 6, so ζ = 6/(2 × 5) = 0.6.');
  await expect(page.getByTestId('second-poles')).toHaveText('Complex poles: s = −ζωn ± jωd = −3 ± j4');
  await expect(page.getByTestId('second-final')).toHaveText('Final value for a unit step = K = 1');
  await expect(page.getByTestId('second-line-tp')).toHaveText('Peak time = π/ωd = π/4 = 0.7854 s');
  await expect(page.getByTestId('second-line-mp')).toHaveText('Maximum overshoot = e^(−ζπ/√(1 − ζ²)) × 100 = e^(−2.3562) × 100 = 9.478%');
  await expect(page.getByTestId('second-line-tr')).toHaveText('Rise time (0 to 100%) = (π − θ)/ωd with θ = cos⁻¹ζ = 0.9273 rad: (π − 0.9273)/4 = 0.55357 s');
  await expect(page.getByTestId('second-line-ts2')).toHaveText('Settling time (2%) = 4/(ζωn) = 4/3 = 1.3333 s');
  await expect(page.getByTestId('second-table')).toContainText('1.0948');
  await expect(page.getByTestId('second-samples')).toContainText('1.092');
  await both(page, '/lab/secondorder underdamped', findings);

  await page.getByTestId('second-example-1').click();
  await expect(page.getByTestId('second-params')).toHaveText('ζ = 0.5, ωn = 4 rad/s');
  await expect(page.getByTestId('second-from-0')).toHaveCount(0);
  await expect(page.getByTestId('second-line-mp')).toContainText('= 16.303%');
  await expect(page.getByTestId('second-line-ts2')).toHaveText('Settling time (2%) = 4/(ζωn) = 4/2 = 2 s');
  await expect(page.getByTestId('second-a')).toHaveCount(0);

  await page.getByTestId('second-example-2').click();
  await expect(page.getByTestId('second-answer')).toHaveText('Critically damped (ζ = 1)');
  await expect(page.getByTestId('second-poles')).toHaveText('Two equal real poles: s = −5, −5');
  await expect(page.getByTestId('second-final')).toHaveText('Final value for a unit step = K = 2');
  await expect(page.getByTestId('second-line-ts2')).toHaveText('Settling time (2%) = about 5.83/ωn = 5.83/5 = 1.1668 s');
  await expect(page.getByTestId('second-line-mp')).toHaveCount(0);

  await page.getByTestId('second-example-3').click();
  await expect(page.getByTestId('second-answer')).toHaveText('Overdamped (ζ > 1)');
  await expect(page.getByTestId('second-params')).toHaveText('ζ = 1.7393, ωn = 3.1623 rad/s');
  await expect(page.getByTestId('second-poles')).toHaveText('Two real poles: s = −ωn(ζ ∓ √(ζ² − 1)) = −1, −10');
  await expect(page.getByTestId('second-note')).toContainText('The slow pole at −1 dominates (the other is at least 5 times faster)');
  await both(page, '/lab/secondorder overdamped', findings);

  await page.getByTestId('second-example-4').click();
  await expect(page.getByTestId('second-answer')).toHaveText('Undamped (ζ = 0)');
  await expect(page.getByTestId('second-final')).toHaveText('The output swings between 0 and 6 for ever, about the value 3');
  await expect(page.getByTestId('second-line-wd')).toHaveText('Frequency of oscillation = ωn = 2 rad/s');
  await expect(page.getByTestId('second-line-n')).toHaveText('Period = 2π/ωn = 2π/2 = 3.1416 s');

  // Mistakes keep the last answer.
  await page.getByTestId('second-wn').fill('0');
  await expect(page.getByTestId('second-error')).toContainText('Type the natural frequency ωn in rad/s as a positive number, like 5.');
  await expect(page.getByTestId('second-answer')).toHaveText('Undamped (ζ = 0)');
  await page.getByTestId('second-wn').fill('2');
  await page.getByTestId('second-mode-coeff').click();
  await expect(page.getByTestId('second-error')).toHaveCount(0);
  await expect(page.getByTestId('second-answer')).toHaveText('Underdamped (0 < ζ < 1)');
  await page.getByTestId('second-a').fill('-1');
  await expect(page.getByTestId('second-error')).toContainText('A negative value means an unstable system.');
  await page.getByTestId('second-a').fill('0');
  await expect(page.getByTestId('second-answer')).toHaveText('Undamped (ζ = 0)');
  await expect(page.getByTestId('second-from-0')).toHaveText('Compare s² + 25 with s² + 2ζωn·s + ωn².');
  await page.getByTestId('second-a').fill('2');
  await page.getByTestId('second-c').fill('50');
  await expect(page.getByTestId('second-line-mp')).toContainText('= 52.662%');
  await expect(page.getByTestId('second-line-peak')).toHaveText('Peak value = K(1 + Mp) = 2 × (1 + 0.52662) = 3.0532');
  await page.getByTestId('second-b').fill('0');
  await expect(page.getByTestId('second-error')).toContainText('Type the constant term of the denominator as a positive number, like 25.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=second&seed=7');
  const set = practiceSet(7, 5, ['second']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Second-order step response');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
