import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The A* lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('A* search lab: stepping, the path, uniform-cost comparison, no path, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('heuristic');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 141');
  await page.getByTestId('lab-a*').click();
  await expect(page).toHaveURL(/\/lab\/astar$/);

  await expect(page.getByTestId('as-answer')).toHaveText('Shortest path: 8 moves. A* expanded 9 cells; without the heuristic, 19.');
  await expect(page.getByTestId('lab-note')).toHaveText('Expand (0,0): g = 0, h = 8, f = 8. 2 cells waiting in the open list.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Expand (0,1): g = 1, h = 7, f = 8. 2 cells waiting in the open list.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('That is the goal: the path costs 8 moves.');
  await expect(page.getByTestId('as-path')).toHaveText('Path: (0,0) → (0,1) → (0,2) → (0,3) → (0,4) → (1,4) → (2,4) → (3,4) → (4,4)');
  await both(page, '/lab/astar round a wall', findings);

  await page.getByTestId('as-ucs').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Expand (0,0): g = 0. 2 cells waiting in the open list.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('That is the goal: the path costs 8 moves.');
  await expect(page.getByTestId('as-compare')).toContainText('A* expanded 9 cells; uniform-cost search expanded 19');

  await page.getByTestId('as-astar').click();
  await page.getByTestId('as-example-1').click();
  await expect(page.getByTestId('as-answer')).toHaveText('Shortest path: 11 moves. A* expanded 12 cells; without the heuristic, 28.');
  await page.getByTestId('as-example-3').click();
  await expect(page.getByTestId('as-answer')).toHaveText('No path: the walls cut the goal off. A* gave up after expanding 6 cells.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('The open list is empty: no path.');
  await both(page, '/lab/astar no path', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('as-grid').fill('S..\n..');
  await expect(page.getByTestId('as-error')).toContainText('Row 2 has 2 cells but row 1 has 3.');
  await expect(page.getByTestId('as-answer')).toContainText('No path');
  await page.getByTestId('as-grid').fill('S..\n..G');
  await expect(page.getByTestId('as-error')).toHaveCount(0);
  await expect(page.getByTestId('as-answer')).toContainText('Shortest path: 3 moves.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=astar&seed=7');
  const set = practiceSet(7, 5, ['astar']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('A* search on a grid');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
