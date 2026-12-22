import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Q-learning lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Q-learning lab: episodes, the TD update, exploring or not, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('q-learning');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 503');
  await page.getByTestId('lab-q-learning').click();
  await expect(page).toHaveURL(/\/lab\/qlearn$/);

  await expect(page.getByTestId('ql-answer')).toHaveText('After 100 episodes the greedy policy goes from S to the +1 exit in 5 moves, the same as the optimal policy. Largest gap between max Q and the optimal value along it: 0.');
  await expect(page.getByTestId('lab-note')).toHaveText('Episode 1: the agent reached the +1 exit in 9 moves (1 random), collecting 0.64 in all. First update: Q((3, 1), up) ← 0 + 0.5 × (−0.04 + 0.9 × 0 − 0) = −0.02.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('Episode 2: the agent reached the −1 exit in 7 moves (3 random)');
  await expect(page.getByTestId('ql-compare')).toHaveText("Value iteration (which knows the map) gives the optimal start value 0.4267; Q-learning's best start value is now 0.4267.");
  await both(page, '/lab/qlearn classic', findings);

  await page.getByTestId('ql-example-3').click();
  await expect(page.getByTestId('ql-answer')).toHaveText('After 50 episodes the greedy policy goes from S to the +0.5 exit in 3 moves; the optimal policy takes 5. Largest gap between max Q and the optimal value along it: 0.2106.');
  await both(page, '/lab/qlearn no exploring', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ql-alpha').fill('0');
  await expect(page.getByTestId('ql-error')).toContainText('The learning rate α must be above 0 and at most 1');
  await expect(page.getByTestId('ql-answer')).toContainText('the +0.5 exit in 3 moves');
  await page.getByTestId('ql-alpha').fill('0.5');
  await page.getByTestId('ql-epsilon').fill('0.2');
  await page.getByTestId('ql-episodes').fill('5');
  await page.getByTestId('ql-grid').fill('. . . +1\n. # . −1\nS . . .');
  await expect(page.getByTestId('ql-error')).toHaveCount(0);
  await expect(page.getByTestId('ql-answer')).toHaveText('After 5 episodes the greedy policy from S still goes round in a loop: it needs more episodes or more exploration.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=qlearn&seed=7');
  const set = practiceSet(7, 5, ['qlearn']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Q-learning update');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
