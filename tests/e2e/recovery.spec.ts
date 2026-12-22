import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The recovery lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('log-based recovery lab: redo and undo lists, deferred update, aborts, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('log-based recovery');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 556');
  await page.getByTestId('lab-log-based').click();
  await expect(page).toHaveURL(/\/lab\/recovery$/);

  const ops = page.getByTestId('rc-op');
  const finals = page.getByTestId('rc-final');
  const txs = page.getByTestId('rc-tx');
  await expect(page.getByTestId('rc-answer')).toHaveText('Redo T1, T3; undo T2; nothing for T0 (finished before the checkpoint).');
  await expect(txs).toHaveCount(4);
  await expect(txs.nth(0)).toHaveText('T0: Nothing to do — committed before the checkpoint, so its changes are already on disk.');
  await expect(txs.nth(2)).toHaveText('T2: Undo — no commit or abort record: it was running at the crash.');
  await expect(ops).toHaveText(['1. Undo <T2, A, 950, 900>: A = 950', '2. Redo <T1, B, 2050, 2100>: B = 2100', '3. Redo <T3, D, 50, 80>: D = 80']);
  await expect(finals).toHaveText(['A = 950 (restored by undoing T2)', 'B = 2100 (redone from T1)', 'C = 600 (written by T1 before the checkpoint)', 'D = 80 (redone from T3)']);
  await expect(page.getByTestId('rc-record').nth(6)).toHaveText(/^\s*7\s+<checkpoint \{T1\}>$/);
  await expect(page.getByTestId('rc-record').nth(10)).toHaveText(/^11\s+<T2, A, 950, 900> ← undo$/);
  await both(page, '/lab/recovery immediate', findings);

  // Deferred update: nothing to undo; T1's update before the checkpoint is redone too.
  await page.getByTestId('rc-mode-deferred').click();
  await expect(page.getByTestId('rc-answer')).toHaveText('Redo T1, T3; ignore T2; nothing for T0 (finished before the checkpoint).');
  await expect(ops).toHaveText(['1. Redo <T1, C, 700, 600>: C = 600', '2. Redo <T1, B, 2050, 2100>: B = 2100', '3. Redo <T3, D, 50, 80>: D = 80']);
  await both(page, '/lab/recovery deferred', findings);

  await page.getByTestId('rc-example-2').click();
  await expect(page.getByTestId('rc-answer')).toHaveText('Redo T1; undo T2.');
  await expect(txs.nth(0)).toHaveText('T1: Redo — has a commit record after the start of the log.');
  await expect(ops).toHaveCount(4);
  await expect(finals).toHaveText(['A = 400 (redone from T1)', 'B = 400 (redone from T1)', 'C = 200 (restored by undoing T2)']);

  await page.getByTestId('rc-example-3').click();
  await expect(page.getByTestId('rc-answer')).toHaveText('Redo T3; undo T2, T4; nothing for T1 (finished before the checkpoint).');
  await expect(txs.nth(0)).toHaveText('T1: Nothing to do — aborted before the checkpoint, so its rollback is already on disk.');
  await expect(ops).toHaveText(['1. Undo <T4, Z, 1, 2>: Z = 1', '2. Undo <T2, Y, 7, 9>: Y = 7', '3. Undo <T2, Y, 5, 7>: Y = 5', '4. Redo <T3, X, 10, 30>: X = 30']);
  await both(page, '/lab/recovery abort', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rc-log').fill('T1 start\nT1 commit\nT1 A 1 2');
  await expect(page.getByTestId('rc-error')).toHaveText('Line 3 ("T1 A 1 2"): T1 has already committed or aborted. Showing the last answer that worked.');
  await expect(page.getByTestId('rc-answer')).toHaveText('Redo T3; undo T2, T4; nothing for T1 (finished before the checkpoint).');
  await page.getByTestId('rc-log').fill('T1 start\ncheckpoint\nT1 commit');
  await expect(page.getByTestId('rc-error')).toContainText('the checkpoint must list the transactions running at that point (T1).');
  await page.getByTestId('rc-log').fill('T1 start\ncheckpoint T1\nT1 A 5 6\nT1 commit');
  await expect(page.getByTestId('rc-error')).toHaveCount(0);
  await expect(page.getByTestId('rc-answer')).toHaveText('Redo T1; undo none.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=recovery&seed=7');
  const set = practiceSet(7, 5, ['recovery']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Log-based recovery');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
