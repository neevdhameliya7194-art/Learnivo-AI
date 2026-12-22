import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The bully election lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Bully election lab: messages, winner, totals, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bully');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 495');
  await page.getByTestId('lab-bully').click();
  await expect(page).toHaveURL(/\/lab\/bully$/);

  await expect(page.getByTestId('bu-answer')).toHaveText('P7 becomes the coordinator after 3 elections: 6 ELECTION, 3 OK and 6 COORDINATOR messages, 15 in all.');
  await expect(page.getByTestId('bu-ring')).toHaveText('The ring algorithm with the same 7 live processes would send 14 messages (ELECTION once round the ring, then COORDINATOR once round).');
  await expect(page.getByTestId('lab-note')).toHaveText('1. P5 notices the coordinator is down and sends ELECTION to P6, P7, P8. P6, P7 answer OK, so P5 drops out and waits. P8 has crashed and stays silent.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('3. P7, having answered OK, sends ELECTION to P8. No OK comes back before the timeout, so P7 wins.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('4. P7 sends COORDINATOR to P1, P2, P3, P4, P5, P6.');
  await expect(page.getByTestId('bu-counts')).toHaveText('Totals: 6 ELECTION + 3 OK + 6 COORDINATOR = 15 messages.');
  await expect(page.getByTestId('bu-table')).toContainText('COORDINATOR');
  await both(page, '/lab/bully textbook', findings);

  await page.getByTestId('bu-example-2').click();
  await expect(page.getByTestId('bu-answer')).toHaveText('P6 becomes the coordinator after 4 elections: 13 ELECTION, 6 OK and 5 COORDINATOR messages, 24 in all.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. P2 notices the coordinator is down and sends ELECTION to P3, P4, P5, P6, P7. P3, P4, P6 answer OK, so P2 drops out and waits. P5, P7 have crashed and stay silent.');
  await both(page, '/lab/bully two crashes', findings);

  await page.getByTestId('bu-example-3').click();
  await expect(page.getByTestId('bu-answer')).toHaveText('P5 becomes the coordinator after 1 election: 1 ELECTION, 0 OK and 4 COORDINATOR messages, 5 in all.');

  // Mistakes keep the last answer.
  await page.getByTestId('bu-initiator').fill('6');
  await expect(page.getByTestId('bu-error')).toContainText('P6 has crashed, so it cannot start an election. Pick a live process.');
  await expect(page.getByTestId('bu-answer')).toContainText('P5 becomes the coordinator after 1 election');
  await page.getByTestId('bu-crashed').fill('6, 9');
  await expect(page.getByTestId('bu-error')).toContainText('"9" is not a process.');
  await page.getByTestId('bu-crashed').fill('6');
  await page.getByTestId('bu-initiator').fill('1');
  await expect(page.getByTestId('bu-error')).toHaveCount(0);
  await expect(page.getByTestId('bu-answer')).toHaveText('P5 becomes the coordinator after 5 elections: 15 ELECTION, 10 OK and 4 COORDINATOR messages, 29 in all.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bully&seed=7');
  const set = practiceSet(7, 5, ['bully']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Bully election');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
