import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Linked-list loop lab: meeting, entrance, length, no loop, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('tortoise');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 831');
  await page.getByTestId('lab-loop').click();
  await expect(page).toHaveURL(/\/lab\/floydcycle$/);

  await expect(page.getByTestId('fcy-answer')).toHaveText('There is a loop of 5 nodes. It begins at node 3, after 3 nodes outside it. The pointers first meet at node 5 after 5 steps.');
  await expect(page.getByTestId('fcy-phase')).toHaveText('Part 1: do they meet?');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Step 1: Slow is at 1, fast is at 2.');
  await auditBoth(page, '/lab/floydcycle loop', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('fcy-phase')).toHaveText('Part 3: how long is it?');
  await expect(page.getByTestId('lab-note')).toHaveText('Fast is back at node 3 after 5 steps, so the loop has 5 nodes.');
  await expect(page.getByTestId('fcy-memory')).toContainText('would have to remember 8 nodes');

  await page.getByTestId('fcy-example-1').click();
  await expect(page.getByTestId('fcy-answer')).toHaveText('No loop: the list ends after 6 nodes. Fast runs off the end in 3 steps.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Step 3: Fast has run off the end, so the list has no loop.');
  await page.getByTestId('fcy-example-4').click();
  await expect(page.getByTestId('fcy-answer')).toHaveText('There is a loop of 3 nodes. It begins at node 2, after 5 nodes outside it. The pointers first meet at node 5 after 6 steps.');
  await auditBoth(page, '/lab/floydcycle mixed', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fcy-next').fill('1 9 0');
  await expect(page.getByTestId('fcy-error')).toHaveText('Node 1 points to "9". Use 0 to 2, or - for the end of the list. Showing the last answer that worked.');
  await expect(page.getByTestId('fcy-answer')).toContainText('loop of 3 nodes');
  await page.getByTestId('fcy-next').fill('1 2 2');
  await page.getByTestId('fcy-start').fill('1');
  await expect(page.getByTestId('fcy-error')).toHaveCount(0);
  await expect(page.getByTestId('fcy-missed')).toHaveText('Not reached from node 1: 0.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=floydcycle&seed=7');
  const set = practiceSet(7, 5, ['floydcycle']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Loop in a linked list');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
