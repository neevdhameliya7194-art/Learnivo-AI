import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Runge phenomenon lab: equal spacing, Chebyshev points, table, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('crowd ends');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 813');
  await page.getByTestId('lab-runge’s').click();
  await expect(page).toHaveURL(/\/lab\/rungephen$/);

  await expect(page.getByTestId('rgp-answer')).toHaveText('11 equally spaced points: the largest error is 1.916. 11 Chebyshev points: 0.1092.');
  await expect(page.getByTestId('rgp-where')).toContainText('Degree 10. Largest error 1.916');
  await expect(page.getByTestId('rgp-table')).toContainText('59.8');
  await auditBoth(page, '/lab/rungephen equal', findings);
  await page.getByTestId('rgp-kind-cheb').click();
  await expect(page.getByTestId('rgp-where')).toContainText('Largest error 0.1092');
  await auditBoth(page, '/lab/rungephen chebyshev', findings);

  await page.getByTestId('rgp-example-2').click();
  await expect(page.getByTestId('rgp-answer')).toHaveText('6 equally spaced points: the largest error is 1.122×10⁻⁴. 6 Chebyshev points: 5.18×10⁻⁵.');
  await page.getByTestId('rgp-curve-abs').click();
  await page.getByTestId('rgp-n').fill('13');
  await expect(page.getByTestId('rgp-answer')).toHaveText('13 equally spaced points: the largest error is 1.575. 13 Chebyshev points: 0.04613.');

  // Mistakes keep the last answer.
  await page.getByTestId('rgp-n').fill('50');
  await expect(page.getByTestId('rgp-error')).toHaveText('Use a whole number of points from 3 to 21. Showing the last answer that worked.');
  await expect(page.getByTestId('rgp-answer')).toContainText('1.575');
  await page.getByTestId('rgp-n').fill('5');
  await expect(page.getByTestId('rgp-error')).toHaveCount(0);
  await expect(page.getByTestId('rgp-answer')).toContainText('5 equally spaced points');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rungephen&seed=7');
  const set = practiceSet(7, 5, ['rungephen']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Runge’s phenomenon');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
