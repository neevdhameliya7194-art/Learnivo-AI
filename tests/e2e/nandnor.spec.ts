import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The universal gates lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('NAND-only and NOR-only lab: NAND–NAND, NOR–NOR, inverters, truth table, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('universal gates');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 574');
  await page.getByTestId('lab-nand-only').click();
  await expect(page).toHaveURL(/\/lab\/nandnor$/);

  await expect(page.getByTestId('nn-answer')).toHaveText("F = AB' + CD + E as NAND–NAND: 2 first-level NAND gates and 1 output NAND. 3 NAND gates, 7 gate inputs; it matches the expression on all 32 rows.");
  await expect(page.getByTestId('nn-demorgan')).toHaveText("F = ((AB')' · (CD)' · E')'");
  await page.getByTestId('nn-comp-no').click();
  await expect(page.getByTestId('nn-answer')).toHaveText("F = AB' + CD + E as NAND–NAND: 2 first-level NAND gates and 1 output NAND, plus 2 NAND gates as inverters for B', E'. 5 NAND gates, 9 gate inputs; it matches the expression on all 32 rows.");
  await expect(page.getByTestId('nn-counts')).toHaveText('5 NAND gates in 3 levels, 9 gate inputs.');
  await both(page, '/lab/nandnor nand', findings);

  await page.getByTestId('nn-example-3').click();
  await expect(page.getByTestId('nn-answer')).toHaveText("F = (A + B)(C + D')E as NOR–NOR: 2 first-level NOR gates and 1 output NOR, plus 2 NOR gates as inverters for D', E'. 5 NOR gates, 9 gate inputs; it matches the expression on all 32 rows.");
  await expect(page.getByTestId('nn-demorgan')).toHaveText("F = ((A + B)' + (C + D')' + E')'");
  await both(page, '/lab/nandnor nor', findings);

  await page.getByTestId('nn-example-1').click();
  await expect(page.getByTestId('nn-answer')).toContainText('5 NAND gates, 8 gate inputs; it matches the expression on all 4 rows.');
  await expect(page.getByTestId('nn-table')).toContainText('circuit');

  // Mistakes keep the last answer.
  await page.getByTestId('nn-expr').fill("AA' + B");
  await expect(page.getByTestId('nn-error')).toContainText("A term contains both A and A', so it is always 0.");
  await expect(page.getByTestId('nn-answer')).toContainText('5 NAND gates, 8 gate inputs');
  await page.getByTestId('nn-expr').fill('AB + C');
  await expect(page.getByTestId('nn-error')).toHaveCount(0);
  await expect(page.getByTestId('nn-answer')).toContainText('plus 1 NAND gate as inverter for C\'. 3 NAND gates');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=nandnor&seed=7');
  const set = practiceSet(7, 5, ['nandnor']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('NAND-only and NOR-only circuits');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
