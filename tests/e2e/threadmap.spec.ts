import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Threads lab: one kernel thread, one each, a pool, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('many-to-one');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 830');
  await page.getByTestId('lab-threads').click();
  await expect(page).toHaveURL(/\/lab\/threadmap$/);

  await expect(page.getByTestId('thr-answer')).toHaveText('Many-to-one: all threads are done at time 25. For 8 units of core time a core stood idle although a thread was ready.');
  await expect(page.getByTestId('thr-finish')).toHaveText('Finished at: T1 22, T2 25, T3 20.');
  await auditBoth(page, '/lab/threadmap many-to-one', findings);

  await page.getByTestId('thr-each').click();
  await expect(page.getByTestId('thr-finish')).toHaveText('Finished at: T1 17, T2 15, T3 12.');
  await page.getByTestId('thr-example-1').click();
  await expect(page.getByTestId('thr-answer')).toHaveText('One-to-one: all threads are done at time 12. No core stood idle while a thread was ready.');
  await page.getByTestId('thr-example-2').click();
  await expect(page.getByTestId('thr-answer')).toHaveText('Many-to-many with 2 kernel threads: all threads are done at time 14. For 16 units of core time a core stood idle although a thread was ready.');
  await auditBoth(page, '/lab/threadmap pool', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('thr-threads').fill('4 2');
  await expect(page.getByTestId('thr-error')).toHaveText('Thread 1 must start and end with CPU time, so it needs an odd count of numbers: CPU, I/O, CPU. Showing the last answer that worked.');
  await expect(page.getByTestId('thr-answer')).toContainText('done at time 14');
  await page.getByTestId('thr-threads').fill('4 2 1');
  await expect(page.getByTestId('thr-error')).toHaveCount(0);
  await expect(page.getByTestId('thr-answer')).toContainText('done at time 7.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=threadmap&seed=7');
  const set = practiceSet(7, 5, ['threadmap']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Thread models');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
