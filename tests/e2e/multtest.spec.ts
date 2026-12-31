import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Multiple testing lab: three corrections, lines, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bonferroni');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 810');
  await page.getByTestId('lab-many').click();
  await expect(page).toHaveURL(/\/lab\/multtest$/);

  await expect(page.getByTestId('mlt-answer')).toHaveText('Of 10 tests, 6 are significant without a correction, 2 with Bonferroni, 3 with Holm and 6 with Benjamini–Hochberg.');
  await expect(page.getByTestId('mlt-any')).toContainText('with a chance of 40.13%.');
  await expect(page.getByTestId('mlt-promise')).toContainText('The same promise as Bonferroni');
  await auditBoth(page, '/lab/multtest holm', findings);
  await page.getByTestId('mlt-method-bh').click();
  await expect(page.getByTestId('mlt-promise')).toContainText('A different promise');
  await expect(page.getByTestId('mlt-table')).toContainText('0.04667');
  await auditBoth(page, '/lab/multtest bh', findings);

  await page.getByTestId('mlt-example-1').click();
  await expect(page.getByTestId('mlt-answer')).toContainText('2 with Bonferroni, 3 with Holm');
  await page.getByTestId('mlt-example-2').click();
  await expect(page.getByTestId('mlt-answer')).toHaveText('Of 10 tests, 1 is significant without a correction, 0 with Bonferroni, 0 with Holm and 0 with Benjamini–Hochberg.');

  // Mistakes keep the last answer.
  await page.getByTestId('mlt-p').fill('0.04 1.5');
  await expect(page.getByTestId('mlt-error')).toHaveText('"1.5" is not a p-value. It must be from 0 to 1. Showing the last answer that worked.');
  await expect(page.getByTestId('mlt-answer')).toContainText('Of 10 tests');
  await page.getByTestId('mlt-p').fill('0.04 0.02');
  await expect(page.getByTestId('mlt-error')).toHaveCount(0);
  await expect(page.getByTestId('mlt-answer')).toHaveText('Of 2 tests, 2 are significant without a correction, 1 with Bonferroni, 2 with Holm and 2 with Benjamini–Hochberg.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=multtest&seed=7');
  const set = practiceSet(7, 5, ['multtest']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Many tests at once');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
