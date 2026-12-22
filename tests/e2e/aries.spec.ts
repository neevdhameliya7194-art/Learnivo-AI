import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The ARIES lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('ARIES lab: analysis, redo, undo with CLRs, flushed pages, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('aries recovery');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 530');
  await page.getByTestId('lab-aries').click();
  await expect(page).toHaveURL(/\/lab\/aries$/);

  await expect(page.getByTestId('ar-answer')).toHaveText('Analysis from checkpoint 50: losers T2 and T3, 4 dirty pages. Redo from LSN 10: 5 updates redone, 1 skipped. Undo writes 4 CLRs and ends T2 and T3.');
  await expect(page.getByTestId('ar-analysis-0')).toHaveText('50: Start at the checkpoint: 2 transactions and 3 dirty pages read from it.');
  await expect(page.getByTestId('ar-analysis-4')).toHaveText('80: End of log: T1 committed, so end record is written and it leaves the table.');
  await expect(page.getByTestId('ar-redo-0')).toHaveText('10 T1 P1: skip. pageLSN of P1 is 10 ≥ 10: already on disk.');
  await expect(page.getByTestId('ar-redo-3')).toHaveText('60 T2 P1: redo. pageLSN of P1 was 10 < 60: apply it, pageLSN = 60.');
  await expect(page.getByTestId('ar-tt')).toContainText('running');
  await expect(page.getByTestId('ar-dpt')).toContainText('80');
  await expect(page.getByTestId('ar-undo')).toContainText('CLR');
  await both(page, '/lab/aries checkpoint', findings);

  await page.getByTestId('ar-example-1').click();
  await expect(page.getByTestId('ar-answer')).toHaveText('Analysis from the start of the log: loser T2, 2 dirty pages. Redo from LSN 10: 1 update redone, 1 skipped. Undo writes 1 CLR and ends T2.');
  await expect(page.getByTestId('ar-tt')).toContainText('aborting');

  await page.getByTestId('ar-example-2').click();
  await expect(page.getByTestId('ar-answer')).toHaveText('Analysis from checkpoint 40: losers T1 and T3, 3 dirty pages. Redo from LSN 10: 1 update redone, 4 skipped. Undo writes 4 CLRs and ends T1 and T3.');
  await expect(page.getByTestId('ar-redo-4')).toHaveText('70 T3 A: skip. pageLSN of A is 70 ≥ 70: already on disk.');
  await both(page, '/lab/aries flushed pages', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ar-disk').fill('P9 5');
  await expect(page.getByTestId('ar-error')).toContainText('Page P9 is not updated anywhere in the log.');
  await expect(page.getByTestId('ar-answer')).toContainText('Analysis from checkpoint 40');
  await page.getByTestId('ar-disk').fill('');
  await page.getByTestId('ar-log').fill('10 T1 update P1\n20 T1 commit\n30 T1 update P2');
  await expect(page.getByTestId('ar-error')).toContainText('T1 has an update at LSN 30 after it committed.');
  await page.getByTestId('ar-log').fill('10 T1 update P1\n20 T1 commit');
  await expect(page.getByTestId('ar-error')).toHaveCount(0);
  await expect(page.getByTestId('ar-answer')).toHaveText('Analysis from the start of the log: no losers, 1 dirty page. Redo from LSN 10: 1 update redone, 0 skipped. Nothing to undo.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=aries&seed=7');
  const set = practiceSet(7, 5, ['aries']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('ARIES recovery');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
