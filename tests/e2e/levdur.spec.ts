import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Levinson–Durbin lab: rounds, error, next sample, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('speech coding');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 825');
  await page.getByTestId('lab-levinson–durbin').click();
  await expect(page).toHaveURL(/\/lab\/levdur$/);

  await expect(page.getByTestId('lvd-answer')).toHaveText('Prediction leaves 30.56% of the power as error: 0.3056 instead of 1.');
  await expect(page.getByTestId('lvd-gain')).toHaveText('Prediction gain r0 ÷ E = 3.273, or 5.149 dB.');
  await expect(page.getByTestId('lab-note')).toHaveText('Order 1: k1 = 0.8 ÷ 1 = 0.8. The error falls from 1 to 0.36.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Order 2: k2 = −0.14 ÷ 0.36 = −0.3889. The error falls from 0.36 to 0.3056.');
  await expect(page.getByTestId('lvd-next')).toHaveText('Best guess for the next sample: 2.556');
  await auditBoth(page, '/lab/levdur order 2', findings);

  await page.getByTestId('lvd-example-1').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lvd-why')).toHaveText('k is 0: the older sample adds nothing that the newer ones did not already tell.');
  await page.getByTestId('lvd-example-2').click();
  await page.getByTestId('lab-end').click();
  await auditBoth(page, '/lab/levdur vowel', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('lvd-example-0').click();
  await page.getByTestId('lvd-r').fill('1, 1.2, 0');
  await expect(page.getByTestId('lvd-error')).toHaveText('No signal has these values: k1 = 1.2, but it must lie between −1 and 1. Make r1 smaller. Showing the last answer that worked.');
  await expect(page.getByTestId('lvd-answer')).toContainText('30.56%');
  await page.getByTestId('lvd-example-3').click();
  await expect(page.getByTestId('lvd-error')).toHaveCount(0);
  await expect(page.getByTestId('lvd-answer')).toContainText('Nothing can be predicted');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=levdur&seed=7');
  const set = practiceSet(7, 5, ['levdur']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Linear prediction');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
