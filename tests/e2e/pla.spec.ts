import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The programmable logic lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Programmable logic lab: shared PLA terms, PAL and PROM sizes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('programmable');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 515');
  await page.getByTestId('lab-programmable').click();
  await expect(page).toHaveURL(/\/lab\/pla$/);

  await expect(page.getByTestId('pla-answer')).toHaveText('The PLA needs 3 product terms (3 × 3 × 2), 1 shared by more than one output; a PAL needs 4, and a PROM stores 8 × 2 = 16 bits.');
  await expect(page.getByTestId('pla-out-0')).toHaveText("F1 = AB + AC'");
  await expect(page.getByTestId('pla-out-1')).toHaveText('F2 = AB + BC');
  await expect(page.getByTestId('pla-links')).toHaveText('6 connections in the AND array and 4 in the OR array.');
  await expect(page.getByTestId('pla-table')).toContainText("AC'");
  await both(page, '/lab/pla shared AB', findings);

  await page.getByTestId('pla-example-1').click();
  await expect(page.getByTestId('pla-out-0')).toHaveText("F1 = AC + ABC'");
  await expect(page.getByTestId('pla-compare')).toContainText('AC + AB');
  await expect(page.getByTestId('pla-answer')).toContainText('The PLA needs 2 product terms (3 × 2 × 2), 1 shared');

  await page.getByTestId('pla-example-2').click();
  await expect(page.getByTestId('pla-answer')).toHaveText('The PLA needs 3 product terms (4 × 3 × 3), 3 shared by more than one output; a PAL needs 5, and a PROM stores 16 × 3 = 48 bits.');
  await expect(page.getByTestId('pla-out-0')).toHaveText("X = B'D + B'D'");
  await both(page, '/lab/pla three outputs', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pla-fns').fill('F1: 1; F2: 19');
  await expect(page.getByTestId('pla-error')).toContainText('In F2, minterm 19 is too big: with 4 variables they go from 0 to 15.');
  await page.getByTestId('pla-vars').fill('3');
  await expect(page.getByTestId('pla-error')).toContainText('In F2, minterm 19 is too big: with 3 variables they go from 0 to 7.');
  await expect(page.getByTestId('pla-answer')).toContainText('(4 × 3 × 3)');
  await page.getByTestId('pla-fns').fill('F1: 1 3 5 7; F2: 1 3');
  await expect(page.getByTestId('pla-error')).toHaveCount(0);
  await expect(page.getByTestId('pla-answer')).toHaveText('The PLA needs 2 product terms (3 × 2 × 2), 0 shared by more than one output; a PAL needs 2, and a PROM stores 8 × 2 = 16 bits.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pla&seed=7');
  const set = practiceSet(7, 5, ['pla']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('PLA product terms');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
