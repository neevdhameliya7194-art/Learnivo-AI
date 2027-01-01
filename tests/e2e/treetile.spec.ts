import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Instruction selection lab: best tiling, maximal munch, missing instructions, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('instruction selection');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 826');
  await page.getByTestId('lab-instruction').click();
  await expect(page).toHaveURL(/\/lab\/treetile$/);

  await expect(page.getByTestId('ttl-answer')).toHaveText('The cheapest cover costs 4, with 3 instructions. Maximal munch costs 4. One instruction for each operation costs 9.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('M[a + i × 8] + 5: ADD 1 + 4 = 5; ADDI 1 + 3 = 4; ADDM 3 + 2 = 5. Cheapest: ADDI, 4.');
  await expect(page.getByTestId('ttl-code')).toContainText('ADDI t3, t2, 5');
  await auditBoth(page, '/lab/treetile array', findings);

  await page.getByTestId('ttl-example-1').click();
  await expect(page.getByTestId('ttl-answer')).toHaveText('The cheapest cover costs 3, with 2 instructions. Maximal munch costs 4. One instruction for each operation costs 5.');
  await page.getByTestId('ttl-view-munch').click();
  await expect(page.getByTestId('ttl-code')).toContainText('ADDM t2, x, (t1)');
  await expect(page.getByTestId('ttl-cost')).toHaveText('Cost 4.');
  await auditBoth(page, '/lab/treetile munch', findings);
  await page.getByTestId('ttl-tile-addm').click();
  await expect(page.getByTestId('ttl-answer')).toContainText('Maximal munch costs 3.');

  // Mistakes keep the last answer.
  await page.getByTestId('ttl-expr').fill('a / 2');
  await expect(page.getByTestId('ttl-error')).toContainText('Cannot read "/ 2".');
  await expect(page.getByTestId('ttl-answer')).toContainText('The cheapest cover costs 3');
  await page.getByTestId('ttl-expr').fill('a * 2');
  await expect(page.getByTestId('ttl-error')).toHaveCount(0);
  await expect(page.getByTestId('ttl-answer')).toHaveText('The cheapest cover costs 1, with 1 instruction. Maximal munch costs 1. One instruction for each operation costs 4.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=treetile&seed=7');
  const set = practiceSet(7, 5, ['treetile']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Instruction selection');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
