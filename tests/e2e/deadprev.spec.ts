import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The wait-die and wound-wait lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Wait-die and wound-wait lab: deadlock broken, both schemes, stepping, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('wound');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 514');
  await page.getByTestId('lab-wait-die').click();
  await expect(page).toHaveURL(/\/lab\/deadprev$/);

  await expect(page.getByTestId('dp-answer')).toHaveText('Wait-die: T2 is rolled back; T1 commits.');
  await expect(page.getByTestId('dp-compare')).toHaveText('Under wound-wait, the same steps roll back T2.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('3. X1(B): T1 (ts 1) is older than T2 (ts 2), so it waits for B.');
  await expect(page.getByTestId('dp-locks')).toHaveText('Locks: A: X(T1); B: X(T2).');
  await expect(page.getByTestId('dp-waits')).toHaveText('Waiting: T1 waits for T2 (B).');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText("4. X2(A): T2 is rolled back (it is younger than T1 (ts 1), which holds A, so it dies) and releases its locks. T1's waiting request X(B) is now granted.");
  await expect(page.getByTestId('dp-waits')).toHaveText('Nobody is waiting.');
  await both(page, '/lab/deadprev wait-die', findings);

  await page.getByTestId('dp-example-1').click();
  await expect(page.getByTestId('dp-answer')).toHaveText('Wait-die: T3 is rolled back; T1 and T2 commit.');
  await page.getByTestId('dp-example-2').click();
  await expect(page.getByTestId('dp-answer')).toHaveText('Wound-wait: T2 is rolled back; T1 and T3 commit.');
  await expect(page.getByTestId('dp-compare')).toHaveText('Under wait-die, the same steps roll back T3.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. X1(A): T2 is rolled back (wounded by the older T1 (ts 1), which wants A) and releases its locks. T1 gets an exclusive lock on A.');
  await both(page, '/lab/deadprev wound-wait', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('dp-order').fill('T1');
  await expect(page.getByTestId('dp-error')).toContainText('Put T2 in the age order too (oldest first).');
  await expect(page.getByTestId('dp-answer')).toHaveText('Wound-wait: T2 is rolled back; T1 and T3 commit.');
  await page.getByTestId('dp-order').fill('T3 T2 T1');
  await expect(page.getByTestId('dp-error')).toHaveCount(0);
  await page.getByTestId('dp-scheme-wait-die').click();
  await expect(page.getByTestId('dp-answer')).toHaveText('Wait-die: T1 is rolled back; T3 and T2 commit.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=deadprev&seed=7');
  const set = practiceSet(7, 5, ['deadprev']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Wait-die and wound-wait');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
