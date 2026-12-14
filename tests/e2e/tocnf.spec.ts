import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Chomsky normal form lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Chomsky normal form lab: every stage, the final grammar, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('nullable');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 265');
  await page.getByTestId('lab-chomsky').click();
  await expect(page).toHaveURL(/\/lab\/tocnf$/);

  // Sipser's example: 19 rules over 6 variables.
  await expect(page.getByTestId('tc-answer')).toHaveText('Chomsky normal form: 19 rules over 6 variables, 3 of them new (S0, Ta, X1).');
  await expect(page.getByTestId('tc-final')).toHaveText(['S0 → A X1 | S A | A S | Ta B | a', 'S → A X1 | S A | A S | Ta B | a', 'A → b | A X1 | S A | A S | Ta B | a', 'B → b', 'Ta → a', 'X1 → S A']);
  await expect(page.getByTestId('tc-nullable')).toHaveText('Nullable variables: A, B.');
  await expect(page.getByTestId('tc-units')).toHaveText('Unit pairs: S0 ⇒ S, A ⇒ B, A ⇒ S.');
  await expect(page.getByTestId('tc-removed')).toHaveText('Useless variables removed: none.');
  await expect(page.getByTestId('lab-note')).toHaveText('The grammar as given. Start symbol S. 6 rules over 3 variables.');
  await expect(page.getByTestId('tc-stage-line')).toHaveText(['S → ASA | aB', 'A → B | S', 'B → b | ε']);
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('New start symbol. S appears on the right of a rule, so a new start symbol S0 → S is added.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('Remove ε-rules. Nullable variables (they can derive ε): A, B.');
  await expect(page.getByTestId('tc-stage-line')).toHaveText(['S0 → S', 'S → A S A | S A | A S | S | a B | a', 'A → B | S', 'B → b']);
  await both(page, '/lab/tocnf textbook', findings);

  // aⁿbⁿ keeps the empty string on the new start symbol.
  await page.getByTestId('tc-example-1').click();
  await expect(page.getByTestId('tc-answer')).toHaveText('Chomsky normal form: 8 rules over 5 variables, 4 of them new (S0, Ta, Tb, X1); S0 → ε keeps the empty string.');
  await expect(page.getByTestId('lab-note')).toContainText('The grammar as given.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('tc-stage-line')).toHaveText(['S0 → ε | Ta X1 | Ta Tb', 'S → Ta X1 | Ta Tb', 'Ta → a', 'Tb → b', 'X1 → S Tb']);

  // Useless symbols.
  await page.getByTestId('tc-example-2').click();
  await expect(page.getByTestId('tc-answer')).toHaveText('Chomsky normal form: 1 rule over 1 variable, none of them new.');
  await expect(page.getByTestId('tc-removed')).toHaveText('Useless variables removed: B, C, A.');
  await both(page, '/lab/tocnf useless', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('tc-grammar').fill('S -> aB');
  await expect(page.getByTestId('tc-error')).toHaveText('B is used on the right of a rule but has no rule of its own. Showing the last answer that worked.');
  await expect(page.getByTestId('tc-answer')).toHaveText('Chomsky normal form: 1 rule over 1 variable, none of them new.');
  await page.getByTestId('tc-grammar').fill('S -> a+b');
  await expect(page.getByTestId('tc-error')).toContainText('+ in S -> a+b is not a grammar symbol.');
  await page.getByTestId('tc-grammar').fill('S -> aS | SA\nA -> a');
  await expect(page.getByTestId('tc-error')).toHaveCount(0);
  await expect(page.getByTestId('tc-answer')).toHaveText('The grammar generates no strings, so its Chomsky normal form has no rules.');
  await page.getByTestId('tc-grammar').fill('S -> ABCDE | BCDE\nA -> a\nB -> b\nC -> c\nD -> d\nE -> e');
  await expect(page.getByTestId('tc-final')).toHaveText(['S → A X1 | B X2', 'A → a', 'B → b', 'C → c', 'D → d', 'E → e', 'X1 → B X2', 'X2 → C X3', 'X3 → D E']);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=tocnf&seed=7');
  const set = practiceSet(7, 5, ['tocnf']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Chomsky normal form');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
