import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The max-min fairness lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Max-min fairness lab: progressive filling, weights, everything fitting, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('progressive');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 565');
  await page.getByTestId('lab-max-min').click();
  await expect(page).toHaveURL(/\/lab\/maxmin$/);

  await expect(page.getByTestId('mm-answer')).toHaveText('Max-min fair shares of 10: A 2, B 2.6, C 2.7, D 2.7, after 3 rounds of filling.');
  await expect(page.getByTestId('mm-line').nth(2)).toHaveText('Round 2: 8 left over 3 flows gives a fair share of 2.667 each. Fully served: B (demand 2.6 ≤ 2.667); 5.4 is left.');
  await expect(page.getByTestId('mm-line').nth(5)).toHaveText("Jain's fairness index (Σx)²/(n Σx²) = 10² / (4 × 25.34) = 0.9866");
  await expect(page.getByTestId('mm-weights')).toHaveCount(0);
  await both(page, '/lab/maxmin plain', findings);

  await page.getByTestId('mm-example-1').click();
  await expect(page.getByTestId('mm-answer')).toHaveText('Max-min fair shares of 16: A 4, B 2, C 6, D 4, after 3 rounds of filling.');
  await expect(page.getByTestId('mm-line').nth(1)).toHaveText('Round 1: 16 left over weight 8 gives 2 per unit of weight. Fully served: A (demand 4 ≤ 2.5 × 2 = 5), B (demand 2 ≤ 4 × 2 = 8); 10 is left.');
  await both(page, '/lab/maxmin weighted', findings);

  // The same demands without weights: equal shares serve A, B and D at once.
  await page.getByTestId('mm-mode-plain').click();
  await expect(page.getByTestId('mm-answer')).toHaveText('Max-min fair shares of 16: A 4, B 2, C 6, D 4, after 2 rounds of filling.');
  await expect(page.getByTestId('mm-line').nth(2)).toHaveText('Round 2: 6 left over 1 flow gives a fair share of 6 each. No demand fits, so C gets 6 and the link is full.');

  await page.getByTestId('mm-example-2').click();
  await expect(page.getByTestId('mm-answer')).toHaveText('All 3 demands fit in 20: A 3, B 5, C 4.');
  await expect(page.getByTestId('mm-line').nth(2)).toHaveText('Shares: A 3, B 5, C 4; used 12 of 20, 8 left idle');

  // Mistakes keep the last answer.
  await page.getByTestId('mm-demands').fill('3, five, 4');
  await expect(page.getByTestId('mm-error')).toContainText('“five” is not a number');
  await expect(page.getByTestId('mm-answer')).toHaveText('All 3 demands fit in 20: A 3, B 5, C 4.');
  await page.getByTestId('mm-demands').fill('3, 5, 4');
  await expect(page.getByTestId('mm-error')).toHaveCount(0);
  await page.getByTestId('mm-mode-weighted').click();
  await page.getByTestId('mm-weights').fill('1, 2');
  await expect(page.getByTestId('mm-error')).toContainText('Give one weight per flow: 3 demands but 2 weights.');
  await page.getByTestId('mm-example-3').click();
  await expect(page.getByTestId('mm-answer')).toHaveText('Max-min fair shares of 100: A 10, B 15, C 20, D 30, E 25, after 3 rounds of filling.');
  await expect(page.getByTestId('mm-line').nth(6)).toHaveText('Split in proportion to demand instead: A 6.25, B 9.375, C 12.5, D 56.25, E 15.63 (Jain 0.5418): big asks would take more from the small ones');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=maxmin&seed=7');
  const set = practiceSet(7, 5, ['maxmin']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Max-min fair sharing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
