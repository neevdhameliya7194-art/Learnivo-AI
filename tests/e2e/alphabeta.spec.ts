import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The minimax and alpha-beta lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('minimax and alpha-beta lab: cut-offs, bounds, worst ordering, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('pruning');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 126');
  await page.getByTestId('lab-minimax').click();
  await expect(page).toHaveURL(/\/lab\/alphabeta$/);

  await expect(page.getByTestId('ab-answer')).toHaveText('Minimax value 5: best first move is 1. Alpha-beta evaluated 5 of 8 leaves.');
  await expect(page.getByTestId('ab-level')).toHaveText(['Root (MAX): 5', 'Level 1 (MIN): 5, ≤ 2', 'Level 2 (MAX): 5, ≥ 6, 2, pruned', 'Leaves: 3, 5, 6, pruned, 1, 2, pruned, pruned']);
  await expect(page.getByTestId('ab-cut')).toHaveText([
    'At 1.2 (MAX): value so far 6 ≥ β = 5, so MIN above will never allow this; skip 1.2.2.',
    'At 2 (MIN): value so far 2 ≤ α = 5, so MAX above already has something better; skip 2.2.',
  ]);
  await expect(page.getByTestId('ab-saved')).toHaveText('Leaves evaluated: 5 of 8 (never looked at: leaf 4, 7, 8).');
  await both(page, '/lab/alphabeta textbook', findings);

  await page.getByTestId('ab-example-1').click();
  await expect(page.getByTestId('ab-answer')).toHaveText('Minimax value 3: best first move is 1. Alpha-beta evaluated 7 of 9 leaves.');
  await page.getByTestId('ab-example-2').click();
  await expect(page.getByTestId('ab-answer')).toHaveText('Minimax value 3: best first move is 2. Alpha-beta evaluated 4 of 4 leaves.');
  await expect(page.getByTestId('ab-cut')).toContainText('No cut-offs');
  await page.getByTestId('ab-example-3').click();
  await expect(page.getByTestId('ab-answer')).toHaveText('Minimax value 8: best first move is 2. Alpha-beta evaluated 12 of 16 leaves.');
  await expect(page.getByTestId('ab-cut')).toHaveCount(3);
  await both(page, '/lab/alphabeta depth 4', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ab-leaves').fill('1 2 3');
  await expect(page.getByTestId('ab-error')).toContainText('2 moves to depth 4 needs exactly 16 leaf scores; you gave 3.');
  await expect(page.getByTestId('ab-answer')).toContainText('Minimax value 8');
  await page.getByTestId('ab-depth').fill('1');
  await page.getByTestId('ab-leaves').fill('4 -2');
  await expect(page.getByTestId('ab-error')).toHaveCount(0);
  await expect(page.getByTestId('ab-answer')).toHaveText('Minimax value 4: best first move is 1. Alpha-beta evaluated 2 of 2 leaves.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=alphabeta&seed=7');
  const set = practiceSet(7, 5, ['alphabeta']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Minimax and alpha-beta pruning');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
