import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The buckling lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('buckling lab: Euler and Rankine loads, end conditions, sections, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('buckling');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 149');
  await page.getByTestId('lab-buckling').click();
  await expect(page).toHaveURL(/\/lab\/buckling$/);

  const steps = page.getByTestId('bk-step');
  await expect(page.getByTestId('bk-answer')).toHaveText('Euler 151.4 kN, Rankine 142.4 kN, safe load 47.46 kN.');
  await expect(steps).toHaveCount(9);
  await expect(steps.nth(1)).toHaveText('Least radius of gyration k = √(I/A) = √(306800/1963) = 12.5 mm.');
  await expect(steps.nth(3)).toHaveText('Slenderness ratio λ = Le/k = 2000/12.5 = 160.');
  await expect(steps.nth(4)).toHaveText('Euler load P = π²EI/Le² = π² × 200000 × 306800/2000² = 151400 N = 151.4 kN (stress P/A = 77.11 MPa).');
  await expect(steps.nth(5)).toHaveText('Euler applies when λ ≥ π√(E/σc) = π√(200000/320) = 78.54; here λ = 160, so this is a long column.');
  await expect(steps.nth(7)).toHaveText('Rankine load P = σc·A/(1 + a·λ²) = 628.3/(1 + 160²/7500) = 142.4 kN.');
  await expect(page.getByTestId('bk-d2')).toHaveCount(0);
  await both(page, '/lab/buckling pinned', findings);

  // Both ends fixed: four times the Euler load.
  await page.getByTestId('bk-ends-fixedFixed').click();
  await expect(page.getByTestId('bk-answer')).toHaveText('Euler 605.6 kN, Rankine 339 kN, safe load 113 kN.');
  await expect(steps.nth(2)).toHaveText('Both ends fixed: Le = L/2 = 1000 mm.');
  await page.getByTestId('bk-section-hollow').click();
  await expect(page.getByTestId('bk-answer')).toHaveText('Euler 357.5 kN (not valid: short column), Rankine 148.8 kN, safe load 49.59 kN.');

  await page.getByTestId('bk-example-1').click();
  await expect(page.getByTestId('bk-answer')).toHaveText('Euler 34.34 kN, Rankine 37.77 kN, safe load 12.59 kN.');
  await expect(steps.nth(2)).toHaveText('One end fixed, other free: Le = 2L = 5000 mm.');

  await page.getByTestId('bk-example-2').click();
  await expect(page.getByTestId('bk-answer')).toHaveText('Euler 888.3 kN, Rankine 691.2 kN, safe load 276.5 kN.');
  await expect(steps.nth(0)).toContainText('the column buckles about the weaker axis, so I = 1.8 × 10⁶ mm⁴.');
  await both(page, '/lab/buckling rectangle', findings);

  await page.getByTestId('bk-example-3').click();
  await expect(page.getByTestId('bk-answer')).toHaveText('Euler 1211 kN (not valid: short column), Rankine 440.4 kN, safe load 146.8 kN.');
  await expect(steps.nth(5)).toHaveText('Euler applies only when λ ≥ π√(E/σc) = π√(200000/320) = 78.54; here λ = 56.57, so this is a short column and the Euler load (above the crushing load) is not valid.');
  await both(page, '/lab/buckling short', findings);

  await page.getByTestId('bk-example-4').click();
  await expect(page.getByTestId('bk-answer')).toHaveText('Euler 19.86 kN, Rankine 16.94 kN, safe load 4.235 kN.');

  // Mistakes keep the last answer.
  await page.getByTestId('bk-d2').fill('60');
  await expect(page.getByTestId('bk-error')).toHaveText('The inner diameter (60 mm) must be smaller than the outer diameter (50 mm). Showing the last answer that worked.');
  await expect(page.getByTestId('bk-answer')).toHaveText('Euler 19.86 kN, Rankine 16.94 kN, safe load 4.235 kN.');
  await page.getByTestId('bk-d2').fill('40');
  await expect(page.getByTestId('bk-error')).toHaveCount(0);
  await page.getByTestId('bk-safety').fill('0.5');
  await expect(page.getByTestId('bk-error')).toContainText('The factor of safety must be at least 1.');
  await page.getByTestId('bk-safety').fill('4');
  await page.getByTestId('bk-modulus').fill('abc');
  await expect(page.getByTestId('bk-error')).toContainText("Type Young's modulus E in GPa as a positive number, like 200 for steel.");
  await expect(page.getByTestId('bk-answer')).toHaveText('Euler 19.86 kN, Rankine 16.94 kN, safe load 4.235 kN.');
  await page.getByTestId('bk-modulus').fill('100');
  await expect(page.getByTestId('bk-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=buckling&seed=7');
  const set = practiceSet(7, 5, ['buckling']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Buckling of columns');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
