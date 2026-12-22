import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The bilinear transform lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Bilinear transform lab: textbook H(z), poles, warping, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('warping');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 522');
  await page.getByTestId('lab-bilinear').click();
  await expect(page).toHaveURL(/\/lab\/bilinear$/);

  await expect(page.getByTestId('bl-answer')).toHaveText('H(z) = (0.1667 + 0.3333z⁻¹ + 0.1667z⁻²) / (1 − 0.3333z⁻¹). Every pole is inside the unit circle, so the digital filter is stable.');
  await expect(page.getByTestId('bl-line').nth(1)).toHaveText('Before dividing by a0 = 12: numerator 2 + 4z⁻¹ + 2z⁻², denominator 12 − 4z⁻¹');
  await expect(page.getByTestId('bl-line').nth(5)).toHaveText('Zeros: −1 (twice) (each zero at s = ∞ goes to z = −1)');
  await expect(page.getByTestId('bl-line').nth(7)).toHaveText('To put a digital edge at ω = ΩT = 1, design the analog filter at the prewarped Ω = (2/T)·tan(ω/2) = 1.093 rad/s');
  await both(page, '/lab/bilinear textbook', findings);

  // A shorter sampling period moves the poles toward z = 1.
  await page.getByTestId('bl-t').fill('0.5');
  await expect(page.getByTestId('bl-answer')).toHaveText('H(z) = (0.06667 + 0.1333z⁻¹ + 0.06667z⁻²) / (1 − 0.9333z⁻¹ + 0.2z⁻²). Every pole is inside the unit circle, so the digital filter is stable.');
  await expect(page.getByTestId('bl-line').nth(4)).toHaveText('s-plane poles −1, −2 map by z = (1 + sT/2)/(1 − sT/2) to 0.6, 0.3333; largest |z| = 0.6, so stable');

  await page.getByTestId('bl-example-1').click();
  await expect(page.getByTestId('bl-answer')).toHaveText('H(z) = (0.05882 + 0.05882z⁻¹) / (1 − 0.8824z⁻¹). Every pole is inside the unit circle, so the digital filter is stable.');
  await expect(page.getByTestId('bl-line').nth(3)).toHaveText('Difference equation: y[n] = 0.05882·x[n] + 0.05882·x[n−1] + 0.8824·y[n−1]');
  await page.getByTestId('bl-example-2').click();
  await expect(page.getByTestId('bl-line').nth(4)).toHaveText('s-plane poles −5 ± 8.66j map by z = (1 + sT/2)/(1 − sT/2) to 0.4286 ± 0.4949j; largest |z| = 0.6547, so stable');
  await expect(page.getByTestId('bl-line').nth(6)).toHaveText('Warping: Ω = 10 rad/s lands at ω = 2·arctan(ΩT/2) = 0.9273 rad/sample (0.2952π), not ΩT = 1 rad/sample (0.3183π); |H| there is 1 in both filters');
  await both(page, '/lab/bilinear second order', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bl-den').fill('1 −20');
  await expect(page.getByTestId('bl-error')).toHaveText('H(s) has a pole at s = 2/T = 20, which the bilinear transform sends to z = ∞. Change T. Showing the last answer that worked.');
  await expect(page.getByTestId('bl-answer')).toContainText('(1 − 0.8571z⁻¹ + 0.4286z⁻²)');
  await page.getByTestId('bl-den').fill('1 2 3 4');
  await expect(page.getByTestId('bl-error')).toHaveText('Give a denominator of order 1 or 2, such as 1 1000 for s + 1000 or 1 3 2 for s² + 3s + 2. Showing the last answer that worked.');
  await page.getByTestId('bl-den').fill('1 10 100');
  await expect(page.getByTestId('bl-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bilinear&seed=7');
  const set = practiceSet(7, 5, ['bilinear']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Bilinear transform');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
