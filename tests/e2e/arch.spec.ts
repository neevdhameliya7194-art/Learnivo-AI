import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The three-hinged arch lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Three-hinged arch lab: reactions, thrust, moments, half and full uniform load, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hinged');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 715');
  await page.getByTestId('lab-three-hinged').click();
  await expect(page).toHaveURL(/\/lab\/arch$/);

  await expect(page.getByTestId('ar-answer')).toHaveText('The supports carry VA = 75 kN and VB = 25 kN, and each is pushed outward by a horizontal thrust H = 62.5 kN. At x = 5 m the arch is 3 m high and its bending moment is 187.5 kN·m (sagging), against 375 kN·m in a straight beam; the normal thrust is 85.88 kN and the radial shear 46.42 kN. The largest sagging moment is 187.5 kN·m at 5 m and the largest hogging moment is 62.5 kN·m at 15 m.');
  await expect(page.getByTestId('ar-step-0')).toHaveText('Total load W = 100 kN.');
  await expect(page.getByTestId('ar-step-1')).toHaveText('Moments about A: VB = (100 × 5)/20 = 25 kN, and VA = W − VB = 75 kN.');
  await expect(page.getByTestId('ar-step-2')).toHaveText('The crown hinge cannot carry a moment: H × h = M₀C, the beam moment at mid-span, 250 kN·m. So H = 250/4 = 62.5 kN.');
  await expect(page.getByTestId('ar-step-3')).toHaveText('Height at x = 5 m: y = 4h·x(L − x)/L² = 3 m.');
  await expect(page.getByTestId('ar-step-4')).toHaveText('Beam moment there M₀ = 375 kN·m; arch moment M = M₀ − H·y = 375 − 62.5 × 3 = 187.5 kN·m (sagging).');
  await expect(page.getByTestId('ar-step-5')).toHaveText('Slope: tan θ = 4h(L − 2x)/L² = 0.4, θ = 21.8°; vertical shear just left of the section V = 75 kN.');
  await expect(page.getByTestId('ar-step-6')).toHaveText('Normal thrust N = H cos θ + V sin θ = 85.88 kN; radial shear Q = V cos θ − H sin θ = 46.42 kN.');
  await expect(page.getByTestId('ar-peaks')).toHaveText('Beam moment at mid-span 250 kN·m; largest sagging 187.5 kN·m, largest hogging 62.5 kN·m. The arch is drawn to scale unless it is very tall.');
  await both(page, '/lab/arch point load', findings);

  await page.getByTestId('ar-example-1').click();
  await expect(page.getByTestId('ar-answer')).toHaveText('The supports carry VA = 225 kN and VB = 75 kN, and each is pushed outward by a horizontal thrust H = 187.5 kN. At x = 22.5 m the arch is 4.5 m high and its bending moment is −281.3 kN·m (hogging), against 562.5 kN·m in a straight beam; the normal thrust is 201.9 kN and the radial shear 0 kN. The largest sagging moment is 281.3 kN·m at 7.5 m and the largest hogging moment is 281.3 kN·m at 22.5 m.');
  await expect(page.getByTestId('ar-step-0')).toHaveText('Total load W = 20 × 15 = 300 kN.');
  await expect(page.getByTestId('ar-step-5')).toHaveText('Slope: tan θ = 4h(L − 2x)/L² = −0.4, θ = −21.8°; vertical shear just left of the section V = −75 kN.');
  await both(page, '/lab/arch half load', findings);

  await page.getByTestId('ar-example-2').click();
  await expect(page.getByTestId('ar-answer')).toHaveText('The supports carry VA = 180 kN and VB = 180 kN, and each is pushed outward by a horizontal thrust H = 180 kN. At x = 6 m the arch is 4.5 m high and its bending moment is 0 kN·m, against 810 kN·m in a straight beam; the normal thrust is 201.2 kN and the radial shear 0 kN. The bending moment is zero all along the arch: a parabola is the natural shape for a uniform load over the whole span, so the arch works in pure compression.');
  await expect(page.getByTestId('ar-peaks')).toHaveText('Beam moment at mid-span 1080 kN·m; largest sagging 0 kN·m, largest hogging 0 kN·m. The arch is drawn to scale unless it is very tall.');
  await both(page, '/lab/arch full load', findings);

  await page.getByTestId('ar-example-3').click();
  await expect(page.getByTestId('ar-answer')).toHaveText('The supports carry VA = 290 kN and VB = 310 kN, and each is pushed outward by a horizontal thrust H = 375 kN. At x = 10 m the arch is 6 m high and its bending moment is 150 kN·m (sagging), against 2400 kN·m in a straight beam; the normal thrust is 418.7 kN and the radial shear 37.14 kN. The largest sagging moment is 350 kN·m at 30 m and the largest hogging moment is 10 kN·m at 2 m.');
  await expect(page.getByTestId('ar-step-1')).toHaveText('Moments about A: VB = (400 × 20 + 80 × 10 + 120 × 30)/40 = 310 kN, and VA = W − VB = 290 kN.');
  await both(page, '/lab/arch mixed loads', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ar-example-0').click();
  await page.getByTestId('ar-loads').fill('100 at 5');
  await expect(page.getByTestId('ar-error')).toHaveText('"100 at 5" is not a point load. Write each one as load@distance from the left support, such as 100@5. Showing the last answer that worked.');
  await expect(page.getByTestId('ar-answer')).toContainText('H = 62.5 kN.');
  await page.getByTestId('ar-loads').fill('100@25');
  await expect(page.getByTestId('ar-error')).toHaveText('Each point load must sit between the supports: a distance above 0 and below the span of 20 m. Showing the last answer that worked.');
  await page.getByTestId('ar-loads').fill('');
  await expect(page.getByTestId('ar-error')).toHaveText('Add a uniform load or a point load, or the arch carries nothing. Showing the last answer that worked.');
  await page.getByTestId('ar-loads').fill('100@5');
  await page.getByTestId('ar-rise').fill('30');
  await expect(page.getByTestId('ar-error')).toHaveText('Type a rise (the height of the crown) from 0.1 m up to the span of 20 m. Showing the last answer that worked.');
  await page.getByTestId('ar-rise').fill('4');
  await page.getByTestId('ar-x').fill('21');
  await expect(page.getByTestId('ar-error')).toHaveText('Type a section distance from 0 to the span of 20 m, measured from the left support. Showing the last answer that worked.');
  await expect(page.getByTestId('ar-answer')).toContainText('H = 62.5 kN.');
  await both(page, '/lab/arch with error', findings);
  await page.getByTestId('ar-x').fill('15');
  await expect(page.getByTestId('ar-error')).toHaveCount(0);
  await expect(page.getByTestId('ar-answer')).toContainText('At x = 15 m the arch is 3 m high and its bending moment is −62.5 kN·m (hogging), against 125 kN·m in a straight beam; the normal thrust is 67.31 kN and the radial shear 0 kN.');
  // A tall arch with four close loads still fits on a phone.
  await page.getByTestId('ar-span').fill('10');
  await page.getByTestId('ar-rise').fill('10');
  await page.getByTestId('ar-udl').fill('5');
  await page.getByTestId('ar-cover').fill('4');
  await page.getByTestId('ar-loads').fill('20@2, 30@3, 40@4, 50@8');
  await page.getByTestId('ar-x').fill('7');
  await expect(page.getByTestId('ar-error')).toHaveCount(0);
  await both(page, '/lab/arch tall four loads', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=arch&seed=7');
  const set = practiceSet(7, 5, ['arch']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Three-hinged arch');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
