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

test('Systolic array lab: beats, sums, other shapes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('systolic');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 553');
  await page.getByTestId('lab-systolic').click();
  await expect(page).toHaveURL(/\/lab\/systolic$/);

  await expect(page.getByTestId('sy-answer')).toHaveText('The product is ready after 7 beats: [7, 5, 4] [16, 11, 13] [25, 17, 22].');
  await expect(page.getByTestId('sy-line').nth(3)).toHaveText('Speed-up: 27 ÷ 7 = 3.857. Use of the cells: 27 ÷ (7 × 9) = 42.86%.');
  await both(page, '/lab/systolic start', findings);
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Beat 1: 1 of 9 cells multiplies. It is cell 1,1: 1 × 1 = 1, sum 1.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Beat 3: 6 of 9 cells multiply. One of them is cell 1,1: 3 × 2 = 6, sum 7. Finished: C11 = 7.');
  await both(page, '/lab/systolic middle', findings);
  await page.screenshot({ path: 'test-results/shot-systolic.png', fullPage: true });
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('Finished: C33 = 22.');
  await page.getByTestId('sy-example-2').click();
  await expect(page.getByTestId('sy-answer')).toHaveText('The product is ready after 5 beats: [−7, 19] [10, 5].');
  await expect(page.getByTestId('lab-note')).toContainText('Before the first beat every sum is 0.');
  await page.getByTestId('sy-example-3').click();
  await expect(page.getByTestId('sy-answer')).toHaveText('The product is ready after 4 beats: [20].');

  // Mistakes keep the last answer.
  await page.getByTestId('sy-a').fill('1 2 3');
  await expect(page.getByTestId('sy-error')).toHaveText('A has 3 columns and B has 4 rows. These must be equal. Showing the last answer that worked.');
  await expect(page.getByTestId('sy-answer')).toContainText('[20]');
  await page.getByTestId('sy-b').fill('1\n1\n1');
  await expect(page.getByTestId('sy-error')).toHaveCount(0);
  await expect(page.getByTestId('sy-answer')).toHaveText('The product is ready after 3 beats: [6].');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=systolic&seed=7');
  const set = practiceSet(7, 5, ['systolic']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Systolic array');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
