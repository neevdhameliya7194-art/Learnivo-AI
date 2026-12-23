import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('bandit lab: UCB1, greedy, explore then commit, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bandit');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 625');
  await page.getByTestId('lab-multi-armed').click();
  await expect(page).toHaveURL(/\/lab\/bandit$/);

  await expect(page.getByTestId('mb-answer')).toHaveText('UCB1 wins 20.2 in 30 rounds. It plays the best machine, B, 22 times; its regret is 3.2.');
  await expect(page.getByTestId('lab-note')).toHaveText('Round 1: play A (it has not been tried yet). It pays 0.4.');
  for (let i = 0; i < 3; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Round 4: play B (the largest score: 0 + 1.482 = 1.482). It pays 1.');
  await expect(page.getByTestId('mb-graph')).toHaveAttribute('aria-label', 'Before round 4: A mean 0.4 and bonus 1.048 after 2, B mean 0 and bonus 1.482 after 1. Played: B.');
  await both(page, '/lab/bandit ucb', findings);
  await page.getByTestId('mb-rule-greedy').click();
  await expect(page.getByTestId('mb-answer')).toHaveText('Greedy wins 11.6 in 30 rounds. It plays the best machine, B, 1 time; its regret is 11.6.');
  await page.getByTestId('mb-rule-etc').click();
  await expect(page.getByTestId('mb-answer')).toHaveText('Explore, then commit wins 22.2 in 30 rounds. It plays the best machine, B, 27 times; its regret is 1.2.');

  await page.getByTestId('mb-example-1').click();
  await page.getByTestId('mb-rule-ucb').click();
  await expect(page.getByTestId('mb-answer')).toHaveText('UCB1 wins 18 in 40 rounds. It plays the best machine, Blue, 20 times; its regret is 6.1.');
  await expect(page.getByTestId('mb-line').nth(2)).toHaveText('Regret: 11 × 0.2 + 20 × 0 + 9 × 0.4333 = 6.1.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/bandit three', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mb-arms').fill('A: 1 0\nB: 2');
  await expect(page.getByTestId('mb-error')).toHaveText('Machine B: every reward must be a number from 0 to 1. Showing the last answer that worked.');
  await expect(page.getByTestId('mb-answer')).toContainText('UCB1 wins 18 in 40 rounds.');
  await page.getByTestId('mb-arms').fill('A: 1\nB: 0');
  await page.getByTestId('mb-c').fill('0');
  await expect(page.getByTestId('mb-error')).toHaveCount(0);
  await expect(page.getByTestId('mb-answer')).toHaveText('UCB1 wins 39 in 40 rounds. It plays the best machine, A, 39 times; its regret is 1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bandit&seed=7');
  const set = practiceSet(7, 5, ['bandit']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Multi-armed bandit');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
