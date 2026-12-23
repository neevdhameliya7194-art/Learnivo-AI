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

test('Travelling salesman lab: exact trip, nearest-city trip, steps, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('salesman');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 567');
  await page.getByTestId('lab-travelling').click();
  await expect(page).toHaveURL(/\/lab\/tsp$/);

  await expect(page.getByTestId('ts-answer')).toHaveText('The shortest trip is 22.35 long. Always going to the nearest city finds it too.');
  await expect(page.getByTestId('ts-line').nth(3)).toContainText('(5 − 1) × 2^3 = 32 entries');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Sets of 2: 12 entries. The one on the best trip is {B, E} ending in B: coming from E: 3.606 + 3.162 = 6.768.');
  await both(page, '/lab/tsp step 3', findings);

  await page.getByTestId('ts-example-3').click();
  await expect(page.getByTestId('ts-answer')).toHaveText('The shortest trip is 28.97 long. Always going to the nearest city gives 34.51, 19.13% more.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('The smallest is 28.97.');
  await both(page, '/lab/tsp eight towns', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ts-cities').fill('A 0 0\nB 1\nC 2 2');
  await expect(page.getByTestId('ts-error')).toHaveText('Line 2 needs a short name and two numbers, such as A 0 3. Showing the last answer that worked.');
  await expect(page.getByTestId('ts-answer')).toContainText('28.97');
  await page.getByTestId('ts-cities').fill('A 0 0\nB 3 0\nC 0 4');
  await expect(page.getByTestId('ts-error')).toHaveCount(0);
  await expect(page.getByTestId('ts-answer')).toHaveText('The shortest trip is 12 long. Always going to the nearest city finds it too.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=tsp&seed=7');
  const set = practiceSet(7, 5, ['tsp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Travelling salesman problem');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
