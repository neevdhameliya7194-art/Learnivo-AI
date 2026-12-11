import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The two-phase locking lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Two-phase locking lab: waits, early release, deadlock, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('2pl');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 132');
  await page.getByTestId('lab-two-phase').click();
  await expect(page).toHaveURL(/\/lab\/twopl$/);

  await expect(page.getByTestId('tp-answer')).toHaveText('Strict 2PL: all 10 steps ran with 1 wait.');
  await expect(page.getByTestId('tp-line').nth(1)).toHaveText('Ran in this order: R1(A), W1(A), R1(B), W1(B), Commit T1, R2(A), W2(A), R2(B), W2(B), Commit T2');
  await expect(page.getByTestId('lab-note')).toHaveText('T1 gets an S lock on A');
  for (let i = 0; i < 4; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('T2 wants an S lock on A for R2(A) but T1 holds an X lock: T2 waits');
  await both(page, '/lab/twopl strict', findings);

  await page.getByTestId('tp-example-1').click();
  await expect(page.getByTestId('tp-line').nth(1)).toHaveText('Ran in this order: R1(A), W1(A), R1(B), W1(B), R2(A), W2(A), R2(B), W2(B), Commit T1, Commit T2');
  await expect(page.getByTestId('tp-events')).toContainText('T1 unlocks A (it holds every lock it needs and no longer uses A)');
  await page.getByTestId('tp-example-2').click();
  await expect(page.getByTestId('tp-answer')).toHaveText('Strict 2PL: deadlock (T2 → T1 → T2) after 2 operations.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('Deadlock: T2 waits for T1, T1 waits for T2.');
  await both(page, '/lab/twopl deadlock', findings);
  await page.getByTestId('tp-mode-rigorous').click();
  await page.getByTestId('tp-example-3').click();
  await page.getByTestId('tp-mode-rigorous').click();
  await expect(page.getByTestId('tp-events')).not.toContainText('unlocks');

  // Mistakes keep the last answer.
  await page.getByTestId('tp-text').fill('R1(A) X2');
  await expect(page.getByTestId('tp-error')).toContainText('"X2" is not an operation.');
  await expect(page.getByTestId('tp-answer')).toHaveText('Rigorous 2PL: all 7 steps ran with 1 wait.');
  await page.getByTestId('tp-text').fill('R1(A) W1(A) C1');
  await expect(page.getByTestId('tp-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=twopl&seed=7');
  const set = practiceSet(7, 5, ['twopl']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Two-phase locking');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
