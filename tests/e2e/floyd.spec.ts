import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Floyd–Warshall lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Floyd–Warshall lab: every stage, paths, a negative cycle, two-way edges and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-floyd–warshall').click();
  await expect(page).toHaveURL(/\/lab\/floyd$/);

  // The CLRS graph, with negative edges.
  await expect(page.getByTestId('floyd-title')).toHaveText('Shortest distance between every pair');
  await expect(page.getByTestId('floyd-final')).toContainText('−5');
  await expect(page.getByTestId('floyd-stage')).toHaveCount(6);
  await expect(page.getByTestId('floyd-update')).toHaveCount(18);
  await expect(page.getByTestId('floyd-update').first()).toHaveText('4 to 2: 2 + 3 = 5 through 1, better than ∞.');
  await expect(page.getByTestId('floyd-path')).toHaveText('1 → 5 → 4 → 3: distance −3');
  await page.getByTestId('floyd-from-3').click();
  await page.getByTestId('floyd-to-1').click();
  await expect(page.getByTestId('floyd-path')).toHaveText('3 → 2 → 4 → 1: distance 7');
  await both(page, '/lab/floyd textbook', findings);

  await page.getByTestId('floyd-example-1').click();
  await expect(page.getByTestId('floyd-path')).toHaveText('A → B → C → D: distance 6');
  await expect(page.getByTestId('floyd-stage')).toHaveCount(5);

  // Warshall's transitive closure of the same graph: a cycle through all four nodes.
  await expect(page.getByTestId('floyd-connected')).toHaveText('Strongly connected: every node can reach every other node.');
  await expect(page.getByTestId('floyd-closure-added')).toContainText('Added by the closure (9): A back to itself, A to C');

  // A negative cycle is reported instead of a meaningless matrix being presented as distances.
  await page.getByTestId('floyd-example-2').click();
  await expect(page.getByTestId('floyd-title')).toHaveText('Negative cycle: no shortest paths');
  await expect(page.getByTestId('floyd-negative')).toContainText('cycle with a negative total weight');
  await expect(page.getByTestId('floyd-path')).toHaveCount(0);
  await both(page, '/lab/floyd negative cycle', findings);

  // Two-way edges, and a mistake that keeps the last answer.
  await page.getByTestId('floyd-edges').fill('A-B 4, B-C 1, A-C 7');
  await page.getByTestId('floyd-twoway').click();
  await expect(page.getByTestId('floyd-path')).toHaveText('A → B → C: distance 5');
  await page.getByTestId('floyd-edges').fill('A->B');
  await expect(page.getByText('"A->B" is not an edge with a whole-number weight. Write it like A->B 3.')).toBeVisible();
  await expect(page.getByTestId('floyd-path')).toHaveText('A → B → C: distance 5');

  // A chain is not strongly connected, and the closure adds exactly one pair.
  await page.getByTestId('floyd-oneway').click();
  await page.getByTestId('floyd-edges').fill('A->B 1, B->C 1');
  await expect(page.getByTestId('floyd-closure-added')).toHaveText('Added by the closure (1): A to C.');
  await expect(page.getByTestId('floyd-connected')).toHaveText('Not strongly connected: at least one node cannot reach another.');
  await expect(page.getByTestId('floyd-reach')).toContainText('0');
  await both(page, '/lab/floyd closure', findings);

  // Practise.
  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=floyd&seed=2');
  const set = practiceSet(2, 5, ['floyd']);
  await page.getByTestId('practice-start').click();
  for (const q of set.slice(0, 2)) {
    await expect(page.getByTestId('practice-name')).toHaveText('All-pairs shortest paths');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
