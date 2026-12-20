import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The real-time scheduling lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Real-time scheduling lab: bound, response times, RM against EDF, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hyperperiod');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 429');
  await page.getByTestId('lab-real-time').click();
  await expect(page).toHaveURL(/\/lab\/rtsched$/);

  await expect(page.getByTestId('rt-answer')).toHaveText('U = 0.8333 is above the bound 0.7798, but response-time analysis shows RM still meets every deadline.');
  await expect(page.getByTestId('rt-summary')).toHaveText('Hyperperiod 12; processor busy 83.33% of it; no deadline misses in this RM timeline.');
  await expect(page.getByTestId('rt-line-6')).toHaveText('R(T3): 6 → 7 → 9 → 10; 10 ≤ 12, so T3 meets its deadline.');
  await expect(page.getByTestId('lab-note')).toHaveText('t = 0: T1, T2, T3 released. T1 runs, shortest period among T1, T2, T3; its job finishes.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('t = 1: T2 runs, shortest period among T2, T3; 1 unit left.');
  await both(page, '/lab/rtsched above the bound', findings);

  // RM misses a deadline that EDF meets.
  await page.getByTestId('rt-example-1').click();
  await expect(page.getByTestId('rt-answer')).toHaveText('U = 0.9714 is above the bound 0.8284 and RM fails: T2 can miss its deadline. EDF would meet them all.');
  await expect(page.getByTestId('rt-summary')).toHaveText('Hyperperiod 35; processor busy 94.29% of it; 1 deadline miss in this RM timeline.');
  await expect(page.getByTestId('rt-line-5')).toHaveText('R(T2): 6 → 8, which passes the period 7: T2 misses under RM.');
  await page.getByTestId('rt-policy-edf').click();
  await expect(page.getByTestId('rt-answer')).toHaveText('U = 0.9714 ≤ 1, so EDF meets every deadline.');
  await expect(page.getByTestId('rt-summary')).toHaveText('Hyperperiod 35; processor busy 97.14% of it; no deadline misses in this EDF timeline.');
  await expect(page.getByTestId('lab-note')).toHaveText('t = 0: T1, T2 released. T1 runs, earliest deadline (5) among T1, T2; 1 unit left.');
  await both(page, '/lab/rtsched EDF', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rt-tasks').fill('5 4');
  await expect(page.getByTestId('rt-error')).toContainText('Task 1: the run time C (5) cannot be longer than its period T (4).');
  await expect(page.getByTestId('rt-answer')).toHaveText('U = 0.9714 ≤ 1, so EDF meets every deadline.');
  await page.getByTestId('rt-policy-rm').click();
  await page.getByTestId('rt-tasks').fill('1 2; 1 4');
  await expect(page.getByTestId('rt-error')).toHaveCount(0);
  await expect(page.getByTestId('rt-answer')).toHaveText('U = 0.75 ≤ bound 0.8284, so RM is guaranteed to meet every deadline.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rtsched&seed=7');
  const set = practiceSet(7, 5, ['rtsched']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Rate-monotonic scheduling');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
