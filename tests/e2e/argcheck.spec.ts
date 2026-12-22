import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The argument validity lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Validity of arguments lab: rules, a fallacy, inconsistent premises, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('modus');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 533');
  await page.getByTestId('lab-validity').click();
  await expect(page).toHaveURL(/\/lab\/argcheck$/);

  await expect(page.getByTestId('ag-answer')).toHaveText('Valid: the conclusion holds in the only critical row (modus ponens).');
  await both(page, '/lab/argcheck modus ponens', findings);

  await page.getByTestId('ag-example-1').click();
  await expect(page.getByTestId('ag-answer')).toHaveText('Not valid: p = F, q = T makes every premise true and the conclusion false (affirming the consequent).');
  await expect(page.getByTestId('ag-line').nth(2)).toHaveText('Row 3 (p = F, q = T) makes every premise true and the conclusion false: a counterexample');
  await both(page, '/lab/argcheck fallacy', findings);
  await page.getByTestId('ag-example-2').click();
  await expect(page.getByTestId('ag-answer')).toHaveText('Valid: the conclusion holds in all 5 critical rows (constructive dilemma).');
  await expect(page.getByTestId('ag-line').nth(1)).toHaveText('Truth table over p, q, r, s: 16 rows. Rows with all 3 premises true (critical rows): 1, 3, 4, 9, 13');
  await page.getByTestId('ag-example-3').click();
  await expect(page.getByTestId('ag-answer')).toHaveText('Valid: the conclusion holds in the only critical row.');
  await expect(page.getByTestId('ag-columns')).toContainText('r → ¬m');
  await page.getByTestId('ag-example-4').click();
  await expect(page.getByTestId('ag-answer')).toHaveText('Valid, but only because the premises can never all be true.');

  // Mistakes keep the last answer.
  await page.getByTestId('ag-example-3').click();
  await page.getByTestId('ag-premises').fill('r -> ~m\nm | $');
  await expect(page.getByTestId('ag-error')).toHaveText('Premise 2: "$" is not a symbol this lab knows. Use ~ for not, & for and, | for or, -> for implies and <-> for if and only if. Showing the last answer that worked.');
  await expect(page.getByTestId('ag-answer')).toHaveText('Valid: the conclusion holds in the only critical row.');
  await page.getByTestId('ag-premises').fill('r -> ~m\nm | c');
  await expect(page.getByTestId('ag-error')).toHaveCount(0);
  await expect(page.getByTestId('ag-answer')).toHaveText('Not valid: c = T, m = F, r = T makes every premise true and the conclusion false.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=argcheck&seed=7');
  const set = practiceSet(7, 5, ['argcheck']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Validity of arguments');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
