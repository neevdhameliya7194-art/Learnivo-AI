import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The deadlock detection lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Deadlock detection lab: wait-for graph, reduction, cycle, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('single-instance');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 534');
  await page.getByTestId('lab-wait-for').click();
  await expect(page).toHaveURL(/\/lab\/waitfor$/);

  await expect(page.getByTestId('wf-answer')).toHaveText('Deadlock: P1, P2, P3 and P4 are deadlocked, with the cycle P1 → P2 → P3 → P1. P4 is stuck waiting behind it.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. No other process can finish: P1, P2, P3 and P4 each wait for a resource held by another of them. Cycle: P1 → P2 → P3 → P1.');
  await expect(page.getByTestId('wf-table')).toContainText('P4');
  await both(page, '/lab/waitfor cycle of three', findings);

  await page.getByTestId('wf-example-1').click();
  await expect(page.getByTestId('wf-answer')).toHaveText('No deadlock: the wait-for graph has no cycle, so the processes can finish in the order P3, P2, P1, P4.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. P3 can finish: it waits for nothing. It releases R3.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. P2 can finish: its requests (R3) can now be granted. It releases R2.');
  await both(page, '/lab/waitfor chain', findings);

  await page.getByTestId('wf-example-2').click();
  await expect(page.getByTestId('wf-answer')).toHaveText('Deadlock: P2 and P3 are deadlocked, with the cycle P2 → P3 → P2.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('3. No other process can finish: P2 and P3 each wait for a resource held by another of them. Cycle: P2 → P3 → P2.');
  await both(page, '/lab/waitfor two apart', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('wf-waits').fill('P1: R9');
  await expect(page.getByTestId('wf-error')).toContainText('P1 waits for R9, but no process holds R9');
  await expect(page.getByTestId('wf-answer')).toContainText('Deadlock: P2 and P3 are deadlocked');
  await page.getByTestId('wf-holds').fill('P1: R1, P2: R2');
  await page.getByTestId('wf-waits').fill('P1: R2');
  await expect(page.getByTestId('wf-error')).toHaveCount(0);
  await expect(page.getByTestId('wf-answer')).toHaveText('No deadlock: the wait-for graph has no cycle, so the processes can finish in the order P2, P1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=waitfor&seed=7');
  const set = practiceSet(7, 5, ['waitfor']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Deadlock detection');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
