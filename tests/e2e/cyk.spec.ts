import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The CYK lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('CYK lab: accepted and rejected strings, the table, a derivation, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cyk');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 131');
  await page.getByTestId('lab-cyk').click();
  await expect(page).toHaveURL(/\/lab\/cyk$/);

  await expect(page.getByTestId('cyk-answer')).toHaveText('Accepted');
  await expect(page.getByTestId('cyk-verdict')).toHaveText('baaba is in the language: the start symbol S is in the top cell.');
  await expect(page.getByTestId('cyk-derivation')).toContainText('Leftmost derivation: S ⇒ ');
  await expect(page.getByTestId('cyk-derivation')).toContainText(' ⇒ baaba');
  await expect(page.getByTestId('cyk-base')).toHaveText('Length 1: b gives B; a gives A, C; a gives A, C; b gives B; a gives A, C.');
  await expect(page.getByTestId('cyk-table')).toContainText('S,A,C');
  await expect(page.getByTestId('cyk-cell').first()).toHaveText('ba (start 1, length 2): S -> BC (b | a); A -> BA (b | a)');
  await both(page, '/lab/cyk accepted', findings);

  await page.getByTestId('cyk-example-1').click();
  await expect(page.getByTestId('cyk-answer')).toHaveText('Rejected');
  await expect(page.getByTestId('cyk-verdict')).toHaveText('baa is not in the language: the top cell is empty, so it does not hold the start symbol S.');
  await expect(page.getByTestId('cyk-derivation')).toHaveCount(0);
  await both(page, '/lab/cyk rejected', findings);

  await page.getByTestId('cyk-example-2').click();
  await expect(page.getByTestId('cyk-answer')).toHaveText('Accepted');
  await expect(page.getByTestId('cyk-derivation')).toContainText(' ⇒ aaabbb');
  await page.getByTestId('cyk-example-3').click();
  await expect(page.getByTestId('cyk-verdict')).toHaveText('abab is not in the language: the top cell is empty, so it does not hold the start symbol S.');

  // Mistakes keep the last table.
  await page.getByTestId('cyk-example-0').click();
  await page.getByTestId('cyk-input').fill('bac');
  await expect(page.getByTestId('cyk-error')).toContainText('c is not a terminal of this grammar');
  await expect(page.getByTestId('cyk-answer')).toHaveText('Accepted');
  await page.getByTestId('cyk-input').fill('a');
  await expect(page.getByTestId('cyk-error')).toHaveCount(0);
  await expect(page.getByTestId('cyk-verdict')).toHaveText('a is not in the language: the top cell holds A, C but not the start symbol S.');
  await expect(page.getByTestId('cyk-cell')).toHaveCount(0);
  await expect(page.getByTestId('cyk-none')).toHaveCount(0);
  await page.getByTestId('cyk-input').fill('bb');
  await expect(page.getByTestId('cyk-none')).toBeVisible();
  await page.getByTestId('cyk-grammar').fill('S -> ABC\nA -> a');
  await expect(page.getByTestId('cyk-error')).toContainText('S -> ABC is not in Chomsky normal form.');
  await expect(page.getByTestId('cyk-none')).toBeVisible();
  await page.getByTestId('cyk-grammar').fill('S -> AB\nA -> a\nB -> b | BB');
  await page.getByTestId('cyk-input').fill('abbb');
  await expect(page.getByTestId('cyk-answer')).toHaveText('Accepted');
  await expect(page.getByTestId('cyk-derivation')).toContainText(' ⇒ abbb');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cyk&seed=7');
  const set = practiceSet(7, 5, ['cyk']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('CYK table cell');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
