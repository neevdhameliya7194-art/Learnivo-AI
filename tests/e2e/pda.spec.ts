import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The pushdown automata lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('pushdown automata lab: final state, empty stack, non-determinism, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('pushdown');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 385');
  await page.getByTestId('lab-pushdown').click();
  await expect(page).toHaveURL(/\/lab\/pda$/);

  await expect(page.getByTestId('pda-answer')).toHaveText('"aaabbb" is accepted: 7 moves end in a final state with all the input read.');
  await expect(page.getByTestId('pda-kind')).toHaveText('This PDA is deterministic: in every configuration at most one move applies.');
  await expect(page.getByTestId('lab-note')).toContainText('Start in q0 with Z on the stack.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('Move 4: δ(q0, b, A) ∋ (q1, ε). Now in q1, unread bb, stack AAZ.');
  await expect(page.getByTestId('pda-table')).toContainText('δ(q1, ε, Z) ∋ (qf, Z)');
  await both(page, '/lab/pda final state', findings);

  await page.getByTestId('pda-example-1').click();
  await expect(page.getByTestId('pda-answer')).toHaveText('"(()())" is accepted: 7 moves end with an empty stack with all the input read.');
  await expect(page.getByTestId('pda-kind')).toHaveText('This PDA is non-deterministic: some configuration has a choice of moves, so all 9 reachable configurations were searched breadth-first.');
  await page.getByTestId('pda-example-2').click();
  await expect(page.getByTestId('pda-answer')).toHaveText('"abba" is accepted: 6 moves end in a final state with all the input read.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('Move 6: δ(q1, ε, Z) ∋ (qf, Z). Now in qf, unread ε, stack Z.');
  await expect(page.getByTestId('pda-table')).toContainText('δ(q0, ε, B) ∋ (q1, B)');
  await both(page, '/lab/pda palindromes', findings);
  await page.getByTestId('pda-example-3').click();
  await expect(page.getByTestId('pda-answer')).toHaveText('"aabbb" is rejected: none of the 6 reachable configurations ends in a final state with all the input read.');

  // Mistakes keep the last answer.
  await page.getByTestId('pda-input').fill('aabxb');
  await expect(page.getByTestId('pda-error')).toContainText('"x" is not read by any move. The moves read: a, b.');
  await expect(page.getByTestId('pda-answer')).toHaveText('"aabbb" is rejected: none of the 6 reachable configurations ends in a final state with all the input read.');
  await page.getByTestId('pda-input').fill('aabb');
  await page.getByTestId('pda-accept').fill('qz');
  await expect(page.getByTestId('pda-error')).toContainText('The final state qz does not appear in any move.');
  await page.getByTestId('pda-accept').fill('qf');
  await expect(page.getByTestId('pda-error')).toHaveCount(0);
  await expect(page.getByTestId('pda-answer')).toHaveText('"aabb" is accepted: 5 moves end in a final state with all the input read.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pda&seed=7');
  const set = practiceSet(7, 5, ['pda']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Pushdown automata');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
