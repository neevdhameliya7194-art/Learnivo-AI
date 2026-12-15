import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The state elimination lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('DFA to regular expression lab: stages, removal order, test strings, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('state elimination');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 285');
  await page.getByTestId('lab-dfa').click();
  await expect(page).toHaveURL(/\/lab\/stateelim$/);

  await expect(page.getByTestId('se-answer')).toHaveText('Regular expression: (1 + 01*0)*');
  await expect(page.getByTestId('se-order-used')).toHaveText('States removed in the order B, A (fewest paths through each state first).');
  await expect(page.getByTestId('lab-note')).toHaveText('New start S —ε→ A; every accepting state —ε→ new final F.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('A → B → A: 1 + 01*0');
  await expect(page.getByTestId('se-edges')).toContainText('1 + 01*0');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('S → A → F: (1 + 01*0)*');
  await expect(page.getByTestId('se-check')).toContainText('rejects');
  await expect(page.getByTestId('se-agree')).toHaveText('The expression and the automaton agree on every test string.');
  await both(page, '/lab/stateelim even zeros', findings);

  await page.getByTestId('se-example-3').click();
  await expect(page.getByTestId('se-answer')).toHaveText('Regular expression: 1* + 1*0(1 + 01*0)*01*');
  await expect(page.getByTestId('se-order-used')).toHaveText('States removed in the order A, B (as typed).');

  await page.getByTestId('se-example-1').click();
  await expect(page.getByTestId('se-answer')).toHaveText('Regular expression: (a + b)*ab');
  await both(page, '/lab/stateelim ends with ab', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('se-example-4').click();
  await expect(page.getByTestId('se-answer')).toHaveText('Regular expression: a*b*');
  await page.getByTestId('se-order').fill('q0 q5');
  await expect(page.getByTestId('se-error')).toHaveText('"q5" in the removal order is not a state of the automaton. Showing the last answer that worked.');
  await expect(page.getByTestId('se-answer')).toHaveText('Regular expression: a*b*');
  await page.getByTestId('se-order').fill('q1 q0');
  await expect(page.getByTestId('se-error')).toHaveCount(0);
  await expect(page.getByTestId('se-order-used')).toHaveText('States removed in the order q1, q0 (as typed).');
  await expect(page.getByTestId('se-answer')).toHaveText('Regular expression: a*b*');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=stateelim&seed=7');
  const set = practiceSet(7, 5, ['stateelim']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('DFA to regular expression');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
