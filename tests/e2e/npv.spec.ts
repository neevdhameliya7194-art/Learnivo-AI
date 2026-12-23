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

test('Project selection lab: NPV, IRR, payback, two projects, several IRRs, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('npv');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 567');
  await page.getByTestId('lab-project').click();
  await expect(page).toHaveURL(/\/lab\/npv$/);

  await expect(page.getByTestId('npv-answer')).toHaveText('Choose B: at 10% its NPV is 13,724 against 621 for A.');
  await expect(page.getByTestId('npv-line-A').nth(1)).toHaveText('Payback: 4.5 years; discounted payback: 4.99 years.');
  await expect(page.getByTestId('npv-line-B').nth(3)).toHaveText('IRR = 15.24%: the rate at which the NPV is 0.');
  await expect(page.getByTestId('npv-table-A')).toContainText('0.8264');
  await both(page, '/lab/npv two projects', findings);

  await page.getByTestId('npv-example-1').click();
  await expect(page.getByTestId('npv-answer')).toHaveText('Choose B: at 10% its NPV is 909 against 182 for A. A has the higher IRR, but NPV measures the value added, so it decides.');
  await page.getByTestId('npv-example-2').click();
  await expect(page.getByTestId('npv-answer')).toHaveText('Project A loses value at 12%: its NPV is −2,869.');
  await expect(page.getByTestId('npv-table-B')).toHaveCount(0);
  await both(page, '/lab/npv one project', findings);
  await page.getByTestId('npv-example-3').click();
  await expect(page.getByTestId('npv-line-A').nth(3)).toHaveText('The cash flow changes sign more than once, so there may be several IRRs or none. Use the NPV.');

  // Mistakes keep the last answer.
  await page.getByTestId('npv-a').fill('1000 2000');
  await expect(page.getByTestId('npv-error')).toHaveText('Project A must start with money going out: make year 0 negative, such as −100000. Showing the last answer that worked.');
  await expect(page.getByTestId('npv-answer')).toHaveText('Project A is worth doing at 20%: its NPV is 14.');
  await page.getByTestId('npv-a').fill('-100 112');
  await page.getByTestId('npv-rate').fill('5');
  await expect(page.getByTestId('npv-error')).toHaveCount(0);
  await expect(page.getByTestId('npv-line-A').nth(3)).toHaveText('IRR = 12%: the rate at which the NPV is 0.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=npv&seed=7');
  const set = practiceSet(7, 5, ['npv']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Project cash flow: NPV');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
