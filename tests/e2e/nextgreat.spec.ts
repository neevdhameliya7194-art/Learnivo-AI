import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Next greater element lab: temperatures, falling list, next smaller, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('next greater');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 821');
  await page.getByTestId('lab-monotonic').click();
  await expect(page).toHaveURL(/\/lab\/nextgreat$/);

  await expect(page.getByTestId('ngr-answer')).toHaveText('Next greater: 33, 29, 29, 33, 35, 35, none, none. The stack needs 11 comparisons; scanning to the right needs 12.');
  for (let i = 0; i < 3; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Read 29. It is greater than 26 and 28, so they have their answers and leave the stack. The top is 31, so stop. Push 29.');
  await expect(page.getByTestId('ngr-stack')).toHaveText('Stack, bottom to top: 31, 29. Comparisons so far: 5.');
  await auditBoth(page, '/lab/nextgreat warmer day', findings);

  await page.getByTestId('ngr-example-1').click();
  await expect(page.getByTestId('ngr-answer')).toContainText('The stack needs 13 comparisons; scanning to the right needs 28.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('The list is over. 10 still waits: nothing to the right is greater.');
  await page.getByTestId('ngr-example-2').click();
  await expect(page.getByTestId('ngr-answer')).toContainText('Next smaller: 2, 5, 2, 2, 2, 1, 1, none.');
  await page.getByTestId('lab-end').click();
  await auditBoth(page, '/lab/nextgreat next smaller', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ngr-list').fill('4 x');
  await expect(page.getByTestId('ngr-error')).toHaveText('"x" is not a whole number from 1 to 999. Showing the last answer that worked.');
  await expect(page.getByTestId('ngr-answer')).toContainText('Next smaller: 2, 5');
  await page.getByTestId('ngr-list').fill('2 1 3');
  await page.getByTestId('ngr-greater').click();
  await expect(page.getByTestId('ngr-error')).toHaveCount(0);
  await expect(page.getByTestId('ngr-answer')).toHaveText('Next greater: 3, 3, none. The stack needs 3 comparisons; scanning to the right needs 3.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=nextgreat&seed=7');
  const set = practiceSet(7, 5, ['nextgreat']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Next greater element');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
