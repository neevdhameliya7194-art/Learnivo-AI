import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The producer–consumer lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Producer–consumer lab: semaphores, blocking, waking, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bounded-buffer');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 136');
  await page.getByTestId('lab-producer–consumer').click();
  await expect(page).toHaveURL(/\/lab\/semaphore$/);

  await expect(page.getByTestId('sm-answer')).toHaveText('3 items produced, 3 consumed; 0 left in the buffer. Still blocked: C2.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. P1: wait(empty) passes (empty 2 → 1), puts i1, signal(full) (full → 1).');
  await expect(page.getByTestId('sm-empty')).toHaveText('1');
  await expect(page.getByTestId('sm-full')).toHaveText('1');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('3. P2: wait(empty) with empty = 0, so P2 blocks: the buffer is full.');
  await expect(page.getByTestId('sm-waiting')).toHaveText('Blocked on empty: P2. Blocked on full: none.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('4. C1: wait(full) passes, takes i1, then signal(empty) wakes P2, which puts i3 and signals full.');
  await expect(page.getByTestId('sm-table')).toContainText('i2 i3');
  await both(page, '/lab/semaphore full buffer', findings);

  await page.getByTestId('sm-example-1').click();
  await expect(page.getByTestId('sm-answer')).toHaveText('3 items produced, 2 consumed; 1 left in the buffer. No process is blocked.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. C1: wait(full) with full = 0, so C1 blocks: the buffer is empty.');
  await both(page, '/lab/semaphore consumers first', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sm-steps').fill('P1 X3');
  await expect(page.getByTestId('sm-error')).toContainText('"X3" is not a process.');
  await expect(page.getByTestId('sm-answer')).toContainText('3 items produced, 2 consumed');
  await page.getByTestId('sm-steps').fill('P1 C1');
  await expect(page.getByTestId('sm-error')).toHaveCount(0);
  await expect(page.getByTestId('sm-answer')).toHaveText('1 item produced, 1 consumed; 0 left in the buffer. No process is blocked.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=semaphore&seed=7');
  const set = practiceSet(7, 5, ['semaphore']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Producer–consumer semaphores');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
