import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The right-linear grammar lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Right-linear grammar lab: NFA from productions, string test with derivation, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('right-linear nfa');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 792');
  await page.getByTestId('lab-right-linear').click();
  await expect(page).toHaveURL(/\/lab\/reggram$/);

  await expect(page.getByTestId('rg-answer')).toHaveText('The grammar becomes an NFA with 2 states and 4 moves, and it is already deterministic. The string “abab” is accepted: S ⇒ aA ⇒ abA ⇒ abaS ⇒ ababS ⇒ abab.');
  await expect(page.getByTestId('rg-step-0')).toHaveText('Start in {S}');
  await expect(page.getByTestId('rg-step-1')).toHaveText('Read a: {S} → {A}');
  await expect(page.getByTestId('rg-step-4')).toHaveText('Read b: {S} → {S}');
  await expect(page.getByTestId('rg-step-5')).toHaveText('{S} holds the accepting state S, so the string is accepted');
  await expect(page.getByTestId('rg-rules')).toContainText('move S → A on a');
  await expect(page.getByTestId('rg-rules')).toContainText('S is accepting');
  await expect(page.getByTestId('rg-counts')).toContainText('32');
  await both(page, '/lab/reggram even a', findings);

  await page.getByTestId('rg-example-1').click();
  await expect(page.getByTestId('rg-answer')).toHaveText('The grammar becomes an NFA with 3 states and 5 moves. The string “0110” is accepted: S ⇒ 0S ⇒ 01S ⇒ 011A ⇒ 0110B ⇒ 0110.');
  await expect(page.getByTestId('rg-step-3')).toHaveText('Read 1: {S, A} → {S, A, B}');
  await both(page, '/lab/reggram second from end', findings);

  await page.getByTestId('rg-example-2').click();
  await expect(page.getByTestId('rg-answer')).toHaveText('The grammar becomes an NFA with 4 states and 6 moves. The string “aaa” is accepted: S ⇒ A ⇒ aA ⇒ aaA ⇒ aaa.');
  await expect(page.getByTestId('rg-step-0')).toHaveText('Start in {S, A, B} (the start symbol and what its ε-moves reach)');
  await expect(page.getByTestId('rg-rules')).toContainText('ε-move S → A');
  await expect(page.getByTestId('rg-rules')).toContainText('move A → qf on a');
  await both(page, '/lab/reggram unit productions', findings);

  await page.getByTestId('rg-example-3').click();
  await expect(page.getByTestId('rg-answer')).toHaveText('The grammar becomes an NFA with 2 states and 3 moves, and it is already deterministic. The string “aba” is rejected: no move is possible on a after reading “ab”.');
  await expect(page.getByTestId('rg-step-4')).toHaveText('No state is left, so the string is rejected');
  await both(page, '/lab/reggram rejected', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rg-example-0').click();
  await page.getByTestId('rg-grammar').fill('S -> abA');
  await expect(page.getByTestId('rg-error')).toHaveText('“abA” is not right-linear. Use at most one small letter or digit, then at most one capital letter, such as aB, a, B or ε. Showing the last answer that worked.');
  await expect(page.getByTestId('rg-answer')).toContainText('The string “abab” is accepted');
  await page.getByTestId('rg-grammar').fill('S -> aA | b');
  await expect(page.getByTestId('rg-error')).toHaveText('A is used on the right but has no productions of its own. Showing the last answer that worked.');
  await expect(page.getByTestId('rg-answer')).toContainText('NFA with 2 states and 4 moves');
  await page.getByTestId('rg-example-0').click();
  await expect(page.getByTestId('rg-error')).toHaveCount(0);
  await page.getByTestId('rg-text').fill('aB');
  await expect(page.getByTestId('rg-error')).toHaveText('Type the string to test with small letters and digits only (up to 12), or leave it empty for the empty string. Showing the last answer that worked.');
  await page.getByTestId('rg-text').fill('');
  await expect(page.getByTestId('rg-answer')).toHaveText('The grammar becomes an NFA with 2 states and 4 moves, and it is already deterministic. The empty string ε is accepted: S ⇒ ε.');
  await page.getByTestId('rg-text').fill('ab');
  await expect(page.getByTestId('rg-answer')).toHaveText('The grammar becomes an NFA with 2 states and 4 moves, and it is already deterministic. The string “ab” is rejected: at the end the NFA is in {A}, and that is not accepting.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=reggram&seed=7');
  const set = practiceSet(7, 5, ['reggram']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Right-linear grammar to NFA');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
