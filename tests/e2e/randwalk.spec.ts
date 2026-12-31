import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The random walk lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Random walk lab: exact chances, parity, drift, spread, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('walker');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 821');
  await page.getByTestId('lab-simple').click();
  await expect(page).toHaveURL(/\/lab\/randwalk$/);

  await expect(page.getByTestId('rw-answer')).toHaveText('After 10 steps the walker is at +2 with probability 0.2051: it needs 6 steps right and 4 left, in any of 210 orders. On average it ends at 0, give or take 3.162 (the standard deviation), and its expected distance from the start is 2.461.');
  await expect(page.getByTestId('rw-working')).toHaveText('P(S = +2) = C(10, 6) × 0.5^6 × 0.5^4 = 210 × 0.0009766 = 0.2051');
  await expect(page.getByTestId('rw-more')).toHaveText('P(S ≥ +2) = 0.377. Back at the start: P(S = 0) = 0.2461. Most likely final position: 0.');
  await expect(page.getByTestId('rw-spread')).toHaveText('After 10 steps the standard deviation is √(4 × 10 × 0.5 × 0.5) = 3.162. Four times as many steps would only double it.');
  await expect(page.getByTestId('rw-table')).toContainText('0.2461');
  await both(page, '/lab/randwalk fair', findings);

  // A biased walk drifts to the right.
  await page.getByTestId('rw-example-2').click();
  await expect(page.getByTestId('rw-answer')).toHaveText('After 30 steps the walker is at +6 with probability 0.1474: it needs 18 steps right and 12 left, in any of 86493225 orders. On average it ends at 6, give or take 5.367 (the standard deviation), and its expected distance from the start is 6.715.');
  await expect(page.getByTestId('rw-working')).toHaveText('P(S = +6) = C(30, 18) × 0.6^18 × 0.4^12 = 86493225 × 1.704 × 10^−9 = 0.1474');
  await expect(page.getByTestId('rw-more')).toHaveText('P(S ≥ +6) = 0.5785. Back at the start: P(S = 0) = 0.07831. Most likely final position: +6.');
  await both(page, '/lab/randwalk biased', findings);

  // An even position after an odd number of steps is impossible.
  await page.getByTestId('rw-example-3').click();
  await expect(page.getByTestId('rw-answer')).toHaveText('After 9 steps the walker cannot be at +2: an odd number of steps always ends on an odd position. On average it ends at 0, give or take 3 (the standard deviation), and its expected distance from the start is 2.461.');
  await expect(page.getByTestId('rw-working')).toHaveText('(9 + 2)/2 is not a whole number, so P(S = +2) = 0');
  await expect(page.getByTestId('rw-more')).toHaveText('P(S ≥ +2) = 0.2539. It cannot be back at 0 after an odd number of steps. Most likely final position: −1 and +1 (equally likely).');
  await both(page, '/lab/randwalk wrong parity', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rw-steps').fill('0');
  await expect(page.getByTestId('rw-error')).toHaveText('The number of steps is a whole number from 1 to 50. Showing the last answer that worked.');
  await expect(page.getByTestId('rw-answer')).toContainText('After 9 steps the walker cannot be at +2');
  await page.getByTestId('rw-steps').fill('4');
  await page.getByTestId('rw-target').fill('6');
  await expect(page.getByTestId('rw-error')).toHaveCount(0);
  await expect(page.getByTestId('rw-answer')).toContainText('After 4 steps the walker cannot be at +6: that is more than 4 steps from the start.');
  await expect(page.getByTestId('rw-working')).toHaveText('|+6| is more than 4, so P(S = +6) = 0');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=randwalk&seed=7');
  const set = practiceSet(7, 5, ['randwalk']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Simple random walk');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
