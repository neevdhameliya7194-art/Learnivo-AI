import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Test suite minimisation lab: own choice, exact and greedy answers, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('fewest minutes');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 801');
  await page.getByTestId('lab-smaller').click();
  await expect(page).toHaveURL(/\/lab\/suitemin$/);

  await expect(page.getByTestId('stm-answer')).toHaveText('T3, T4, T5 cover everything in 13 minutes instead of 35. 3 of 6 tests can go.');
  await expect(page.getByTestId('stm-mine')).toHaveText('35 minutes, and everything is covered. 13 would be enough.');
  await page.getByTestId('stm-pick-T4').click();
  await page.getByTestId('stm-pick-T2').click();
  await expect(page.getByTestId('stm-mine')).toHaveText('21 minutes, but nothing tests pay.');
  await auditBoth(page, '/lab/suitemin web shop', findings);

  await page.getByTestId('stm-example-1').click();
  await expect(page.getByTestId('stm-answer')).toHaveText('B, C cover everything in 6 minutes instead of 10. 1 of 3 tests can go.');
  await expect(page.getByTestId('stm-essential')).toHaveText('Must stay: B is the only test for e; C is the only test for f.');
  await expect(page.getByTestId('stm-greedy')).toHaveText('It ends at 10 minutes, and the best is 6. Taking the best test each time does not always give the best suite.');
  await page.getByTestId('lab-end').click();
  await auditBoth(page, '/lab/suitemin greedy', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('stm-text').fill('A 4: a\nB 3:');
  await expect(page.getByTestId('stm-error')).toHaveText('B covers nothing. Type at least one requirement after the colon. Showing the last answer that worked.');
  await expect(page.getByTestId('stm-answer')).toContainText('in 6 minutes');
  await page.getByTestId('stm-text').fill('A 4: a\nB 3: b');
  await expect(page.getByTestId('stm-error')).toHaveCount(0);
  await expect(page.getByTestId('stm-answer')).toHaveText('All 2 tests are needed: leaving out any of them loses a requirement.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=suitemin&seed=7');
  const set = practiceSet(7, 5, ['suitemin']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Test suite minimisation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
