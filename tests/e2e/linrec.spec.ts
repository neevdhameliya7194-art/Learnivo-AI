import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The recurrence lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('recurrence lab: Fibonacci, repeated and complex roots, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('homogeneous');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 138');
  await page.getByTestId('lab-homogeneous').click();
  await expect(page).toHaveURL(/\/lab\/linrec$/);

  const lines = page.getByTestId('lr-line');
  await expect(page.getByTestId('lr-answer')).toHaveText('aₙ = 0.4472·1.618ⁿ − 0.4472·(−0.618)ⁿ; a₁₀ = 55');
  await expect(lines.nth(0)).toHaveText('Characteristic equation: try aₙ = rⁿ, divide by rⁿ⁻², and get r² − r − 1 = 0.');
  await expect(lines.nth(1)).toHaveText('Discriminant c1² + 4c2 = 5 > 0, so two distinct real roots (1 ± √5)/2: r1 = 1.618, r2 = −0.618.');
  await expect(lines.nth(5)).toHaveText('Check: the closed form matches the recurrence for every term up to a₁₀, and a₁₀ = 55.');
  await expect(page.getByTestId('lr-table')).toContainText('34');
  await both(page, '/lab/linrec fibonacci', findings);

  await page.getByTestId('lr-example-1').click();
  await expect(page.getByTestId('lr-answer')).toHaveText('aₙ = (1 + 2n)·2ⁿ; a₈ = 4,352');
  await expect(lines.nth(1)).toHaveText('Discriminant c1² + 4c2 = 0, so one repeated root r = c1/2 = 2.');
  await page.getByTestId('lr-example-2').click();
  await expect(page.getByTestId('lr-answer')).toHaveText('aₙ = (1·cos 60°n + 1.732·sin 60°n); a₁₂ = 1');
  await expect(lines.nth(1)).toHaveText('Discriminant c1² + 4c2 = −3 < 0, so complex roots r = 0.5 ± 0.866i, with modulus ρ = √(−c2) = 1 and angle θ = 60° (cos θ = c1/(2ρ)).');
  await both(page, '/lab/linrec complex', findings);
  await page.getByTestId('lr-example-3').click();
  await expect(page.getByTestId('lr-answer')).toHaveText('aₙ = 1.4·2ⁿ + 0.6·(−3)ⁿ; a₈ = 4,295');

  // Mistakes keep the last answer.
  await page.getByTestId('lr-c2').fill('0');
  await expect(page.getByTestId('lr-error')).toContainText('c2 must not be 0: then the recurrence is first order and aₙ = a0·c1ⁿ.');
  await expect(page.getByTestId('lr-answer')).toHaveText('aₙ = 1.4·2ⁿ + 0.6·(−3)ⁿ; a₈ = 4,295');
  await page.getByTestId('lr-c2').fill('1');
  await page.getByTestId('lr-c1').fill('1');
  await page.getByTestId('lr-a0').fill('0');
  await page.getByTestId('lr-a1').fill('1');
  await page.getByTestId('lr-n').fill('40');
  await expect(page.getByTestId('lr-error')).toHaveCount(0);
  await expect(page.getByTestId('lr-answer')).toHaveText('aₙ = 0.4472·1.618ⁿ − 0.4472·(−0.618)ⁿ; a₄₀ = 102,334,155');
  await page.getByTestId('lr-n').fill('50');
  await expect(page.getByTestId('lr-error')).toContainText('List the terms up to n = 1 to 40 (a whole number).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=linrec&seed=7');
  const set = practiceSet(7, 5, ['linrec']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Homogeneous linear recurrences');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
