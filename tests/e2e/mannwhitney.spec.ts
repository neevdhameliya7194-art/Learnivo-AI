import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Mann–Whitney lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Mann–Whitney lab: ranks, U, exact and normal p, ties, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('whitney');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 551');
  await page.getByTestId('lab-mann–whitney').click();
  await expect(page).toHaveURL(/\/lab\/mannwhitney$/);

  await expect(page.getByTestId('mw-answer')).toHaveText('U = 3 (U_A = 17, U_B = 3), z = 1.592, exact p = 0.1111 ≥ α = 0.05: no significant difference between the samples.');
  await expect(page.getByTestId('mw-working')).toHaveText('U_A = R_A − nA(nA + 1)/2 = 32 − 15 = 17; U_B = nA·nB − U_A = 3. Mean 10, σ = 4.082.');
  await both(page, '/lab/mannwhitney exact', findings);

  await page.getByTestId('mw-example-2').click();
  await expect(page.getByTestId('mw-answer')).toHaveText('U = 23 (U_A = 23, U_B = 41), z = 0.913, p ≈ 0.3612 (normal approximation with tie correction) ≥ α = 0.05: no significant difference between the samples.');
  await expect(page.getByTestId('mw-working')).toContainText('(tie groups of 3, 2, 5, 3, 2)');
  await both(page, '/lab/mannwhitney ties', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mw-alpha').fill('5');
  await expect(page.getByTestId('mw-error')).toContainText('The significance level α is a decimal between 0 and 0.5, such as 0.05.');
  await expect(page.getByTestId('mw-answer')).toContainText('U = 23');
  await page.getByTestId('mw-alpha').fill('0.05');
  await page.getByTestId('mw-example-1').click();
  await expect(page.getByTestId('mw-error')).toHaveCount(0);
  await expect(page.getByTestId('mw-answer')).toHaveText('U = 2 (U_A = 2, U_B = 34), z = 2.482, exact p = 0.008658 < α = 0.05: reject H0; sample B tends to be larger.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mannwhitney&seed=7');
  const set = practiceSet(7, 5, ['mannwhitney']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Mann–Whitney U test');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
