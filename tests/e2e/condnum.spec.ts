import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Ill-conditioned lab: nearly parallel lines, a safe pair, scaling, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('ill-conditioned');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 828');
  await page.getByTestId('lab-ill-conditioned').click();
  await expect(page).toHaveURL(/\/lab\/condnum$/);

  await expect(page.getByTestId('cnd-answer')).toHaveText('x = 1, y = 1. The condition number is 84.05: an error of 1 % on the right can change the solution by 84.05 %.');
  await expect(page.getByTestId('cnd-work')).toHaveText('‖A‖ = 2.05 and ‖A⁻¹‖ = 41 (largest row sums), so κ = 84.05. The determinant is 0.05.');
  await auditBoth(page, '/lab/condnum nearly parallel', findings);

  await page.getByTestId('cnd-example-1').click();
  await expect(page.getByTestId('cnd-answer')).toHaveText('x = 1, y = 3. The condition number is 1.8: an error of 1 % on the right can change the solution by 1 %.');
  await expect(page.getByTestId('cnd-bound')).toHaveText('It allows a change of at most 1.8 × 1 % = 1.8 %. The worst case here is 1 %.');
  await page.getByTestId('cnd-example-2').click();
  await expect(page.getByTestId('cnd-work')).toContainText('so κ = 1.8. The determinant is −0.0005.');
  await auditBoth(page, '/lab/condnum small determinant', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cnd-example-0').click();
  await page.getByTestId('cnd-a22').fill('1');
  await expect(page.getByTestId('cnd-error')).toHaveText('The two lines are parallel: there is no single solution. Showing the last answer that worked.');
  await expect(page.getByTestId('cnd-answer')).toContainText('The condition number is 84.05');
  await page.getByTestId('cnd-a22').fill('3');
  await expect(page.getByTestId('cnd-error')).toHaveCount(0);
  await expect(page.getByTestId('cnd-work')).toContainText('The determinant is 2.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=condnum&seed=7');
  const set = practiceSet(7, 5, ['condnum']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Condition number');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
