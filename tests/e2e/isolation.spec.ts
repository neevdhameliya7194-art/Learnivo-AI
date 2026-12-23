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

test('SQL isolation lab: dirty, non-repeatable and phantom reads at four levels, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('isolation');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 581');
  await page.getByTestId('lab-isolation').click();
  await expect(page).toHaveURL(/\/lab\/isolation$/);

  await expect(page.getByTestId('iso-answer')).toHaveText('The weakest level that keeps this schedule free of read anomalies is read committed.');
  await expect(page.getByTestId('iso-line').nth(0)).toHaveText('Read uncommitted: dirty read (r2(A) sees A = 50 from T1, which has not committed and later aborts).');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. T2 reads A: read uncommitted 50, read committed 100, repeatable read 100, serializable 100.');
  await both(page, '/lab/isolation dirty read', findings);

  await page.getByTestId('iso-example-1').click();
  await expect(page.getByTestId('iso-answer')).toHaveText('The weakest level that keeps this schedule free of read anomalies is repeatable read.');
  await page.getByTestId('iso-example-3').click();
  await expect(page.getByTestId('iso-answer')).toHaveText('The weakest level that keeps this schedule free of read anomalies is serializable.');
  await expect(page.getByTestId('iso-line').nth(2)).toHaveText('Repeatable read: phantom (T1 counts 2 rows, then 3).');
  await expect(page.getByTestId('iso-problems')).toContainText('Phantom');
  await both(page, '/lab/isolation all three', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('iso-schedule').fill('w1(A,2) w2(A,3) r1(A)');
  await expect(page.getByTestId('iso-error')).toHaveText('T2 writes A while T1 still holds an uncommitted write of it. Every level makes T2 wait, so end T1 first. Showing the last answer that worked.');
  await expect(page.getByTestId('iso-answer')).toContainText('is serializable.');
  await page.getByTestId('iso-schedule').fill('r1(A) c1');
  await expect(page.getByTestId('iso-error')).toHaveCount(0);
  await expect(page.getByTestId('iso-answer')).toHaveText('This schedule has no read anomaly even at read uncommitted, the weakest level.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=isolation&seed=7');
  const set = practiceSet(7, 5, ['isolation']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('SQL isolation levels');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
