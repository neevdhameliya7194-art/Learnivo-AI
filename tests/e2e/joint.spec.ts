import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The joint distributions lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('joint distributions lab: marginals, covariance, independence, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('covariance');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 145');
  await page.getByTestId('lab-joint').click();
  await expect(page).toHaveURL(/\/lab\/joint$/);

  const lines = page.getByTestId('jd-line');
  await expect(page.getByTestId('jd-answer')).toHaveText('Cov(X, Y) = −0.04, ρ = −0.1166; X and Y are not independent.');
  await expect(lines.nth(1)).toHaveText('Marginal of X (add each row): p_X(0) = 0.3, p_X(1) = 0.5, p_X(2) = 0.2');
  await expect(lines.nth(4)).toHaveText('E[XY] = Σ x·y·p(x, y) = 1·1·0.3 + 2·1·0.1 = 0.5');
  await expect(lines.nth(5)).toHaveText('Cov(X, Y) = E[XY] − E[X]·E[Y] = 0.5 − 0.9 × 0.6 = −0.04');
  await expect(lines.nth(8)).toHaveText('Not independent: p(0, 0) = 0.1 but p_X(0)·p_Y(0) = 0.3 × 0.4 = 0.12.');
  await expect(lines.nth(9)).toHaveText('Given X = 1: divide that row by p_X(1) = 0.5: P(Y = 0 | X = 1) = 0.4, P(Y = 1 | X = 1) = 0.6; E[Y | X = 1] = 0.6');
  await expect(page.getByTestId('jd-table-out')).toContainText('0.12');
  await both(page, '/lab/joint faults', findings);

  await page.getByTestId('jd-example-1').click();
  await expect(page.getByTestId('jd-answer')).toHaveText('Cov(X, Y) = 0, ρ = 0; X and Y are independent.');
  await page.getByTestId('jd-example-2').click();
  await expect(page.getByTestId('jd-answer')).toHaveText('Cov(X, Y) = 0, ρ = 0; X and Y are not independent.');
  await expect(lines.nth(8)).toHaveText('Not independent: p(−1, 0) = 0 but p_X(−1)·p_Y(0) = 0.3333 × 0.3333 = 0.1111.');
  await both(page, '/lab/joint zero covariance', findings);
  await page.getByTestId('jd-example-3').click();
  await expect(page.getByTestId('jd-answer')).toHaveText('Cov(X, Y) = 0.14, ρ = 0.5833; X and Y are not independent.');
  await expect(lines.nth(9)).toHaveText('Given X = 2: divide that row by p_X(2) = 0.4: P(Y = 1 | X = 2) = 0.25, P(Y = 2 | X = 2) = 0.75; E[Y | X = 2] = 1.75');

  // Mistakes keep the last answer.
  await page.getByTestId('jd-table').fill('0.5 0.1; 0.1 0.2');
  await expect(page.getByTestId('jd-error')).toContainText('The probabilities add up to 0.9, not 1.');
  await expect(page.getByTestId('jd-answer')).toHaveText('Cov(X, Y) = 0.14, ρ = 0.5833; X and Y are not independent.');
  await page.getByTestId('jd-table').fill('0.5 0.1; 0.1');
  await expect(page.getByTestId('jd-error')).toContainText('Row 2 (X = 2) needs 2 probabilities, one for each value of Y; it has 1.');
  await page.getByTestId('jd-table').fill('0.25 0.25; 0.25 0.25');
  await page.getByTestId('jd-given').fill('3');
  await expect(page.getByTestId('jd-error')).toContainText('For the conditional distribution, pick one of the values of X: 1, 2.');
  await page.getByTestId('jd-given').fill('1');
  await expect(page.getByTestId('jd-error')).toHaveCount(0);
  await expect(page.getByTestId('jd-answer')).toHaveText('Cov(X, Y) = 0, ρ = 0; X and Y are independent.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=joint&seed=7');
  const set = practiceSet(7, 5, ['joint']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Joint distributions');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
