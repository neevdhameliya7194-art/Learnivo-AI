import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('SVD lab: singular values, U and V, circle to ellipse, rank 1, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('singular');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 518');
  await page.getByTestId('lab-singular').click();
  await expect(page).toHaveURL(/\/lab\/svd$/);

  await expect(page.getByTestId('svd-answer')).toHaveText('σ₁ = 6.708 and σ₂ = 2.236. The rank is 2 and the condition number σ₁/σ₂ is 3.');
  await expect(page.getByTestId('svd-line').first()).toHaveText('AᵀA = [25 20; 20 25], with trace 50 and determinant 225.');
  await expect(page.getByTestId('svd-line').nth(4)).toHaveText('u₁ = Av₁/σ₁ = (0.3162, 0.9487).');
  await expect(page.getByTestId('svd-energy')).toContainText('= 90% of the sum of squares');
  await both(page, '/lab/svd first', findings);

  await page.getByTestId('svd-example-1').click();
  await expect(page.getByTestId('svd-answer')).toHaveText('σ₁ = 5 and σ₂ = 0. The matrix has rank 1, so it is exactly σ₁u₁v₁ᵀ.');
  await both(page, '/lab/svd rank 1', findings);
  await page.getByTestId('svd-example-2').click();
  await expect(page.getByTestId('svd-answer')).toContainText('σ₁ = 5 and σ₂ = 3.');
  await expect(page.getByTestId('svd-nopicture')).toContainText('flattens a ball');

  // Mistakes keep the last answer.
  await page.getByTestId('svd-matrix').fill('1 2\n3');
  await expect(page.getByTestId('svd-error')).toHaveText('Every row needs the same number of entries. Showing the last answer that worked.');
  await expect(page.getByTestId('svd-answer')).toContainText('σ₁ = 5 and σ₂ = 3.');
  await page.getByTestId('svd-matrix').fill('2 0\n0 1');
  await expect(page.getByTestId('svd-error')).toHaveCount(0);
  await expect(page.getByTestId('svd-answer')).toContainText('σ₁ = 2 and σ₂ = 1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=svd&seed=7');
  const set = practiceSet(7, 5, ['svd']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Singular value decomposition');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
