import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The CFS lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Completely Fair Scheduler lab: weights, slices, vruntime, late arrivals, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('vruntime');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 543');
  await page.getByTestId('lab-completely').click();
  await expect(page).toHaveURL(/\/lab\/cfs$/);

  await expect(page.getByTestId('cf-answer')).toHaveText('All 2 tasks finish by 200 ms in 7 slices: A at 123.7, B at 200. Average turnaround 161.8 ms, average waiting 61.83 ms.');
  await expect(page.getByTestId('cf-weights')).toHaveText('Weights from nice: A nice 0 → 1024, B nice 5 → 335.');
  await expect(page.getByTestId('lab-note')).toHaveText(
    '1. A, B joined at min_vruntime 0. A has the smallest vruntime (0), a tie, so the first listed: 2 runnable, Σw = 1359; period = 48 ms; slice = 48 × 1024 ÷ 1359 = 36.17 ms. It runs 0–36.17 ms; vruntime 0 + 36.17 × 1024 ÷ 1024 = 36.17.',
  );
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. B has the smallest vruntime (0): 2 runnable, Σw = 1359; period = 48 ms; slice = 48 × 335 ÷ 1359 = 11.83 ms. It runs 36.17–48 ms; vruntime 0 + 11.83 × 1024 ÷ 335 = 36.17.');
  await expect(page.getByTestId('cf-queue')).toContainText('B');
  await expect(page.getByTestId('cf-table')).toContainText('123.7');
  await both(page, '/lab/cfs nice 0 and nice 5', findings);

  await page.getByTestId('cf-example-2').click();
  await expect(page.getByTestId('cf-answer')).toHaveText('All 3 tasks finish by 300 ms in 18 slices: A at 292, B at 300, C at 236. Average turnaround 262.7 ms, average waiting 162.7 ms.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('3. C joined at min_vruntime 24.');
  await both(page, '/lab/cfs late arrival', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cf-tasks').fill('A 25 0 5');
  await expect(page.getByTestId('cf-error')).toContainText('Task A: nice must be a whole number from −20 to 19.');
  await expect(page.getByTestId('cf-answer')).toContainText('All 3 tasks finish by 300 ms');
  await page.getByTestId('cf-tasks').fill('A 0 10 5');
  await expect(page.getByTestId('cf-error')).toHaveCount(0);
  await expect(page.getByTestId('cf-answer')).toHaveText('The task finishes by 15 ms in 1 slice: A at 15. Average turnaround 5 ms, average waiting 0 ms.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cfs&seed=7');
  const set = practiceSet(7, 5, ['cfs']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Completely Fair Scheduler');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
