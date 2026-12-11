import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The random variable lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('random variable lab: PMF, fair die, negative values, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('pmf');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 141');
  await page.getByTestId('lab-random').click();
  await expect(page).toHaveURL(/\/lab\/randvar$/);

  const lines = page.getByTestId('rv-line');
  await expect(page.getByTestId('rv-answer')).toHaveText('E[X] = 1.7, Var(X) = 0.81, P(1 ≤ X ≤ 2) = 0.7');
  await expect(lines.nth(1)).toHaveText('Mean: E[X] = Σ x·p(x) = 0 + 0.3 + 0.8 + 0.6 = 1.7');
  await expect(lines.nth(3)).toHaveText('Variance: Var(X) = E[X²] − (E[X])² = 3.7 − 1.7² = 0.81, so the standard deviation σ = √0.81 = 0.9');
  await expect(lines.nth(4)).toHaveText('Median: the smallest x with F(x) ≥ 0.5 is 2. Mode: 2 (probability 0.4).');
  await expect(lines.nth(5)).toHaveText('P(1 ≤ X ≤ 2) = p(1) + p(2) = 0.3 + 0.4 = 0.7');
  await expect(page.getByTestId('rv-table')).toContainText('0.8');
  await both(page, '/lab/randvar defects', findings);

  await page.getByTestId('rv-example-1').click();
  await expect(page.getByTestId('rv-answer')).toHaveText('E[X] = 3.5, Var(X) = 2.917, P(2 ≤ X ≤ 4) = 0.5');
  await expect(lines.nth(4)).toHaveText('Median: the smallest x with F(x) ≥ 0.5 is 3. Mode: 1, 2, 3, 4, 5, 6 (probability 0.1667).');
  await page.getByTestId('rv-example-2').click();
  await expect(page.getByTestId('rv-answer')).toHaveText('E[X] = −4.5, Var(X) = 174.8, P(0 ≤ X ≤ 50) = 0.3');
  await expect(lines.nth(3)).toHaveText('Variance: Var(X) = E[X²] − (E[X])² = 195 − (−4.5)² = 174.8, so the standard deviation σ = √174.8 = 13.22');
  await both(page, '/lab/randvar game', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rv-ps').fill('0.7 0.25 0.1');
  await expect(page.getByTestId('rv-error')).toContainText('The probabilities add up to 1.05, not 1.');
  await expect(page.getByTestId('rv-answer')).toHaveText('E[X] = −4.5, Var(X) = 174.8, P(0 ≤ X ≤ 50) = 0.3');
  await page.getByTestId('rv-ps').fill('0.7 0.25 0.05');
  await page.getByTestId('rv-a').fill('-10');
  await page.getByTestId('rv-b').fill('0');
  await expect(page.getByTestId('rv-error')).toHaveCount(0);
  await expect(page.getByTestId('rv-answer')).toHaveText('E[X] = −4.5, Var(X) = 174.8, P(−10 ≤ X ≤ 0) = 0.95');
  await page.getByTestId('rv-xs').fill('1 1 2');
  await expect(page.getByTestId('rv-error')).toContainText('The value 1 is listed twice: give each value once.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=randvar&seed=7');
  const set = practiceSet(7, 5, ['randvar']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Discrete random variables');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
