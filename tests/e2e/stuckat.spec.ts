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

test('Stuck-at fault lab: fault table, test set, hidden faults, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('stuck-at');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 556');
  await page.getByTestId('lab-stuck-at').click();
  await expect(page).toHaveURL(/\/lab\/stuckat$/);

  await expect(page.getByTestId('sa-answer')).toHaveText('4 test patterns (001, 010, 100, 110) find 10 of the 10 stuck-at faults. None is undetectable.');
  await expect(page.getByTestId('lab-note')).toHaveText('A stuck at 0: A B C = 110 puts 1 on A, and the wrong value reaches an output. Patterns that find it: 110.');
  await both(page, '/lab/stuckat and-or', findings);

  await page.getByTestId('sa-example-2').click();
  await expect(page.getByTestId('sa-answer')).toContainText('Undetectable: R/0.');
  await expect(page.getByTestId('sa-line').last()).toContainText('the circuit has a part it does not need.');
  await both(page, '/lab/stuckat hidden fault', findings);
  await page.getByTestId('sa-example-3').click();
  await expect(page.getByTestId('sa-table')).toContainText('S/0');

  // Mistakes keep the last answer.
  const before = await page.getByTestId('sa-answer').textContent();
  await page.getByTestId('sa-gates').fill('Y = MAJ(A, B, C)');
  await expect(page.getByTestId('sa-error')).toHaveText('MAJ is not a gate type. Use AND, OR, NOT, NAND, NOR, XOR, XNOR. Showing the last answer that worked.');
  await expect(page.getByTestId('sa-answer')).toHaveText(before!);
  await page.getByTestId('sa-gates').fill('Y = NOR(A, B)');
  await expect(page.getByTestId('sa-error')).toHaveCount(0);
  await expect(page.getByTestId('sa-answer')).toHaveText('3 test patterns (00, 01, 10) find 6 of the 6 stuck-at faults. None is undetectable.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=stuckat&seed=7');
  const set = practiceSet(7, 5, ['stuckat']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Stuck-at faults');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
