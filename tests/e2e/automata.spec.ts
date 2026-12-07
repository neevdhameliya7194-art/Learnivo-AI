import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The automata lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('automata lab: trace a string, NFA to DFA, and DFA minimisation', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-finite').click();
  await expect(page).toHaveURL(/\/lab\/automata$/);

  // NFA for strings that end with ab.
  await expect(page.getByTestId('au-kind')).toHaveText('This is an NFA');
  await expect(page.getByTestId('au-why')).toContainText('Alphabet {a, b}; start q0; accepting q2.');
  await expect(page.getByTestId('au-table')).toContainText('{q0, q1}');
  await expect(page.getByTestId('au-verdict')).toHaveText('Accepted: the machine can end in q2, which is accepting.');
  await expect(page.getByTestId('au-trace')).toContainText('{q0, q2}');
  await expect(page.getByTestId('au-legend')).toHaveText('A = {q0},  B = {q0, q1},  C = {q0, q2}');
  await expect(page.getByTestId('au-dfa-step').nth(1)).toHaveText('2. δ(A, a) = {q0, q1} = B (new state).');
  await expect(page.getByTestId('au-dfa-step').last()).toContainText('Accepting: C, the states that contain the accepting state q2.');
  await expect(page.getByTestId('au-min-summary')).toContainText('The equivalent DFA is already minimal');
  await both(page, '/lab/automata NFA', findings);

  await page.getByTestId('au-input').fill('aba');
  await expect(page.getByTestId('au-verdict')).toHaveText('Rejected: none of the states it can end in (q0, q1) is accepting.');
  await page.getByTestId('au-input').fill('abc');
  await expect(page.getByText('"c" is not in the alphabet {a, b}.')).toBeVisible();

  // The textbook DFA: six states become three.
  await page.getByTestId('au-example-1').click();
  await expect(page.getByTestId('au-kind')).toHaveText('This is a DFA');
  await expect(page.getByTestId('au-verdict')).toHaveText('Accepted: the machine ends in C, an accepting state.');
  await expect(page.getByTestId('au-legend')).toHaveCount(0);
  await expect(page.getByTestId('au-min-summary')).toContainText('States that behave the same are merged: A = B; C = D = E.');
  await expect(page.getByTestId('au-round')).toHaveText([
    'Round 0 (accepting and non-accepting apart): {A, B, F}  {C, D, E}',
    'Round 1 (split states whose moves lead to different groups): {A, B}  {C, D, E}  {F}',
    'Round 2: no group splits, so these are the states of the minimal DFA.',
  ]);
  await expect(page.getByTestId('au-min-table')).toContainText('{C,D,E}');
  await both(page, '/lab/automata DFA', findings);

  // ε-NFA: closure, a dead state, and the empty string.
  await page.getByTestId('au-example-2').click();
  await expect(page.getByTestId('au-kind')).toHaveText('This is an ε-NFA');
  await expect(page.getByTestId('au-dfa-step').first()).toHaveText('1. Start state: A = ε-closure(q0) = {q0, q1}.');
  await expect(page.getByTestId('au-legend')).toHaveText('A = {q0, q1},  B = {q1},  C = ∅');
  await page.getByTestId('au-input').fill('');
  await expect(page.getByTestId('au-verdict')).toHaveText('Accepted: the machine can end in q1, which is accepting.');
  await page.getByTestId('au-input').fill('bab');
  await expect(page.getByTestId('au-verdict')).toHaveText('Rejected: there is no move on a from here, so the machine is stuck with 1 symbol unread.');

  // A typed partial DFA, a missing accept line, and a mistake that keeps the last machine.
  await page.getByTestId('au-machine').fill('accept: r\np a -> q\nq a -> r\nx a -> p');
  await expect(page.getByTestId('au-note')).toHaveText('No start line, so the state of the first transition, p, is taken as the start state.');
  await expect(page.getByTestId('au-missing')).toContainText('there is no move for (r, a)');
  await expect(page.getByTestId('au-min-summary')).toContainText('Removed because they cannot be reached from the start: x.');
  await expect(page.getByTestId('au-min-summary')).toContainText('A trap state "dead" was added');
  await page.getByTestId('au-machine').fill('p a -> q');
  await expect(page.getByText('Add a line with the accepting states, for example "accept: q2".')).toBeVisible();
  await expect(page.getByTestId('au-kind')).toHaveText('This is a DFA');
  expect(findings).toEqual([]);
});
