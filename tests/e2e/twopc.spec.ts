import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The two-phase commit lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Two-phase commit lab: commit, a NO vote, crashes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('coordinator');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 2 of 411');
  await page.getByTestId('lab-distributed').click();
  await expect(page).toHaveURL(/\/lab\/twopc$/);

  await expect(page.getByTestId('tpc-answer')).toHaveText('All 3 participants voted READY, so T commits everywhere: 12 messages and 9 log records in all.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. Phase 1. C forces <prepare T> to its log and sends PREPARE to P1, P2 and P3.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('3. Phase 2. Every participant voted READY, so C forces <commit T> (T is now committed) and sends COMMIT to P1, P2 and P3.');
  await expect(page.getByTestId('tpc-logs')).toContainText('<prepare T> <commit T>');
  await both(page, '/lab/twopc commit', findings);

  await page.getByTestId('tpc-example-1').click();
  await expect(page.getByTestId('tpc-answer')).toHaveText('P2 voted NO, so T aborts everywhere: 12 messages and 9 log records in all.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. P1 and P3 force <ready T> and answer READY; P2 forces <no T>, answers NO and aborts at once.');

  await page.getByTestId('tpc-example-2').click();
  await expect(page.getByTestId('tpc-answer')).toHaveText(
    'P2 crashed before voting, so C timed out and T aborts everywhere (P2 aborts by itself when it recovers): 11 messages and 8 log records in all.',
  );
  await page.getByTestId('tpc-crashed').fill('3');
  await expect(page.getByTestId('tpc-answer')).toContainText('P3 crashed before voting');

  await page.getByTestId('tpc-example-3').click();
  await expect(page.getByTestId('tpc-answer')).toHaveText(
    'C crashed before deciding: P1, P2 and P3 were blocked until C recovered, and with no <commit T> in its log it aborts T: 12 messages and 9 log records in all.',
  );
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText(
    '3. C crashes after collecting the votes but before logging any decision. P1, P2 and P3 voted READY, so they may neither commit nor abort: blocked, in doubt and still holding locks.',
  );
  await both(page, '/lab/twopc blocked', findings);

  await page.getByTestId('tpc-failure-after').click();
  await expect(page.getByTestId('tpc-answer')).toHaveText(
    'C crashed after logging <commit T>: P1, P2 and P3 were blocked until C recovered, then C sent COMMIT and T commits: 12 messages and 9 log records in all.',
  );

  // Mistakes keep the last answer.
  await page.getByTestId('tpc-votes').fill('Y maybe');
  await expect(page.getByTestId('tpc-error')).toContainText('"MAYBE" is not a vote. Use Y (ready to commit) or N (abort).');
  await expect(page.getByTestId('tpc-answer')).toContainText('C crashed after logging <commit T>');
  await page.getByTestId('tpc-votes').fill('Y N');
  await expect(page.getByTestId('tpc-error')).toHaveCount(0);
  await expect(page.getByTestId('tpc-answer')).toHaveText(
    'C crashed after logging <abort T>: P1 was blocked until C recovered, then C sent ABORT and T aborts: 8 messages and 7 log records in all.',
  );

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=twopc&seed=7');
  const set = practiceSet(7, 5, ['twopc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Two-phase commit');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
