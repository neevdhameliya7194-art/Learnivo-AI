import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The multiple granularity locking lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Multiple granularity locking lab: intention locks, SIX, implicit locks, deadlock, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('granularity');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 236');
  await page.getByTestId('lab-multiple').click();
  await expect(page).toHaveURL(/\/lab\/mgl$/);

  await expect(page.getByTestId('mg-answer')).toHaveText('3 of 4 requests granted at once, 1 had to wait. Nobody is waiting at the end.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. T1 X ra2: Granted: IX on DB, IX on A1, IX on Fa, X on ra2.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('3. T3 S Fa: T3 needs S on Fa, which clashes with T1 (IX), so T3 waits, keeping IS on DB, IS on A1.');
  await expect(page.getByTestId('mg-waiting')).toHaveText('Waiting: T3.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('5. release T1: T1 releases its 4 locks. Then T3 S Fa is granted (IS on DB, IS on A1, S on Fa).');
  await expect(page.getByTestId('mg-waiting')).toHaveText('Nobody is waiting.');
  await expect(page.getByTestId('mg-matrix')).toContainText('SIX');
  await both(page, '/lab/mgl intention locks', findings);

  await page.getByTestId('mg-example-1').click();
  await expect(page.getByTestId('mg-answer')).toHaveText('4 of 5 requests granted at once, 1 had to wait. Still waiting at the end: T3.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. T1 X ra1: Granted: IX on DB, IX on A1, SIX on Fa, X on ra1.');
  await page.getByTestId('mg-example-2').click();
  await expect(page.getByTestId('mg-answer')).toHaveText('2 of 3 requests granted at once, 1 had to wait. Nobody is waiting at the end.');
  await page.getByTestId('mg-example-3').click();
  await expect(page.getByTestId('mg-answer')).toHaveText('2 of 4 requests granted at once, 2 had to wait. Still waiting at the end: T1, T2 — a deadlock: T1 → T2 → T1.');
  await both(page, '/lab/mgl deadlock', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mg-steps').fill('T1 Q Fa');
  await expect(page.getByTestId('mg-error')).toContainText('"Q" is not a lock mode. Use IS, IX, S, SIX or X.');
  await expect(page.getByTestId('mg-answer')).toContainText('a deadlock');
  await page.getByTestId('mg-tree').fill('DB: F1 F2; F1: r1 r2');
  await page.getByTestId('mg-steps').fill('T1 S r1; T2 X F1');
  await expect(page.getByTestId('mg-error')).toHaveCount(0);
  await expect(page.getByTestId('mg-answer')).toHaveText('1 of 2 requests granted at once, 1 had to wait. Still waiting at the end: T2.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mgl&seed=7');
  const set = practiceSet(7, 5, ['mgl']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Multiple granularity locking');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
