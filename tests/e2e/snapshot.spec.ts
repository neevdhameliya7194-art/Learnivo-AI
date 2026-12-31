import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('snapshot lab: markers, money on its way, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('chandy–lamport');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 801');
  await page.getByTestId('lab-snapshot').click();
  await expect(page).toHaveURL(/\/lab\/snapshot$/);

  await expect(page.getByTestId('sn-answer')).toHaveText('The snapshot is consistent: 140 in the processes + 10 in the channels = 150.');
  await expect(page.getByTestId('sn-graph')).toHaveAttribute('aria-label', 'Time lines. P saves 80 at time 3, Q saves 60 at time 6. 20 from P to Q, time 1 to 6; 10 from Q to P, time 2 to 8.');
  await expect(page.getByTestId('lab-note')).toHaveText('Time 1. P sends 20 to Q.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Time 3. P starts the snapshot: it saves its balance 80 and sends a marker to Q.');
  await expect(page.getByTestId('sn-balance')).toHaveText('Balances now: P 80, Q 40.');
  await expect(page.getByTestId('sn-line').nth(3)).toHaveText('If everybody only read the balance at time 3, the sum would be 120: the 30 on its way would be missing.');
  await both(page, '/lab/snapshot two', findings);

  await page.getByTestId('sn-example-1').click();
  await expect(page.getByTestId('sn-answer')).toHaveText('The snapshot is consistent: 220 in the processes + 80 in the channels = 300.');
  await expect(page.getByTestId('sn-line').nth(1)).toHaveText('Money on its way: Q → R 25, R → Q 15, R → P 40. Together 80.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Time 11. P gets the marker from R and stops watching that channel.');
  await both(page, '/lab/snapshot three', findings);
  await page.getByTestId('sn-example-2').click();
  await expect(page.getByTestId('sn-line').nth(1)).toHaveText('No money was on its way: every channel is empty in the snapshot.');

  // Mistakes keep the last answer.
  await page.getByTestId('sn-transfers').fill('P > Q 200 at 1 takes 2');
  await expect(page.getByTestId('sn-error')).toHaveText('P has only 80 at time 1 and cannot send 200. Showing the last answer that worked.');
  await expect(page.getByTestId('sn-answer')).toContainText('120 in the processes');
  await page.getByTestId('sn-transfers').fill('P > Q 30 at 4 takes 6');
  await expect(page.getByTestId('sn-error')).toHaveCount(0);
  await expect(page.getByTestId('sn-answer')).toHaveText('The snapshot is consistent: 90 in the processes + 30 in the channels = 120.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=snapshot&seed=7');
  const set = practiceSet(7, 5, ['snapshot']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Chandy–Lamport snapshot');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
