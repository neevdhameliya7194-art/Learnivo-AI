import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The boundary value analysis lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Boundary value analysis lab: normal, robust and worst-case tests, classes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('boundary value');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 145');
  await page.getByTestId('lab-boundary').click();
  await expect(page).toHaveURL(/\/lab\/bva$/);

  await expect(page.getByTestId('bv-answer')).toHaveText('Normal boundary value analysis of 2 inputs gives 9 test cases (4n + 1 = 4 × 2 + 1).');
  await expect(page.getByTestId('bv-line').nth(0)).toHaveText('age: valid 18 to 60, nominal ⌊(18 + 60) ÷ 2⌋ = 39; test values 18, 19, 39, 59, 60');
  await expect(page.getByTestId('bv-cases')).toContainText('all nominal');
  await expect(page.getByTestId('bv-classes')).toContainText('18 ≤ age ≤ 60');
  await both(page, '/lab/bva normal', findings);

  await page.getByTestId('bv-mode-robust').click();
  await expect(page.getByTestId('bv-answer')).toHaveText('Robust boundary value analysis of 2 inputs gives 13 test cases (6n + 1 = 6 × 2 + 1), 4 of them invalid.');
  await expect(page.getByTestId('bv-line').nth(1)).toHaveText('marks: valid 0 to 100, nominal ⌊(0 + 100) ÷ 2⌋ = 50; test values −1, 0, 1, 50, 99, 100, 101');

  await page.getByTestId('bv-example-1').click();
  await expect(page.getByTestId('bv-answer')).toHaveText('Robust boundary value analysis of 1 input gives 7 test cases (6n + 1 = 6 × 1 + 1), 2 of them invalid.');
  await page.getByTestId('bv-example-2').click();
  await expect(page.getByTestId('bv-answer')).toHaveText('Worst case boundary value analysis of 2 inputs gives 25 test cases (5^n = 5^2).');
  await page.getByTestId('bv-mode-robustworst').click();
  await expect(page.getByTestId('bv-answer')).toHaveText('Robust worst case boundary value analysis of 2 inputs gives 49 test cases (7^n = 7^2), 24 of them invalid.');
  await expect(page.getByTestId('bv-more')).toHaveText('The first 30 of 49 are shown.');
  await both(page, '/lab/bva robust worst', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bv-vars').fill('x 1 3');
  await expect(page.getByTestId('bv-error')).toContainText('Leave a gap of at least 4 between the lowest and highest x, so the five test values differ.');
  await expect(page.getByTestId('bv-answer')).toContainText('49 test cases');
  await page.getByTestId('bv-vars').fill('x 1 10');
  await expect(page.getByTestId('bv-error')).toHaveCount(0);
  await expect(page.getByTestId('bv-answer')).toHaveText('Robust worst case boundary value analysis of 1 input gives 7 test cases (7^n = 7^1), 2 of them invalid.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bva&seed=7');
  const set = practiceSet(7, 5, ['bva']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Boundary value analysis');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
