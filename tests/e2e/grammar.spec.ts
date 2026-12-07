import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The grammar lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('grammar lab: FIRST and FOLLOW, LL(1) table, parse trace, left recursion and left factoring', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-grammars').click();
  await expect(page).toHaveURL(/\/lab\/grammar$/);

  // The textbook LL(1) expression grammar.
  await expect(page.getByTestId('gr-ll1')).toHaveText('This grammar is LL(1)');
  await expect(page.getByTestId('gr-symbols')).toHaveText("Read as: nonterminals E E' T T' F; terminals + * ( ) id.");
  await expect(page.getByTestId('gr-first').first()).toHaveText('FIRST(E) = { (, id }');
  await expect(page.getByTestId('gr-first').nth(1)).toHaveText("FIRST(E') = { +, ε }");
  await expect(page.getByTestId('gr-follow').nth(4)).toHaveText('FOLLOW(F) = { +, *, ), $ }');
  await expect(page.getByTestId('gr-table')).toContainText("M[E', )] = E' → ε");
  await expect(page.getByTestId('gr-table')).toContainText("M[T', *] = T' → * F T'");
  await expect(page.getByTestId('gr-cell')).toHaveCount(13);
  await expect(page.getByTestId('gr-verdict')).toHaveText('Accepted: the stack and the input are both empty.');
  await expect(page.getByTestId('gr-trace')).toContainText('Match id');
  await both(page, '/lab/grammar LL(1)', findings);

  // A string that is not in the language, and a symbol that is not a terminal.
  await page.getByTestId('gr-input').fill('id + * id');
  await expect(page.getByTestId('gr-verdict')).toHaveText('Rejected: the table has no entry for T when the next symbol is *.');
  await page.getByTestId('gr-input').fill('id + x');
  await expect(page.getByText('"x" is not a terminal of this grammar. Its terminals are: + * ( ) id.')).toBeVisible();

  // Left recursion: reported, then removed to give the LL(1) grammar.
  await page.getByTestId('gr-example-1').click();
  await expect(page.getByTestId('gr-ll1')).toHaveText('Not LL(1)');
  await expect(page.getByTestId('gr-left-recursive')).toContainText('Left-recursive: E, T.');
  await expect(page.getByTestId('gr-conflict')).toHaveCount(4);
  await expect(page.getByTestId('gr-conflict').first()).toContainText('FIRST/FIRST conflict in M[E, (]. On (, both E → E + T and E → T can start');
  await expect(page.getByTestId('gr-no-parse')).toBeVisible();
  await both(page, '/lab/grammar left-recursive', findings);
  await page.getByTestId('gr-remove-lr').click();
  await expect(page.getByTestId('gr-grammar')).toHaveValue("E -> T E'\nE' -> + T E' | ε\nT -> F T'\nT' -> * F T' | ε\nF -> ( E ) | id");
  await expect(page.getByTestId('gr-ll1')).toHaveText('This grammar is LL(1)');
  await expect(page.getByTestId('gr-note')).toContainText('Left recursion removed');

  // Dangling else: left factoring helps but the ambiguity stays.
  await page.getByTestId('gr-example-2').click();
  await expect(page.getByTestId('gr-factoring')).toContainText('Needs left factoring: S has alternatives that start with the same symbol.');
  await page.getByTestId('gr-factor').click();
  await expect(page.getByTestId('gr-grammar')).toHaveValue("S -> i E t S S' | a\nS' -> ε | e S\nE -> b");
  await expect(page.getByTestId('gr-ll1')).toHaveText('Not LL(1)');
  await expect(page.getByTestId('gr-conflict')).toHaveText(/FIRST\/FOLLOW conflict in M\[S', e\]/);

  // Typed without spaces; a mistake keeps the last valid grammar.
  await page.getByTestId('gr-example-3').click();
  await expect(page.getByTestId('gr-symbols')).toHaveText('Read as: nonterminals S; terminals a b.');
  await expect(page.getByTestId('gr-verdict')).toHaveText('Accepted: the stack and the input are both empty.');
  await page.getByTestId('gr-input').fill('aab');
  await expect(page.getByTestId('gr-verdict')).toHaveText('Rejected: expected b but the next input symbol is the end of the input.');
  await page.getByTestId('gr-grammar').fill('S -> aSb | A');
  await expect(page.getByText('Line 1: A looks like a nonterminal but has no production.', { exact: false })).toBeVisible();
  await expect(page.getByTestId('gr-first')).toHaveText('FIRST(S) = { a, ε }');
  expect(findings).toEqual([]);
});
