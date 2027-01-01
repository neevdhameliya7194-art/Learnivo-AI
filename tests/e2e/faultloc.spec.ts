import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Fault localisation lab: three formulas, a tie, no evidence, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('tarantula');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 832');
  await page.getByTestId('lab-fault').click();
  await expect(page).toHaveURL(/\/lab\/faultloc$/);

  await expect(page.getByTestId('flo-answer')).toHaveText('Lines 4 and 7 are the most suspicious, with a score of 0.833. The bug in line 4 is found after reading 1 to 2 lines.');
  await expect(page.getByTestId('flo-compare')).toContainText('1–2');
  await auditBoth(page, '/lab/faultloc middle', findings);
  await page.getByTestId('flo-ochiai').click();
  await expect(page.getByTestId('flo-answer')).toContainText('with a score of 0.707.');

  await page.getByTestId('flo-example-1').click();
  await expect(page.getByTestId('flo-answer')).toHaveText('Lines 2 and 4 are the most suspicious, with a score of 1. The bug in line 3 is found after reading 3 lines.');
  await page.getByTestId('flo-ochiai').click();
  await expect(page.getByTestId('flo-answer')).toHaveText('Line 3 is the most suspicious, with a score of 0.866. The bug in line 3 is found after reading 1 line.');
  await page.getByTestId('flo-example-2').click();
  await expect(page.getByTestId('flo-answer')).toHaveText('Lines 2 and 3 are the most suspicious, with a score of 1. The bug in line 2 is found after reading 1 to 2 lines.');
  await auditBoth(page, '/lab/faultloc tie', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('flo-bug').fill('5');
  await expect(page.getByTestId('flo-error')).toHaveText('Line 5 did not run in every failed test, so it cannot be the only bug. Showing the last answer that worked.');
  await expect(page.getByTestId('flo-answer')).toContainText('The bug in line 2');
  await page.getByTestId('flo-bug').fill('6');
  await expect(page.getByTestId('flo-error')).toHaveCount(0);
  await expect(page.getByTestId('flo-answer')).toContainText('The bug in line 6 is found after reading 3 to 4 lines.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=faultloc&seed=7');
  const set = practiceSet(7, 5, ['faultloc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Fault localisation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
