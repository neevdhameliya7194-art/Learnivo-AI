import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Ricart–Agrawala lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Ricart–Agrawala lab: order, deferred replies, message counts, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('ricart');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 520');
  await page.getByTestId('lab-ricart–agrawala').click();
  await expect(page).toHaveURL(/\/lab\/ricart$/);

  await expect(page.getByTestId('rc-answer')).toHaveText('CS order: P4 (1), P1 (3), P2 (3). 3 requests × 2(N − 1) = 24 messages; 3 replies were deferred.');
  await expect(page.getByTestId('rc-compare')).toHaveText("For the same entries, Lamport's algorithm sends 3(N − 1) each = 36 messages, and a central coordinator 3 each = 9.");
  await expect(page.getByTestId('lab-note')).toHaveText('1. P4 (timestamp 1): all 4 other processes reply at once. With 4 replies it enters the CS, first. On exit it sends its deferred replies to P1, P2.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('3. P2 (timestamp 3, tie broken by process number): P3, P5 reply at once; P1, P4 are ahead and defer their replies until leaving the CS. With 4 replies it enters the CS, turn 3. On exit it owes no replies.');
  await expect(page.getByTestId('rc-table')).toContainText('P2');
  await both(page, '/lab/ricart tie', findings);

  await page.getByTestId('rc-example-2').click();
  await expect(page.getByTestId('rc-answer')).toHaveText('CS order: P2 (2), P4 (2), P1 (4), P3 (5). 4 requests × 2(N − 1) = 24 messages; 6 replies were deferred.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. P2 (timestamp 2, tie broken by process number): all 3 other processes reply at once. With 3 replies it enters the CS, first. On exit it sends its deferred replies to P4, P1, P3.');
  await both(page, '/lab/ricart everyone', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rc-reqs').fill('P1:2 P5:3');
  await expect(page.getByTestId('rc-error')).toContainText('P5 is not one of the 4 processes P1 to P4.');
  await expect(page.getByTestId('rc-answer')).toContainText('CS order: P2 (2), P4 (2), P1 (4), P3 (5).');
  await page.getByTestId('rc-reqs').fill('P3:2');
  await expect(page.getByTestId('rc-error')).toHaveCount(0);
  await expect(page.getByTestId('rc-answer')).toHaveText('CS order: P3 (2). 1 request × 2(N − 1) = 6 messages; 0 replies were deferred.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ricart&seed=7');
  const set = practiceSet(7, 5, ['ricart']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Ricart–Agrawala mutual exclusion');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
