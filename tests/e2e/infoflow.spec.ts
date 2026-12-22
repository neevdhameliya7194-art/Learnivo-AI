import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The information flow lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Information flow lab: fan-in, fan-out, Henry–Kafura, recursion, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('kafura');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 549');
  await page.getByTestId('lab-information').click();
  await expect(page).toHaveURL(/\/lab\/infoflow$/);

  await expect(page.getByTestId('if-answer')).toHaveText('Most complex module: process, with fan-in 1 and fan-out 2: Henry–Kafura 60 × (1 × 2)² = 240.');
  await expect(page.getByTestId('if-shape')).toHaveText('The chart is 4 levels deep and 3 modules wide at its widest.');
  await expect(page.getByTestId('if-total')).toHaveText('Total Henry–Kafura complexity of the program: 350.');
  await both(page, '/lab/infoflow chart', findings);

  await page.getByTestId('if-example-1').click();
  await expect(page.getByTestId('if-answer')).toHaveText('Most complex module: b, with fan-in 2 and fan-out 3: information flow (2 × 3)² = 36.');
  await expect(page.getByTestId('if-shape')).toHaveText('The chart is 3 levels deep and 3 modules wide at its widest.');
  await expect(page.getByTestId('if-total')).toHaveCount(0);
  await page.getByTestId('if-example-2').click();
  await expect(page.getByTestId('if-answer')).toHaveText('Most complex module: expr, with fan-in 2 and fan-out 1: Henry–Kafura 45 × (2 × 1)² = 180.');
  await expect(page.getByTestId('if-shape')).toHaveText('The calls form a cycle (recursion), so the chart has no well-defined depth or width.');
  await expect(page.getByTestId('if-total')).toHaveText('Total Henry–Kafura complexity of the program: 245.');
  await both(page, '/lab/infoflow recursion', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('if-loc').fill('main 15, parse 30, expr 45');
  await expect(page.getByTestId('if-error')).toContainText('Give the lines of code for term too, or leave the box empty.');
  await expect(page.getByTestId('if-answer')).toContainText('Henry–Kafura 45 × (2 × 1)² = 180.');
  await page.getByTestId('if-loc').fill('');
  await expect(page.getByTestId('if-error')).toHaveCount(0);
  await expect(page.getByTestId('if-answer')).toHaveText('Most complex module: expr, with fan-in 2 and fan-out 1: information flow (2 × 1)² = 4.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=infoflow&seed=7');
  const set = practiceSet(7, 5, ['infoflow']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Information flow metrics');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
