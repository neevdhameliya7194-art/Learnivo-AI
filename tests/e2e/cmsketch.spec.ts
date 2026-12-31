import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Count-min sketch lab: counters, estimates, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('heavy hitters');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 818');
  await page.getByTestId('lab-count-min').click();
  await expect(page).toHaveURL(/\/lab\/cmsketch$/);

  await expect(page.getByTestId('cm-answer')).toHaveText('The sketch says “tea” came 6 times. It really came 4 times: other words share its counters.');
  await expect(page.getByTestId('lab-note')).toContainText('“tea” arrives. h1 picks counter 0, h2 picks counter 1.');
  await expect(page.getByTestId('cm-asked')).toHaveText('“tea” uses counter 0 in row 1, counter 1 in row 2. After all 10 words they hold 7, 6. The smallest is 6.');
  await expect(page.getByTestId('cm-bound')).toHaveText('With random hashes, an estimate is at most 5.44 too high (e × 10 ÷ 5) with a chance of at least 86.4% (1 − e^−2).');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('“coffee” arrives.');
  await both(page, '/lab/cmsketch tea stall', findings);
  await page.getByTestId('cm-example-2').click();
  await expect(page.getByTestId('cm-answer')).toHaveText('The sketch says “milk” came 0 times. That is exactly right.');
  await both(page, '/lab/cmsketch never seen', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('cm-width').fill('1');
  await expect(page.getByTestId('cm-error')).toHaveText('Counters in a row: a whole number from 2 to 12. Showing the last answer that worked.');
  await expect(page.getByTestId('cm-answer')).toContainText('“milk” came 0 times');
  await page.getByTestId('cm-width').fill('12');
  await expect(page.getByTestId('cm-error')).toHaveCount(0);
  await page.getByTestId('cm-query').fill('lassi');
  await expect(page.getByTestId('cm-answer')).toContainText('The sketch says “lassi” came');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cmsketch&seed=7');
  const set = practiceSet(7, 5, ['cmsketch']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Count-min sketch');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
