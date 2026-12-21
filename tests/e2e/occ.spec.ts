import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The optimistic concurrency control lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Optimistic concurrency control lab: tests 1 to 3, rollbacks, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('optimistic');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 475');
  await page.getByTestId('lab-optimistic').click();
  await expect(page).toHaveURL(/\/lab\/occ$/);

  await expect(page.getByTestId('oc-answer')).toHaveText('T1 commits (serial order T1); T2 is rolled back. Fails against T1: T1 wrote A while T2 was reading (T2 started at 2, T1 finished at 6), so T2 may have read an old value.');
  await expect(page.getByTestId('oc-verdict-0')).toHaveText('T1 is validated first (at 4): nothing to check against, so it commits.');
  await both(page, '/lab/occ rollback', findings);

  await page.getByTestId('oc-example-1').click();
  await expect(page.getByTestId('oc-answer')).toHaveText('All 3 transactions commit; the equivalent serial order is the validation order T1 → T2 → T3.');
  await expect(page.getByTestId('oc-check-2-0')).toHaveText('• Test 1 against T1: T1 finished at 5, before T3 started at 6.');
  await expect(page.getByTestId('oc-check-2-1')).toHaveText('• Test 2 against T2: T2 finished at 8, before T3 validated at 9, and T2 wrote {B}, nothing T3 read.');

  await page.getByTestId('oc-example-2').click();
  await expect(page.getByTestId('oc-answer')).toHaveText('All 2 transactions commit; the equivalent serial order is the validation order T1 → T2.');
  await expect(page.getByTestId('oc-check-1-0')).toHaveText('• Test 3 against T1: T1 is still writing (until 8) when T2 validates at 5, but T1 writes {A}, nothing T2 reads or writes.');
  await page.getByTestId('oc-two').click();
  await expect(page.getByTestId('oc-check-1-0')).toHaveText('• Fails against T1: T1 finishes at 8, not before T2 validates at 5 (tests 1 and 2 both need T1 to have finished).');
  await both(page, '/lab/occ two tests', findings);

  await page.getByTestId('oc-example-3').click();
  await expect(page.getByTestId('oc-answer')).toHaveText('T1 and T3 commit (serial order T1 → T3); T2 is rolled back. Fails against T1: T1 wrote A while T2 was reading (T2 started at 2, T1 finished at 5), so T2 may have read an old value.');
  await expect(page.getByTestId('oc-verdict-2')).toHaveText('T3 passes against T1, so it commits.');

  // Mistakes keep the last answer.
  await page.getByTestId('oc-txns').fill('T1 1 3 5 R:A W:A\nT2 2 3 7 R:A W:B');
  await expect(page.getByTestId('oc-error')).toHaveText('Line 2: T2 and T1 are both validated at 3; validation times must differ. Showing the last answer that worked.');
  await expect(page.getByTestId('oc-answer')).toContainText('T1 and T3 commit');
  await page.getByTestId('oc-txns').fill('T1 1 3 5 R:A W:A\nT2 5 6 7 R:A W:B');
  await expect(page.getByTestId('oc-error')).toHaveCount(0);
  await expect(page.getByTestId('oc-check-1-0')).toHaveText('• Test 1 against T1: T1 finished at 5, just as T2 started at 5.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=occ&seed=7');
  const set = practiceSet(7, 5, ['occ']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Optimistic concurrency control');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
