import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Security levels lab: Bell-LaPadula, Biba, leaks, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('lapadula');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 815');
  await page.getByTestId('lab-security').click();
  await expect(page).toHaveURL(/\/lab\/blplattice$/);

  await expect(page.getByTestId('blp-answer')).toHaveText('2 of 4 actions allowed, 2 refused. Nothing leaked to a lower label.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Asha writes menu: refused. Asha is Secret, menu is Public. “No write down” forbids it.');
  await auditBoth(page, '/lab/blplattice refused', findings);
  await page.getByTestId('blp-policy-none').click();
  await expect(page.getByTestId('blp-answer')).toHaveText('4 of 4 actions allowed, 0 refused. Leaked: design into menu.');

  await page.getByTestId('blp-example-1').click();
  await expect(page.getByTestId('blp-answer')).toHaveText('4 of 4 actions allowed, 0 refused. Leaked: plan into menu, design into menu, design into plan.');
  await page.getByTestId('blp-example-2').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('Asha lacks the topic air');
  await page.getByTestId('blp-example-3').click();
  await expect(page.getByTestId('blp-rule')).toContainText('Biba protects correctness');
  await expect(page.getByTestId('blp-answer')).toHaveText('3 of 5 actions allowed, 2 refused. Nothing leaked to a lower label.');
  await auditBoth(page, '/lab/blplattice biba', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('blp-acts').fill('Zoe reads system');
  await expect(page.getByTestId('blp-error')).toHaveText('There is no person called Zoe. Showing the last answer that worked.');
  await expect(page.getByTestId('blp-answer')).toContainText('3 of 5 actions');
  await page.getByTestId('blp-acts').fill('updater writes download');
  await expect(page.getByTestId('blp-error')).toHaveCount(0);
  await expect(page.getByTestId('blp-answer')).toHaveText('1 of 1 action allowed, 0 refused. Nothing leaked to a lower label.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=blplattice&seed=7');
  const set = practiceSet(7, 5, ['blplattice']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Security levels: who may read');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
