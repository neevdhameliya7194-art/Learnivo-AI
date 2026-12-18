import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The composite section lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Composite section lab: T-section, angle principal axes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('parallel axis');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 371');
  await page.getByTestId('lab-moment').click();
  await expect(page).toHaveURL(/\/lab\/inertia$/);

  await expect(page.getByTestId('mi-answer')).toHaveText('Centroid at (50, 67.78) mm; Ixx = 3.142 × 10⁶ mm⁴ and Iyy = 1.72 × 10⁶ mm⁴ about it.');
  await expect(page.getByTestId('mi-summary')).toHaveText('A = 3600 mm²; kx = 29.54 mm; smaller section modulus Z = 46360 mm³.');
  await expect(page.getByTestId('mi-line-6')).toHaveText('Section modulus: top fibre 32.22 mm away, Z = Ixx/y = 97520 mm³; bottom fibre 67.78 mm away, Z = 46360 mm³.');
  await expect(page.getByTestId('lab-note')).toHaveText('Rectangle 1, 20 × 80: A = 1600 mm², centroid (50, 40), dy = −27.78 mm, so Ixx part = b·h³/12 + A·dy² = 8.533 × 10⁵ + 1.235 × 10⁶ = 2.088 × 10⁶ mm⁴.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Rectangle 2, 100 × 20: A = 2000 mm², centroid (50, 90), dy = 22.22 mm, so Ixx part = b·h³/12 + A·dy² = 66670 + 9.877 × 10⁵ = 1.054 × 10⁶ mm⁴.');
  await both(page, '/lab/inertia T-section', findings);

  // An equal angle: product of inertia and principal axes at 45°.
  await page.getByTestId('mi-example-2').click();
  await expect(page.getByTestId('mi-answer')).toHaveText('Centroid at (28.68, 28.68) mm; Ixx = 1.8 × 10⁶ mm⁴ and Iyy = 1.8 × 10⁶ mm⁴ about it.');
  await expect(page.getByTestId('mi-line-4')).toHaveText('Ixy = Σ A·dx·dy = −1.066 × 10⁶ mm⁴.');
  await expect(page.getByTestId('mi-line-7')).toHaveText('Principal moments: I1 = 2.866 × 10⁶ mm⁴ at 45° from the x axis, I2 = 7.343 × 10⁵ mm⁴ at right angles to it.');
  await both(page, '/lab/inertia angle', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mi-rects').fill('20 80 40 0; 100 20 0 79');
  await expect(page.getByTestId('mi-error')).toContainText('Rectangles 1 and 2 overlap. Split the section so the pieces only touch.');
  await expect(page.getByTestId('mi-answer')).toHaveText('Centroid at (28.68, 28.68) mm; Ixx = 1.8 × 10⁶ mm⁴ and Iyy = 1.8 × 10⁶ mm⁴ about it.');
  await page.getByTestId('mi-example-3').click();
  await expect(page.getByTestId('mi-error')).toHaveCount(0);
  await expect(page.getByTestId('mi-answer')).toHaveText('Centroid at (20, 50) mm; Ixx = 2.867 × 10⁶ mm⁴ and Iyy = 6.667 × 10⁵ mm⁴ about it.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=inertia&seed=7');
  const set = practiceSet(7, 5, ['inertia']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Composite section inertia');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
