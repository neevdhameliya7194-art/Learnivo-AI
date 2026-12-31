import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The bakery lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Bakery lab: tickets, ties, choosing flags, stepping, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bakery');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 800');
  await page.getByTestId('lab-bakery').click();
  await expect(page).toHaveURL(/\/lab\/bakery$/);

  await expect(page.getByTestId('bk-answer')).toHaveText('2 entries into the critical section: P1 at step 5 (ticket 1), P2 at step 12 (ticket 2). Never two at once; P2 is in the critical section now.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. P1 sets choosing[1] = true.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('12. P2 passes P1 (P1 has no ticket) and enters the critical section.');
  await expect(page.getByTestId('bk-state')).toContainText('in the critical section');
  await both(page, '/lab/bakery turns', findings);

  await page.getByTestId('bk-example-1').click();
  await expect(page.getByTestId('bk-answer')).toHaveText('1 entry into the critical section: P1 at step 9 (ticket 1). Never two at once; P1 is in the critical section now and P2 is waiting.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('10. P2 waits: P1 goes first, (1, 1) < (1, 2).');
  await page.getByTestId('bk-example-2').click();
  await expect(page.getByTestId('bk-answer')).toHaveText('1 entry into the critical section: P1 at step 10 (ticket 1). Never two at once; P1 is in the critical section now and P2 is waiting.');
  await page.getByTestId('bk-example-3').click();
  await expect(page.getByTestId('bk-answer')).toHaveText('2 entries into the critical section: P1 at step 16 (ticket 1), P2 at step 23 (ticket 1). Never two at once; P2 is in the critical section now and P3 is waiting.');
  await both(page, '/lab/bakery three', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bk-n').fill('2');
  await expect(page.getByTestId('bk-error')).toHaveText('"P3" is not a process. Use P1 to P2. Showing the last answer that worked.');
  await expect(page.getByTestId('bk-answer')).toContainText('P2 at step 23 (ticket 1)');
  await page.getByTestId('bk-n').fill('3');
  await page.getByTestId('bk-steps').fill('P1 P2 P3 P1 P2 P3 P1 P2 P3 P1 P2 P3 P1 P2 P3 P1 P2 P3 P1 P2 P3 P1 P2 P3 P1 P2');
  await expect(page.getByTestId('bk-error')).toHaveCount(0);
  await expect(page.getByTestId('bk-answer')).toHaveText('2 entries into the critical section: P1 at step 16 (ticket 1), P2 at step 23 (ticket 1). Never two at once; the critical section is free now and P3 is waiting.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bakery&seed=7');
  const set = practiceSet(7, 5, ['bakery']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText("Lamport's bakery algorithm");
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
