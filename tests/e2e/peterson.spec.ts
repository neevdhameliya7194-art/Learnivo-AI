import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Peterson's algorithm lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test("Peterson's algorithm lab: stepping, failed attempts, the state-space check, mistakes and practice", async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('peterson');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 353');
  await page.getByTestId('lab-peterson').click();
  await expect(page).toHaveURL(/\/lab\/peterson$/);

  await expect(page.getByTestId('pt-answer')).toHaveText('P0 entered the critical section 1 time and P1 1 time, with 1 busy-wait step. No problem in this run.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. P0 leaves its remainder section and wants to enter.');
  for (let i = 0; i < 7; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('8. P1 tests flag[0] && turn == 0 is true (flag[0] = true, turn = 0), so it busy-waits.');
  await expect(page.getByTestId('pt-vars')).toHaveText('flag[0] = true, flag[1] = true, turn = 0');
  await expect(page.getByTestId('pt-pc-1')).toHaveText('▶ while (flag[0] && turn == 0) wait');
  await expect(page.getByTestId('pt-check').first()).toHaveText('✓ Mutual exclusion: holds. No order of steps puts both processes in the critical section.');
  await both(page, '/lab/peterson both want in', findings);

  await page.getByTestId('pt-example-1').click();
  await expect(page.getByTestId('pt-answer')).toHaveText('P0 entered the critical section 0 times and P1 0 times, with 2 busy-wait steps. Problems: deadlock from step 4.');
  await expect(page.getByTestId('pt-check').nth(1)).toHaveText('✗ Deadlock: possible. Both processes can end up waiting for each other for ever.');

  await page.getByTestId('pt-example-2').click();
  await expect(page.getByTestId('pt-answer')).toHaveText('P0 entered the critical section 1 time and P1 1 time, with 0 busy-wait steps. Problems: mutual exclusion broken at step 6.');
  for (let i = 0; i < 5; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('6. P1 sets flag[1] = true. It is now in the critical section. Both processes are in the critical section: mutual exclusion is broken!');
  await both(page, '/lab/peterson both inside', findings);

  await page.getByTestId('pt-example-3').click();
  await expect(page.getByTestId('pt-answer')).toHaveText('P0 entered the critical section 1 time and P1 1 time, with 1 busy-wait step. Problems: a needless wait at step 5.');
  await expect(page.getByTestId('pt-check').nth(2)).toHaveText('✗ Progress: broken. A process can be made to wait while the other is in its remainder section.');

  // Mistakes keep the last answer.
  await page.getByTestId('pt-steps').fill('P0 P2');
  await expect(page.getByTestId('pt-error')).toHaveText('"P2" is not a process. Use P0 and P1 (or just 0 and 1). Showing the last answer that worked.');
  await expect(page.getByTestId('pt-answer')).toContainText('a needless wait at step 5');
  await page.getByTestId('pt-algo-peterson').click();
  await page.getByTestId('pt-steps').fill('P1 P1 P1 P1 P1');
  await page.getByTestId('pt-turn').fill('1');
  await expect(page.getByTestId('pt-error')).toHaveCount(0);
  await expect(page.getByTestId('pt-answer')).toHaveText('P0 entered the critical section 0 times and P1 1 time, with 0 busy-wait steps. No problem in this run.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=peterson&seed=7');
  const set = practiceSet(7, 5, ['peterson']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText("Peterson's algorithm");
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
