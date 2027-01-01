import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Edge colouring lab: a league, a bipartite timetable, the Petersen graph, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('vizing');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 831');
  await page.getByTestId('lab-edge').click();
  await expect(page).toHaveURL(/\/lab\/edgecol$/);

  await expect(page.getByTestId('edc-answer')).toHaveText('5 rounds are needed for 10 meetings: one more than the 4 meetings of A.');
  await expect(page.getByTestId('edc-reason')).toHaveText('A has 4 meetings, but 4 rounds are too few: with 5 people a round holds at most 2 meetings, so 4 rounds hold 8, and there are 10.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText(/^Round 5: [A-E]-[A-E], [A-E]-[A-E]\. Free: [A-E]\.$/);
  await auditBoth(page, '/lab/edgecol league', findings);

  await page.getByTestId('edc-example-1').click();
  await expect(page.getByTestId('edc-answer')).toHaveText('3 rounds are needed for 8 meetings: as many as T1 has meetings.');
  await expect(page.getByTestId('edc-reason')).toContainText('König’s theorem');
  await page.getByTestId('edc-example-2').click();
  await expect(page.getByTestId('edc-answer')).toHaveText('4 rounds are needed for 15 meetings: one more than the 3 meetings of A.');
  await expect(page.getByTestId('edc-reason')).toHaveText('A has 3 meetings. Counting alone does not rule out 3 rounds, but the search tried every plan with 3 rounds and none works.');
  await auditBoth(page, '/lab/edgecol petersen', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('edc-meetings').fill('A-B AB');
  await expect(page.getByTestId('edc-error')).toHaveText('"AB" is not a meeting. Write two short names with a hyphen, such as A-B. Showing the last answer that worked.');
  await expect(page.getByTestId('edc-answer')).toContainText('4 rounds are needed for 15 meetings');
  await page.getByTestId('edc-meetings').fill('A-B');
  await expect(page.getByTestId('edc-error')).toHaveCount(0);
  await expect(page.getByTestId('edc-answer')).toHaveText('1 round is needed for 1 meeting: as many as A has meetings.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=edgecol&seed=7');
  const set = practiceSet(7, 5, ['edgecol']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Edge colouring');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
