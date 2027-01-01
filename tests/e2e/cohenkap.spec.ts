import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Kappa lab: agreement beyond chance, a paradox, near misses, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('kappa');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 827');
  await page.getByTestId('lab-kappa').click();
  await expect(page).toHaveURL(/\/lab\/cohenkap$/);

  await expect(page.getByTestId('kap-answer')).toHaveText('The judges agree on 70 % of the items, and luck alone would give 50 %. So kappa is 0.4: fair agreement.');
  await expect(page.getByTestId('kap-work')).toHaveText('Without weights: κ = (0.7 − 0.5) / (1 − 0.5) = 0.4, with a 95% interval from 0.146 to 0.654.');
  await auditBoth(page, '/lab/cohenkap two doctors', findings);

  await page.getByTestId('kap-example-1').click();
  await expect(page.getByTestId('kap-answer')).toHaveText('The judges agree on 91 % of the items, and luck alone would give 89.6 %. So kappa is 0.1346: slight agreement.');
  await page.getByTestId('kap-example-2').click();
  await expect(page.getByTestId('kap-answer')).toContainText('So weighted kappa is 0.6179: substantial agreement.');
  await expect(page.getByTestId('kap-most')).toContainText('kappa could not go above 0.9434.');
  await auditBoth(page, '/lab/cohenkap grades', findings);
  await page.getByTestId('kap-none').click();
  await expect(page.getByTestId('kap-answer')).toContainText('So kappa is 0.5474: moderate agreement.');

  // Mistakes keep the last answer.
  await page.getByTestId('kap-table').fill('1 2\n3');
  await expect(page.getByTestId('kap-error')).toHaveText('Row 2 has 1 number. The table must be square, so it needs 2. Showing the last answer that worked.');
  await expect(page.getByTestId('kap-answer')).toContainText('So kappa is 0.5474');
  await page.getByTestId('kap-table').fill('0 5\n5 0');
  await expect(page.getByTestId('kap-error')).toHaveCount(0);
  await expect(page.getByTestId('kap-answer')).toContainText('So kappa is −1: worse than luck.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cohenkap&seed=7');
  const set = practiceSet(7, 5, ['cohenkap']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Cohen’s kappa');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
