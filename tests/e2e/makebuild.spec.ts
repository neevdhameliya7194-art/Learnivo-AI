import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Incremental build lab: changed header, same contents, whole build, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('incremental build');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 826');
  await page.getByTestId('lab-incremental').click();
  await expect(page).toHaveURL(/\/lab\/makebuild$/);

  await expect(page.getByTestId('mkb-answer')).toHaveText('4 of 5 targets are built again, in 10 s instead of 16 s. With enough processors it takes 6 s.');
  await expect(page.getByTestId('mkb-slowest')).toContainText('util.o → tests.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('tests: util.o is newer, so it is built again (4 s).');
  await auditBoth(page, '/lab/makebuild header', findings);

  await page.getByTestId('mkb-example-2').click();
  await expect(page.getByTestId('mkb-answer')).toHaveText('1 of 5 targets is built again, in 2 s instead of 16 s. With enough processors it takes 2 s.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('It comes out exactly as before');
  await auditBoth(page, '/lab/makebuild same contents', findings);
  await page.getByTestId('mkb-by-time').click();
  await expect(page.getByTestId('mkb-answer')).toContainText('3 of 5 targets are built again, in 7 s');

  // Mistakes keep the last answer.
  await page.getByTestId('mkb-changed').fill('util.o');
  await expect(page.getByTestId('mkb-error')).toHaveText('util.o is built by a rule. Change a source file instead. Showing the last answer that worked.');
  await expect(page.getByTestId('mkb-answer')).toContainText('3 of 5 targets');
  await page.getByTestId('mkb-changed').fill('main.c');
  await expect(page.getByTestId('mkb-error')).toHaveCount(0);
  await expect(page.getByTestId('mkb-answer')).toHaveText('2 of 5 targets are built again, in 4 s instead of 16 s. With enough processors it takes 4 s.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=makebuild&seed=7');
  const set = practiceSet(7, 5, ['makebuild']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Rebuilding only what changed');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
