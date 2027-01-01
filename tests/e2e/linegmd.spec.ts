import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Overhead line inductance lab: flat line, triangle, bundled conductors, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('gmd');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 832');
  await page.getByTestId('lab-overhead').click();
  await expect(page).toHaveURL(/\/lab\/linegmd$/);

  await expect(page.getByTestId('gmd-answer')).toHaveText('Each phase has 1.295 mH and 0.008941 µF per km. At 50 Hz the reactance is 0.4067 Ω per km.');
  await expect(page.getByTestId('gmd-means')).toContainText('= 5.04 m. GMR = 0.7788 cm for inductance and 1 cm for capacitance.');
  await auditBoth(page, '/lab/linegmd flat', findings);

  await page.getByTestId('gmd-example-1').click();
  await expect(page.getByTestId('gmd-answer')).toContainText('Each phase has 1.248 mH');
  await page.getByTestId('gmd-example-2').click();
  await expect(page.getByTestId('gmd-answer')).toHaveText('Each phase has 1.044 mH and 0.01092 µF per km. At 50 Hz the reactance is 0.328 Ω per km.');
  await page.getByTestId('gmd-ab').fill('13');
  await page.getByTestId('gmd-bundle-4').click();
  await auditBoth(page, '/lab/linegmd bundle of four', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('gmd-example-1').click();
  await page.getByTestId('gmd-ca').fill('9');
  await expect(page.getByTestId('gmd-error')).toHaveText('No three points lie like that: 9 m is more than the other two distances together. Showing the last answer that worked.');
  await expect(page.getByTestId('gmd-answer')).toContainText('Each phase has 1.248 mH');
  await page.getByTestId('gmd-ca').fill('8');
  await expect(page.getByTestId('gmd-error')).toHaveCount(0);
  await expect(page.getByTestId('gmd-answer')).toContainText('Each phase has 1.295 mH');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=linegmd&seed=7');
  const set = practiceSet(7, 5, ['linegmd']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Line inductance and capacitance');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
