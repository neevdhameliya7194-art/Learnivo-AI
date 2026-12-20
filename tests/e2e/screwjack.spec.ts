import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The screw jack lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Screw jack lab: torque, efficiency, collar, overhauling, thread forms, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('screw');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 439');
  await page.getByTestId('lab-screw').click();
  await expect(page).toHaveURL(/\/lab\/screwjack$/);

  // 10 kN, d = 46 mm, p = 8 mm, μ = 0.15: α = 3.169°, φ = 8.531°.
  await expect(page.getByTestId('sj-answer')).toHaveText('Raising 10000 N needs 47.63 N·m (158.8 N at the handle); efficiency 26.73 %. Self-locking: lowering needs 21.59 N·m.');
  await expect(page.getByTestId('sj-step-1')).toHaveText('1. Lead L = 1 × 8 = 8 mm; tan α = L/(π·d) gives α = 3.169°. tan φ = μ, so φ = 8.531°.');
  await expect(page.getByTestId('sj-step-3')).toHaveText('3. η = W·L/(2π·T) = 26.73 % (thread alone 26.73 %; the best any helix angle could give is 74.16 % at α = 40.73°).');
  await both(page, '/lab/screwjack square', findings);

  await page.getByTestId('sj-example-1').click();
  await expect(page.getByTestId('sj-answer')).toHaveText('Raising 10000 N needs 95.63 N·m (318.8 N at the handle); efficiency 13.31 %. Self-locking: lowering needs 69.59 N·m.');
  await expect(page.getByTestId('sj-step-2')).toContainText('collar torque μc·W·rc = 48 N·m');
  await page.getByTestId('sj-example-2').click();
  await expect(page.getByTestId('sj-answer')).toHaveText('Raising 5000 N needs 27.02 N·m (135.1 N at the handle); efficiency 88.36 %. Overhauling: the load runs down by itself unless 20.87 N·m holds it.');
  await expect(page.getByTestId('sj-step-4')).toContainText('it is not self-locking');
  await both(page, '/lab/screwjack overhauling', findings);

  await page.getByTestId('sj-example-0').click();
  await page.getByTestId('sj-form-v').click();
  await expect(page.getByTestId('sj-step-1')).toHaveText("1. Lead L = 1 × 8 = 8 mm; tan α = L/(π·d) gives α = 3.169°. μ' = μ/cos 30° = 0.1732, so φ = 9.826°.");
  await expect(page.getByTestId('sj-answer')).toHaveText('Raising 10000 N needs 53.08 N·m (176.9 N at the handle); efficiency 23.99 %. Self-locking: lowering needs 26.85 N·m.');

  // Mistakes keep the last answer.
  await page.getByTestId('sj-starts').fill('1.5');
  await expect(page.getByTestId('sj-error')).toHaveText('The number of starts must be a whole number from 1 to 4. Showing the last answer that worked.');
  await expect(page.getByTestId('sj-answer')).toContainText('53.08 N·m');
  await page.getByTestId('sj-starts').fill('1');
  await page.getByTestId('sj-handle').fill('0');
  await expect(page.getByTestId('sj-error')).toContainText('The handle length must be above 0');
  await page.getByTestId('sj-handle').fill('300');
  await page.getByTestId('sj-form-square').click();
  await expect(page.getByTestId('sj-error')).toHaveCount(0);
  await expect(page.getByTestId('sj-answer')).toContainText('Raising 10000 N needs 47.63 N·m');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=screwjack&seed=7');
  const set = practiceSet(7, 5, ['screwjack']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Screw jack');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
