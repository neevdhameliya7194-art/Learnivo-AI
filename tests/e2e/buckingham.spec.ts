import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Buckingham π lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Buckingham π lab: rank, repeating variables, groups, automatic choice, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dimensional analysis');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 568');
  await page.getByTestId('lab-buckingham').click();
  await expect(page).toHaveURL(/\/lab\/buckingham$/);

  await expect(page.getByTestId('bk-answer')).toHaveText('2 π groups: π1 = F/(ρ V² D²), π2 = μ/(ρ V D).');
  await expect(page.getByTestId('bk-steps')).toContainText('5 variables, and the dimension matrix (M, L, T) has rank 3, so there are 5 − 3 = 2 π groups.');
  await expect(page.getByTestId('bk-steps')).toContainText('So F/(ρ V² D²) = φ(μ/(ρ V D)).');
  await expect(page.getByTestId('bk-rank')).toHaveText('Rank 3, so 5 − 3 = 2 groups.');
  await both(page, '/lab/buckingham drag', findings);

  // Another choice of repeating variables gives equivalent groups.
  await page.getByTestId('bk-rep').fill('ρ μ D');
  await expect(page.getByTestId('bk-answer')).toHaveText('2 π groups: π1 = (F ρ)/μ², π2 = (V ρ D)/μ.');

  await page.getByTestId('bk-example-1').click();
  await expect(page.getByTestId('bk-answer')).toHaveText('4 π groups: π1 = Δp/(V² ρ), π2 = ℓ/D, π3 = μ/(D V ρ), π4 = ε/D.');
  await expect(page.getByTestId('bk-steps')).toContainText('Repeating variables (chosen automatically): D, V, ρ.');
  await page.getByTestId('bk-example-2').click();
  await expect(page.getByTestId('bk-answer')).toHaveText('1 π group: π1 = (t g^(1/2))/ℓ^(1/2).');
  await expect(page.getByTestId('bk-steps')).toContainText('So (t g^(1/2))/ℓ^(1/2) is a constant.');
  await both(page, '/lab/buckingham pendulum', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bk-rep').fill('t ℓ g');
  await expect(page.getByTestId('bk-error')).toContainText('"t" is the dependent variable (listed first): do not repeat it. Showing the last answer that worked.');
  await expect(page.getByTestId('bk-answer')).toContainText('1 π group');
  await page.getByTestId('bk-rep').fill('m ℓ');
  await expect(page.getByTestId('bk-error')).toContainText('Choose exactly 3 repeating variables: the dimension matrix has rank 3.');
  await page.getByTestId('bk-rep').fill('');
  await expect(page.getByTestId('bk-error')).toHaveCount(0);
  await expect(page.getByTestId('bk-steps')).toContainText('Repeating variables (chosen automatically): m, ℓ, g.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=buckingham&seed=7');
  const set = practiceSet(7, 5, ['buckingham']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Buckingham π theorem');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
