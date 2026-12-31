import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The secretary problem lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Secretary problem lab: chance, best rule, random orders, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('optimal stopping');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 816');
  await page.getByTestId('lab-secretary').click();
  await expect(page).toHaveURL(/\/lab\/secretary$/);

  await expect(page.getByTestId('sec-answer')).toHaveText('Letting 3 of 10 go by gets the very best one with chance 0.3987. That is the best rule.');
  await expect(page.getByTestId('sec-sim')).toHaveText('Played out in 2000 random orders, your rule won 41.1% of the time; the formula says 39.87%.');
  await expect(page.getByTestId('sec-story')).toHaveText('The first 3 go by; the best of them ranks 4. Take candidate 4, the first one better than all before: rank 3 of 10.');
  await both(page, '/lab/secretary ten', findings);
  await page.getByTestId('sec-again').click();
  await expect(page.getByTestId('sec-story')).not.toContainText('the best of them ranks 4. Take candidate 4,');
  await page.getByTestId('sec-example-1').click();
  await expect(page.getByTestId('sec-answer')).toHaveText('Letting 37 of 100 go by gets the very best one with chance 0.371. That is the best rule.');
  await both(page, '/lab/secretary hundred', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sec-r').fill('100');
  await expect(page.getByTestId('sec-error')).toContainText('The number you let go by must be a whole number from 0 to 99.');
  await expect(page.getByTestId('sec-answer')).toContainText('Letting 37 of 100');
  await page.getByTestId('sec-r').fill('1');
  await page.getByTestId('sec-n').fill('20');
  await expect(page.getByTestId('sec-error')).toHaveCount(0);
  await expect(page.getByTestId('sec-answer')).toHaveText('Letting 1 of 20 go by gets the very best one with chance 0.1774. The best rule lets 7 go by, with chance 0.3842.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=secretary&seed=7');
  const set = practiceSet(7, 5, ['secretary']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Secretary problem');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
