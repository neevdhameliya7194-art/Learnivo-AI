import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The function point lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('function point lab: weighted counts, the adjustment factor, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('unadjusted');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 352');
  await page.getByTestId('lab-function').click();
  await expect(page).toHaveURL(/\/lab\/fpoints$/);

  await expect(page.getByTestId('fp-answer')).toHaveText("FP = 685.98 (UFP 618, VAF 1.11)");
  await expect(page.getByTestId('fp-ufp-line')).toHaveText("Unadjusted function points: UFP = 128 + 300 + 96 + 80 + 14 = 618");
  await expect(page.getByTestId('fp-vaf-line')).toHaveText("Value adjustment factor: VAF = 0.65 + 0.01 × ΣFi = 0.65 + 0.01 × 46 = 1.11");
  await expect(page.getByTestId('fp-fp-line')).toHaveText("Function points: FP = UFP × VAF = 618 × 1.11 = 685.98");
  await expect(page.getByTestId('fp-range-line')).toHaveText("The ratings can only move the count between 0.65 × UFP = 401.7 (all 0) and 1.35 × UFP = 834.3 (all 5).");
  await expect(page.getByTestId('fp-row-ei')).toHaveText("External inputs: 32 × 4 = 128");
  await expect(page.getByTestId('fp-table')).toContainText("618");
  await expect(page.getByTestId('fp-factor-list')).toContainText("Data communications");
  await both(page, '/lab/fpoints all average', findings);

  await page.getByTestId('fp-example-1').click();
  await expect(page.getByTestId('fp-answer')).toHaveText("FP = 113.42 (UFP 106, VAF 1.07)");
  await expect(page.getByTestId('fp-row-ei')).toHaveText("External inputs: 3 × 3 + 4 × 4 + 2 × 6 = 37");
  await expect(page.getByTestId('fp-row-ilf')).toHaveText("Internal logical files: 1 × 7 + 1 × 10 + 1 × 15 = 32");
  await expect(page.getByTestId('fp-row-eif')).toHaveText("External interface files: 0");
  await expect(page.getByTestId('fp-vaf-line')).toHaveText("Value adjustment factor: VAF = 0.65 + 0.01 × ΣFi = 0.65 + 0.01 × 42 = 1.07");
  await both(page, '/lab/fpoints mixed', findings);
  await page.getByTestId('fp-example-2').click();
  await expect(page.getByTestId('fp-answer')).toHaveText("FP = 53.72 (UFP 68, VAF 0.79)");
  await page.getByTestId('fp-example-3').click();
  await expect(page.getByTestId('fp-answer')).toHaveText("FP = 405 (UFP 300, VAF 1.35)");

  // Mistakes keep the last answer.
  await page.getByTestId('fp-eo').fill("3 4");
  await expect(page.getByTestId('fp-error')).toContainText("External outputs: type one count (all average) or three (simple, average, complex), not 2.");
  await expect(page.getByTestId('fp-answer')).toHaveText("FP = 405 (UFP 300, VAF 1.35)");
  await page.getByTestId('fp-eo').fill("10");
  await page.getByTestId('fp-factors').fill("80");
  await expect(page.getByTestId('fp-error')).toContainText("Fourteen ratings of at most 5 cannot add up to more than 70.");
  await page.getByTestId('fp-factors').fill("5 5 5");
  await expect(page.getByTestId('fp-error')).toContainText("There are 14 characteristics to rate, but 3 ratings were typed.");
  await page.getByTestId('fp-factors').fill("35");
  await expect(page.getByTestId('fp-error')).toHaveCount(0);
  await expect(page.getByTestId('fp-answer')).toHaveText("FP = 300 (UFP 300, VAF 1)");

  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('Software engineering');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 22 of 352');
  await page.getByTestId('lab-function').click();

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fp&seed=7');
  const set = practiceSet(7, 5, ['fp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Function points');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
