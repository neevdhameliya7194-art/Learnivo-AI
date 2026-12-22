import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The nested quantifiers lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Nested quantifiers lab: truth table, witnesses, order, negation, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('quantifiers');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 535');
  await page.getByTestId('lab-nested').click();
  await expect(page).toHaveURL(/\/lab\/quantifier$/);

  await expect(page.getByTestId('qf-answer')).toHaveText('∀x ∃y (x < y) is false on {1, 2, 3, 4}: x = 4 fails its inner test.');
  await expect(page.getByTestId('qf-negation')).toHaveText('Negation: ¬∀x ∃y (x < y) ≡ ∃x ∀y (x ≥ y), which is true.');
  await expect(page.getByTestId('lab-note')).toHaveText('x = 1: ∃y (1 < y) is true: y = 2 is a witness.');
  await expect(page.getByTestId('qf-row-3')).toHaveText('✗ x = 4: ∃y (4 < y) is false: no y works.');
  await both(page, '/lab/quantifier less than', findings);

  await page.getByTestId('qf-example-1').click();
  await expect(page.getByTestId('qf-answer')).toHaveText('∃y ∀x (x divides y) is true on {1, 2, 3, 6}: y = 6 passes its inner test.');
  await expect(page.getByTestId('lab-note')).toHaveText('y = 1: ∀x (x divides 1) is false: x = 2 is a counterexample.');
  await page.getByTestId('qf-order-AxEy').click();
  await expect(page.getByTestId('qf-answer')).toHaveText('∀x ∃y (x divides y) is true on {1, 2, 3, 6}: every x passes its inner test.');

  await page.getByTestId('qf-example-2').click();
  await expect(page.getByTestId('qf-answer')).toHaveText('∀x ∃y (x + y = 0) is true on {−2, −1, 0, 1, 2}: every x passes its inner test.');
  await expect(page.getByTestId('lab-note')).toHaveText('x = −2: ∃y ((−2) + y = 0) is true: y = 2 is a witness.');
  await page.getByTestId('qf-order-ExAy').click();
  await expect(page.getByTestId('qf-answer')).toHaveText('∃x ∀y (x + y = 0) is false on {−2, −1, 0, 1, 2}: no x passes its inner test.');
  await both(page, '/lab/quantifier inverses', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('qf-domain').fill('1 2 1');
  await expect(page.getByTestId('qf-error')).toContainText('1 appears twice.');
  await expect(page.getByTestId('qf-answer')).toContainText('∃x ∀y (x + y = 0) is false');
  await page.getByTestId('qf-domain').fill('0');
  await expect(page.getByTestId('qf-error')).toHaveCount(0);
  await expect(page.getByTestId('qf-answer')).toHaveText('∃x ∀y (x + y = 0) is true on {0}: x = 0 passes its inner test.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=quant&seed=7');
  const set = practiceSet(7, 5, ['quant']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Nested quantifiers');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
