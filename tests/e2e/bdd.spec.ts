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

test('Decision diagram lab: majority, variable order, following a path, a constant, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bdd');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 526');
  await page.getByTestId('lab-binary').click();
  await expect(page).toHaveURL(/\/lab\/bdd$/);

  await expect(page.getByTestId('bdd-answer')).toHaveText('Tested in the order A, B, C, the function needs 4 decision nodes.');
  await expect(page.getByTestId('bdd-line').nth(2)).toHaveText('The output is 1 for 4 of the 8 input rows.');
  await expect(page.getByTestId('bdd-walk')).toHaveText('A = 1, B = 0, C = 1: test A, then B, then C; output 1.');
  await page.getByTestId('bdd-var-B').click();
  await expect(page.getByTestId('bdd-walk')).toHaveText('A = 1, B = 1, C = 1: test A, then B; output 1. Only 2 of 3 variables had to be tested.');
  await both(page, '/lab/bdd majority', findings);

  await page.getByTestId('bdd-example-2').click();
  await expect(page.getByTestId('bdd-answer')).toHaveText('Tested in the order A, C, E, B, D, F, the function needs 14 decision nodes.');
  await expect(page.getByTestId('bdd-line').nth(3)).toHaveText('Best order: A, B, C, D, E, F with 6 nodes. Worst: A, C, E, B, D, F with 14 nodes.');
  await both(page, '/lab/bdd bad order', findings);
  await page.getByTestId('bdd-best').click();
  await expect(page.getByTestId('bdd-answer')).toHaveText('Tested in the order A, B, C, D, E, F, the function needs 6 decision nodes.');
  await expect(page.getByTestId('bdd-best')).toHaveCount(0);

  // Mistakes keep the last answer.
  await page.getByTestId('bdd-order').fill('A B C D E');
  await expect(page.getByTestId('bdd-error')).toHaveText('The order leaves out F. Showing the last answer that worked.');
  await expect(page.getByTestId('bdd-answer')).toHaveText('Tested in the order A, B, C, D, E, F, the function needs 6 decision nodes.');
  await page.getByTestId('bdd-text').fill("A + A'");
  await page.getByTestId('bdd-order').fill('');
  await expect(page.getByTestId('bdd-error')).toHaveCount(0);
  await expect(page.getByTestId('bdd-answer')).toHaveText('The output is always 1, so the diagram is just the 1 box.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bdd&seed=7');
  const set = practiceSet(7, 5, ['bdd']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Decision diagram size');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
