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

test('Copy-on-write lab: sharing, write faults, exec, exit, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('read-only after a fork');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 566');
  await page.getByTestId('lab-copy-on-write').click();
  await expect(page).toHaveURL(/\/lab\/cowfork$/);

  await expect(page.getByTestId('cw-answer')).toHaveText('2 pages copied instead of 4: copy-on-write saves 2. At most 6 frames in use, against 8.');
  await expect(page.getByTestId('lab-note')).toHaveText("1. A gets a copy of P's page table, not of the pages. All 4 pages are shared and marked read-only in both.");
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('cw-event')).toHaveText('After: write A 2 x');
  await expect(page.getByTestId('lab-note')).toHaveText('3. Page 2 is read-only, so the write faults. Frame 2 has 2 users, so the kernel copies it to frame 5, gives that to A and writes x there. Frame 2 now has 1 user.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('But P is the only user of frame 2 now, so the kernel just makes it writable. No copy.');
  await both(page, '/lab/cowfork both write', findings);

  await page.getByTestId('cw-example-1').click();
  await expect(page.getByTestId('cw-answer')).toHaveText('0 pages copied instead of 4: copy-on-write saves 4. At most 4 frames in use, against 8.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('no frame becomes free, because each one still has another user');
  await both(page, '/lab/cowfork exec', findings);

  await page.getByTestId('cw-example-2').click();
  await expect(page.getByTestId('cw-line').nth(2)).toHaveText('The price is 3 write faults, 2 with a copy and 1 without. Each one traps into the kernel.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('6. A ends and lets go of its pages: 1 frame had no other user and is freed.');
  await both(page, '/lab/cowfork two children', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cw-script').fill('write A 1 x');
  await expect(page.getByTestId('cw-error')).toHaveText('In "write A 1 x", A is not running. Showing the last answer that worked.');
  await expect(page.getByTestId('cw-answer')).toContainText('2 pages copied instead of 6');
  await page.getByTestId('cw-script').fill('write P 1 x');
  await expect(page.getByTestId('cw-error')).toHaveCount(0);
  await expect(page.getByTestId('cw-answer')).toHaveText('There is no fork here, so nothing is shared and nothing is copied.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cowfork&seed=7');
  const set = practiceSet(7, 5, ['cowfork']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Copy-on-write fork');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
