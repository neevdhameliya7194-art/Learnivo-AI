import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The operator-precedence lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Operator-precedence lab: shifts, handles, rejection, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('operator-precedence');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 452');
  await page.getByTestId('lab-operator-precedence').click();
  await expect(page).toHaveURL(/\/lab\/opprec$/);

  await expect(page.getByTestId('op-answer')).toHaveText('Accepted in 11 steps: 5 shifts and 5 reductions.');
  await expect(page.getByTestId('op-reductions')).toHaveText('Reductions in order: E → id; E → id; E → id; E → E * E; E → E + E');
  await expect(page.getByTestId('lab-note')).toHaveText('1. $ ⋖ id, so shift id.');
  for (let i = 0; i < 8; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('9. * ⋗ $, so reduce the handle E * E by E → E * E.');
  await expect(page.getByTestId('op-relations')).toContainText('⋖');
  await both(page, '/lab/opprec id + id * id', findings);

  await page.getByTestId('op-example-1').click();
  await expect(page.getByTestId('op-answer')).toHaveText('Accepted in 14 steps: 7 shifts and 6 reductions.');
  await expect(page.getByTestId('op-reductions')).toHaveText('Reductions in order: E → a; E → b; E → E + E; E → ( E ); E → c; E → E * E');
  await expect(page.getByTestId('op-table')).toContainText('reduce E → ( E )');

  await page.getByTestId('op-example-3').click();
  await expect(page.getByTestId('op-answer')).toHaveText('Rejected at step 7: * ⋗ $, but the handle * E matches no production.');
  await both(page, '/lab/opprec rejected', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('op-input').fill('a % b');
  await expect(page.getByTestId('op-error')).toContainText('"%" is not allowed.');
  await expect(page.getByTestId('op-answer')).toContainText('Rejected at step 7');
  await page.getByTestId('op-input').fill('a - b - c');
  await expect(page.getByTestId('op-error')).toHaveCount(0);
  await expect(page.getByTestId('op-reductions')).toHaveText('Reductions in order: E → a; E → b; E → E − E; E → c; E → E − E');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=opprec&seed=7');
  const set = practiceSet(7, 5, ['opprec']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Operator-precedence parsing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
