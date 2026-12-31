import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The simulated annealing lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Simulated annealing lab: Metropolis rule, cooling, cold and hot searches, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('annealing');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 821');
  await page.getByTestId('lab-simulated').click();
  await expect(page).toHaveURL(/\/lab\/anneal$/);

  await expect(page.getByTestId('sa-answer')).toHaveText('After 6 moves the cost is 16 (lowest held: 16). Accepted 4 of 6 (1 uphill), and the temperature fell from 10 to 5.314.');
  await expect(page.getByTestId('sa-step-0')).toHaveText('Move 1 at T = 10: 20 → 17, Δ = −3 ≤ 0, so accept.');
  await expect(page.getByTestId('sa-step-1')).toHaveText('Move 2 at T = 9: 17 → 21, Δ = 4, p = e^(−4/9) = 0.6412; u = 0.3 < p, so accept the worse cost.');
  await expect(page.getByTestId('sa-step-3')).toHaveText('Move 4 at T = 7.29: 19 → 25, Δ = 6, p = e^(−6/7.29) = 0.4391; u = 0.6 ≥ p, so reject and stay at 19.');
  await expect(page.getByTestId('sa-step-5')).toHaveText('Move 6 at T = 5.905: 16 → 18, Δ = 2, p = e^(−2/5.905) = 0.7127; u = 0.95 ≥ p, so reject and stay at 16.');
  await expect(page.getByTestId('sa-table')).toContainText('0.6412');
  await both(page, '/lab/anneal warm', findings);

  await page.getByTestId('sa-example-1').click();
  await expect(page.getByTestId('sa-answer')).toHaveText('After 6 moves the cost is 16 (lowest held: 16). Accepted 2 of 6 (0 uphill), and the temperature fell from 0.5 to 0.2657.');
  await expect(page.getByTestId('sa-step-1')).toHaveText('Move 2 at T = 0.45: 17 → 21, Δ = 4, p = e^(−4/0.45) = 0.0001379; u = 0.3 ≥ p, so reject and stay at 17.');
  await expect(page.getByTestId('sa-step-3')).toHaveText('Move 4 at T = 0.3645: 17 → 25, Δ = 8, p = e^(−8/0.3645) < 0.0001; u = 0.6 ≥ p, so reject and stay at 17.');
  await both(page, '/lab/anneal cold', findings);

  await page.getByTestId('sa-example-2').click();
  await expect(page.getByTestId('sa-answer')).toHaveText('After 6 moves the cost is 18 (lowest held: 16). Accepted 6 of 6 (3 uphill), and the temperature fell from 100 to 73.51.');
  await expect(page.getByTestId('sa-step-3')).toHaveText('Move 4 at T = 85.74: 19 → 25, Δ = 6, p = e^(−6/85.74) = 0.9324; u = 0.6 < p, so accept the worse cost.');

  await page.getByTestId('sa-example-3').click();
  await expect(page.getByTestId('sa-answer')).toHaveText('After 5 moves the cost is 47 (lowest held: 47). Accepted 4 of 5 (1 uphill), and the temperature stayed at 5.');
  await expect(page.getByTestId('sa-step-3')).toHaveText('Move 4 at T = 5: 55 → 55, Δ = 0 ≤ 0, so accept.');
  await both(page, '/lab/anneal no cooling', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sa-alpha').fill('1.5');
  await expect(page.getByTestId('sa-error')).toHaveText('Type the cooling factor α as a number above 0 and at most 1, such as 0.9. Showing the last answer that worked.');
  await expect(page.getByTestId('sa-answer')).toContainText('After 5 moves the cost is 47');
  await page.getByTestId('sa-example-2').click();
  await page.getByTestId('sa-moves').fill('17 0.5; 21 0.3');
  await expect(page.getByTestId('sa-error')).toHaveCount(0);
  await expect(page.getByTestId('sa-answer')).toHaveText('After 2 moves the cost is 21 (lowest held: 17). Accepted 2 of 2 (1 uphill), and the temperature fell from 100 to 90.25.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=anneal&seed=7');
  const set = practiceSet(7, 5, ['anneal']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Simulated annealing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
