import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The beta and gamma lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Beta and gamma lab: gamma recurrence, negative x, beta, Wallis, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('wallis');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 403');
  await page.getByTestId('lab-beta').click();
  await expect(page).toHaveURL(/\/lab\/betagamma$/);

  await expect(page.getByTestId('bg-answer')).toHaveText('Γ(4.5) = 11.63 = 105√π/16.');
  await expect(page.getByTestId('bg-line').nth(0)).toHaveText('Γ(x + 1) = x Γ(x), used 4 times: Γ(4.5) = 3.5 × 2.5 × 1.5 × 0.5 × Γ(0.5)');
  await both(page, '/lab/betagamma gamma', findings);

  await page.getByTestId('bg-example-1').click();
  await expect(page.getByTestId('bg-answer')).toHaveText('Γ(−1.5) = 2.363 = 4√π/3.');
  await expect(page.getByTestId('bg-line').nth(0)).toHaveText('Γ(x) = Γ(x + 1) ÷ x, used 2 times: Γ(−1.5) = Γ(0.5) ÷ [(−1.5) × (−0.5)]');
  await page.getByTestId('bg-example-2').click();
  await expect(page.getByTestId('bg-answer')).toHaveText('B(3, 4) = 0.01667 = 1/60.');
  await expect(page.getByTestId('bg-line').nth(1)).toHaveText('Γ(3) = 2; Γ(4) = 6; Γ(7) = 720');
  await both(page, '/lab/betagamma beta', findings);
  await page.getByTestId('bg-example-3').click();
  await expect(page.getByTestId('bg-answer')).toHaveText('B(0.5, 0.5) = 3.142 = π.');
  await page.getByTestId('bg-example-4').click();
  await expect(page.getByTestId('bg-answer')).toHaveText('∫₀^{π/2} sin⁴θ cos²θ dθ = π/32 = 0.09817.');
  await expect(page.getByTestId('bg-line').nth(2)).toHaveText('= (3 × 1) × (1) ÷ (6 × 4 × 2) × π/2 = π/32');
  await both(page, '/lab/betagamma wallis', findings);
  await page.getByTestId('bg-example-5').click();
  await expect(page.getByTestId('bg-answer')).toHaveText('∫₀^{π/2} sin³θ cos²θ dθ = 2/15 = 0.1333.');

  // Mistakes keep the last answer.
  await page.getByTestId('bg-a').fill('2.5');
  await expect(page.getByTestId('bg-error')).toContainText('Enter the power of sin θ as a whole number from 0 to 20.');
  await expect(page.getByTestId('bg-answer')).toContainText('= 2/15 = 0.1333.');
  await page.getByTestId('bg-kind-gamma').click();
  await page.getByTestId('bg-a').fill('-2');
  await expect(page.getByTestId('bg-error')).toContainText('Γ(x) is not defined at 0 or a negative whole number (it has a pole there).');
  await expect(page.getByTestId('bg-answer')).toHaveText('Γ(4.5) = 11.63 = 105√π/16.');
  await page.getByTestId('bg-a').fill('5');
  await expect(page.getByTestId('bg-error')).toHaveCount(0);
  await expect(page.getByTestId('bg-answer')).toHaveText('Γ(5) = 24.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=betagamma&seed=7');
  const set = practiceSet(7, 5, ['betagamma']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Beta and gamma functions');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
