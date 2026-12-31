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

test('Parallel-prefix adder lab: networks, stages, costs, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('kogge');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 807');
  await page.getByTestId('lab-parallel-prefix').click();
  await expect(page).toHaveURL(/\/lab\/prefixadd$/);

  await expect(page.getByTestId('pa-answer')).toHaveText('181 + 75 = 256. All carries are known after 3 stages with 17 cells.');
  await expect(page.getByTestId('lab-note')).toHaveText('Every bit alone: bit 0 makes a carry.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await both(page, '/lab/prefixadd kogge', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Sum: each bit is p ⊕ the carry from the group below it. The carry-out is 1.');
  await page.getByTestId('pa-brent').click();
  await expect(page.getByTestId('pa-answer')).toHaveText('181 + 75 = 256. All carries are known after 5 stages with 11 cells.');
  await page.getByTestId('pa-bits-16').click();
  await page.getByTestId('pa-cin').click();
  await expect(page.getByTestId('pa-answer')).toHaveText('181 + 75 + 1 = 257. All carries are known after 7 stages with 26 cells.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('pa-table')).toContainText('Sklansky');
  await both(page, '/lab/prefixadd brent', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pa-a').fill('70000');
  await expect(page.getByTestId('pa-error')).toHaveText('a must be a whole number from 0 to 65535 (16 bits). Showing the last answer that worked.');
  await expect(page.getByTestId('pa-answer')).toContainText('181 + 75 + 1 = 257');
  await page.getByTestId('pa-a').fill('65535');
  await expect(page.getByTestId('pa-error')).toHaveCount(0);
  await expect(page.getByTestId('pa-answer')).toHaveText('65535 + 75 + 1 = 65611. All carries are known after 7 stages with 26 cells.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=prefixadd&seed=7');
  const set = practiceSet(7, 5, ['prefixadd']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Parallel-prefix adder');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
