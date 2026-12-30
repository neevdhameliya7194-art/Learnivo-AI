import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Pitot tube lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Pitot tube lab: dynamic pressure, velocity, Mach check, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('pitot');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 736');
  await page.getByTestId('lab-pitot').click();
  await expect(page).toHaveURL(/\/lab\/pitot$/);

  await expect(page.getByTestId('pt-answer')).toHaveText('Velocity at the tip = 14 m/s. The manometer shows a dynamic pressure of 117.6 Pa, a velocity head of 9.988 m of the flowing fluid.');
  await expect(page.getByTestId('pt-step-0')).toHaveText('Dynamic pressure: Δp = (ρm − ρ)·g·h = (1000 − 1.2) × 9.81 × 0.012 = 117.6 Pa.');
  await expect(page.getByTestId('pt-step-4')).toHaveText('Mach number ≈ 14 ÷ 343 = 0.04081, below 0.3, so treating the gas as incompressible is fine.');
  await expect(page.getByTestId('pt-double')).toContainText('Doubling the reading to 24 mm raises the velocity only to 19.8 m/s');
  await both(page, '/lab/pitot air duct', findings);

  await page.getByTestId('pt-example-1').click();
  await expect(page.getByTestId('pt-answer')).toHaveText('Velocity at the tip = 3.445 m/s. The manometer shows a dynamic pressure of 6180 Pa, a velocity head of 0.63 m of the flowing fluid.');
  await expect(page.getByTestId('pt-step-3')).toHaveText('Actual velocity: v = C × ideal = 0.98 × 3.516 = 3.445 m/s.');
  await expect(page.getByTestId('pt-step-4')).toHaveCount(0);
  await expect(page.getByTestId('pt-table')).toContainText('not a gas');
  await both(page, '/lab/pitot water pipe', findings);

  await page.getByTestId('pt-example-3').click();
  await expect(page.getByTestId('pt-step-4')).toHaveText('Mach number ≈ 133.4 ÷ 343 = 0.3888, above 0.3: the gas compresses at the tip, so this incompressible formula reads too high.');

  // Mistakes keep the last answer.
  await page.getByTestId('pt-example-1').click();
  await page.getByTestId('pt-rhom').fill('800');
  await expect(page.getByTestId('pt-error')).toContainText('The manometer liquid must be denser than the flowing fluid');
  await expect(page.getByTestId('pt-error')).toContainText('Showing the last answer that worked.');
  await expect(page.getByTestId('pt-answer')).toContainText('Velocity at the tip = 3.445 m/s.');
  await page.getByTestId('pt-rhom').fill('13600');
  await page.getByTestId('pt-h').fill('100');
  await page.getByTestId('pt-c').fill('1');
  await expect(page.getByTestId('pt-error')).toHaveCount(0);
  await expect(page.getByTestId('pt-answer')).toHaveText('Velocity at the tip = 4.972 m/s. The manometer shows a dynamic pressure of 12360 Pa, a velocity head of 1.26 m of the flowing fluid.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pitot&seed=7');
  const set = practiceSet(7, 5, ['pitot']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Pitot tube');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
