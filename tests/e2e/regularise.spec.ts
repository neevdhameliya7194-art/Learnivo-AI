import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The ridge and lasso lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Ridge and lasso lab: shrunk slopes, a feature switched off, falling lines, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('lasso');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 710');
  await page.getByTestId('lab-ridge').click();
  await expect(page).toHaveURL(/\/lab\/regularise$/);

  await expect(page.getByTestId('rg-answer')).toHaveText('With λ = 4 the least-squares slope 1.1 shrinks to 0.7857 under ridge (L2) and to 0.9 under lasso (L1). Lines: least squares y = 1.1x + 0.9; ridge y = 0.7857x + 1.843; lasso y = 0.9x + 1.5. Lasso would switch this feature off completely once λ reaches 22.');
  await expect(page.getByTestId('rg-step-0')).toHaveText('Means: x̄ = 3, ȳ = 4.2 (5 points).');
  await expect(page.getByTestId('rg-step-1')).toHaveText('Sxx = Σ(x − x̄)² = 10; Sxy = Σ(x − x̄)(y − ȳ) = 11.');
  await expect(page.getByTestId('rg-step-2')).toHaveText('Least squares: w = Sxy/Sxx = 11/10 = 1.1; b = ȳ − w·x̄ = 0.9; squared error 2.7.');
  await expect(page.getByTestId('rg-step-3')).toHaveText('Ridge: w = Sxy/(Sxx + λ) = 11/14 = 0.7857; b = 1.843; squared error 3.688.');
  await expect(page.getByTestId('rg-step-4')).toHaveText('Lasso: w = sign(Sxy) × max(|Sxy| − λ/2, 0)/Sxx = max(11 − 2, 0)/10 = 0.9; b = 1.5; squared error 3.1.');
  await expect(page.getByTestId('rg-step-5')).toHaveText('Shrinkage: ridge keeps 71.43% of the least-squares slope and lasso keeps 81.82%. Lasso reaches exactly 0 at λ = 2|Sxy| = 22; ridge never does.');
  await both(page, '/lab/regularise gentle', findings);

  await page.getByTestId('rg-example-1').click();
  await expect(page.getByTestId('rg-answer')).toHaveText('With λ = 25 the least-squares slope 1.1 shrinks to 0.3143 under ridge (L2) and to exactly 0 under lasso (L1), which switches the feature off because λ is at least 2|Sxy| = 22. Lines: least squares y = 1.1x + 0.9; ridge y = 0.3143x + 3.257; lasso y = 4.2.');
  await expect(page.getByTestId('rg-step-4')).toHaveText('Lasso: w = sign(Sxy) × max(|Sxy| − λ/2, 0)/Sxx = max(11 − 12.5, 0)/10 = 0; b = 4.2; squared error 14.8.');
  await both(page, '/lab/regularise lasso zero', findings);

  await page.getByTestId('rg-example-2').click();
  await expect(page.getByTestId('rg-answer')).toHaveText('With λ = 5 the least-squares slope −2.2 shrinks to −1.1 under ridge (L2) and to −1.7 under lasso (L1). Lines: least squares y = −2.2x + 8.8; ridge y = −1.1x + 7.15; lasso y = −1.7x + 8.05. Lasso would switch this feature off completely once λ reaches 22.');
  await expect(page.getByTestId('rg-step-4')).toHaveText('Lasso: w = sign(Sxy) × max(|Sxy| − λ/2, 0)/Sxx = −max(11 − 2.5, 0)/5 = −1.7; b = 8.05; squared error 2.05.');
  await both(page, '/lab/regularise falling', findings);

  await page.getByTestId('rg-example-3').click();
  await expect(page.getByTestId('rg-answer')).toHaveText('With λ = 0 there is no penalty, so ridge and lasso both give the least-squares line y = 1.1x + 0.9. Lasso would switch this feature off completely once λ reaches 22.');

  // Mistakes keep the last answer.
  await page.getByTestId('rg-example-0').click();
  await page.getByTestId('rg-x').fill('1 2 a 4 5');
  await expect(page.getByTestId('rg-error')).toHaveText('"a" in the x values is not a number. Use numbers such as 3, −1.5 or 0.25. Showing the last answer that worked.');
  await expect(page.getByTestId('rg-answer')).toContainText('With λ = 4 the least-squares slope 1.1 shrinks to 0.7857');
  await page.getByTestId('rg-x').fill('1 2 3 4');
  await expect(page.getByTestId('rg-error')).toHaveText('There are 4 x values but 5 y values. Every point needs one of each. Showing the last answer that worked.');
  await page.getByTestId('rg-x').fill('3 3 3 3 3');
  await expect(page.getByTestId('rg-error')).toHaveText('All the x values are equal, so no slope can be fitted. Use at least two different x values. Showing the last answer that worked.');
  await page.getByTestId('rg-x').fill('1 2');
  await expect(page.getByTestId('rg-error')).toHaveText('Type 3 to 10 x values separated by spaces, such as 1 2 3 4 5. Showing the last answer that worked.');
  await page.getByTestId('rg-x').fill('1 2 3 4 5');
  await expect(page.getByTestId('rg-error')).toHaveCount(0);
  await page.getByTestId('rg-lambda').fill('-3');
  await expect(page.getByTestId('rg-error')).toHaveText('Type the penalty λ as a number from 0 to 10000, such as 4 or 0.5. Showing the last answer that worked.');
  await expect(page.getByTestId('rg-answer')).toContainText('With λ = 4 the least-squares slope 1.1 shrinks to 0.7857');
  await both(page, '/lab/regularise with error', findings);
  await page.getByTestId('rg-x').fill('1 2 3');
  await page.getByTestId('rg-y').fill('4 1 4');
  await page.getByTestId('rg-lambda').fill('3');
  await expect(page.getByTestId('rg-answer')).toHaveText('The least-squares slope is already 0 (x and y do not rise or fall together), so no penalty changes it: all three lines are y = 3.');
  await expect(page.getByTestId('rg-step-5')).toHaveText('The least-squares slope is already 0, so there is nothing to shrink.');
  await page.getByTestId('rg-x').fill('-1 0 1');
  await page.getByTestId('rg-y').fill('-2 0 2');
  await page.getByTestId('rg-lambda').fill('1.5');
  await expect(page.getByTestId('rg-answer')).toHaveText('With λ = 1.5 the least-squares slope 2 shrinks to 1.143 under ridge (L2) and to 1.625 under lasso (L1). Lines: least squares y = 2x; ridge y = 1.143x; lasso y = 1.625x. Lasso would switch this feature off completely once λ reaches 8.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=regularise&seed=7');
  const set = practiceSet(7, 5, ['regularise']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Ridge and lasso: shrinking a slope');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
